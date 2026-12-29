-- =====================================================================
-- Birthday Wishlist (a separate app that shares this database and its
-- name + PIN accounts). One person makes a birthday list and sends the
-- link to anyone. Guests claim gifts in secret with just their name.
-- The birthday person never sees who claimed what.
-- Nothing here touches the Christmas tables.
-- =====================================================================

create table public.bday_lists (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null unique references public.profiles (id) on delete cascade,
  slug       text not null unique default translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/=', '-_'),
  title      text not null default '' check (length(title) <= 80),
  birthday   date,                                    -- the upcoming birthday (any year; month and day matter)
  turning    int check (turning is null or turning between 1 and 130),
  note       text not null default '' check (length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bday_items (
  id          uuid primary key default gen_random_uuid(),
  list_id     uuid not null references public.bday_lists (id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 200),
  url         text not null default '' check (length(url) <= 2000),
  price_cents int check (price_cents is null or price_cents between 0 and 100000000),
  image_url   text not null default '' check (length(image_url) <= 2000),
  description text not null default '' check (length(description) <= 600),
  store       text not null default '' check (length(store) <= 80),
  rating      numeric(2,1) not null default 3 check (rating between 0.5 and 5),
  position    int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index bday_items_list on public.bday_items (list_id, position);

-- Claims are only ever reached through the functions below.
create table public.bday_claims (
  id               uuid primary key default gen_random_uuid(),
  item_id          uuid not null unique references public.bday_items (id) on delete cascade,
  list_id          uuid not null references public.bday_lists (id) on delete cascade,
  claimer_name     text not null check (length(trim(claimer_name)) between 1 and 40),
  claimer_id       uuid references public.profiles (id) on delete set null,
  guest_token_hash text,
  created_at       timestamptz not null default now()
);

alter table public.bday_lists  enable row level security;
alter table public.bday_items  enable row level security;
alter table public.bday_claims enable row level security;
revoke all on public.bday_claims from anon, authenticated;

-- The owner manages their own list and gifts. Guests read through bday_public().
create policy bday_lists_owner_read   on public.bday_lists for select to authenticated using (owner_id = auth.uid());
create policy bday_lists_owner_update on public.bday_lists for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy bday_items_owner_all on public.bday_items for all to authenticated
  using (exists (select 1 from public.bday_lists l where l.id = list_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from public.bday_lists l where l.id = list_id and l.owner_id = auth.uid()));
grant select, update (title, birthday, turning, note, updated_at) on public.bday_lists to authenticated;
grant select, insert, update, delete on public.bday_items to authenticated;

-- The signed-in person's birthday list, made the first time it's asked for.
create or replace function public.bday_my_list()
returns public.bday_lists language plpgsql security definer set search_path = public, extensions as $$
declare l public.bday_lists;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into l from bday_lists where owner_id = auth.uid();
  if l.id is null then
    insert into bday_lists (owner_id, title)
    values (auth.uid(), coalesce((select display_name from profiles where id = auth.uid()), 'My') || '’s Birthday')
    on conflict (owner_id) do nothing;
    select * into l from bday_lists where owner_id = auth.uid();
  end if;
  return l;
end $$;

-- Is the viewer the birthday person (or an account they made)? Then no peeking.
create or replace function public._bday_is_owner(p_owner uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (auth.uid() = p_owner or public._made_by(auth.uid(), p_owner));
$$;

-- What anyone with the link sees: the list and its gifts. Never the claims.
create or replace function public.bday_public(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'list', jsonb_build_object('slug', l.slug, 'title', l.title, 'birthday', l.birthday, 'turning', l.turning, 'note', l.note,
              'owner_name', p.display_name, 'avatar', p.avatar, 'avatar_color', p.avatar_color),
    'is_owner', public._bday_is_owner(l.owner_id),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'url', i.url, 'price_cents', i.price_cents,
                 'image_url', i.image_url, 'description', i.description, 'store', i.store, 'rating', i.rating)
               order by i.rating desc, i.position, i.created_at) from bday_items i where i.list_id = l.id), '[]'::jsonb))
  from bday_lists l join profiles p on p.id = l.owner_id
  where l.slug = p_slug;
$$;

-- Who's getting what: for guests only, never the birthday person.
create or replace function public.bday_claims_for(p_slug text, p_tokens text[] default '{}')
returns table (item_id uuid, claimer_name text, is_mine boolean)
language sql stable security definer set search_path = public, extensions as $$
  select c.item_id, c.claimer_name,
         (c.claimer_id is not null and c.claimer_id = auth.uid())
           or (c.guest_token_hash is not null and c.guest_token_hash = any (
                select encode(digest(t, 'sha256'), 'hex') from unnest(coalesce(p_tokens, '{}')) t))
  from bday_claims c join bday_lists l on l.id = c.list_id
  where l.slug = p_slug and not public._bday_is_owner(l.owner_id);
$$;

create or replace function public.bday_claim(p_slug text, p_item_id uuid, p_name text, p_token text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare l public.bday_lists; nm text := left(trim(coalesce(p_name, '')), 40);
begin
  select bl.* into l from bday_lists bl join bday_items i on i.list_id = bl.id where bl.slug = p_slug and i.id = p_item_id;
  if l.id is null then raise exception 'That gift is no longer on this list.' using errcode = 'P0002'; end if;
  if public._bday_is_owner(l.owner_id) then raise exception 'Nope! No peeking at your own birthday surprises.' using errcode = '42501'; end if;
  if nm = '' then raise exception 'Add your name so others know this one is taken.' using errcode = '22023'; end if;
  if coalesce(length(p_token), 0) < 20 then raise exception 'Missing guest token.' using errcode = '22023'; end if;
  begin
    insert into bday_claims (item_id, list_id, claimer_name, claimer_id, guest_token_hash)
    values (p_item_id, l.id, nm, auth.uid(), encode(digest(p_token, 'sha256'), 'hex'));
  exception when unique_violation then
    raise exception 'Someone else just claimed this gift.' using errcode = '23505';
  end;
end $$;

create or replace function public.bday_unclaim(p_slug text, p_item_id uuid, p_token text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from bday_claims c using bday_lists l
  where c.list_id = l.id and l.slug = p_slug and c.item_id = p_item_id
    and ((c.claimer_id is not null and c.claimer_id = auth.uid())
      or (p_token is not null and c.guest_token_hash = encode(digest(p_token, 'sha256'), 'hex')));
  if not found then raise exception 'Only the person who claimed this gift can undo it.' using errcode = '42501'; end if;
end $$;

-- A fresh link (the old one stops working), for when it went to the wrong people.
create or replace function public.bday_new_link()
returns text language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  update bday_lists set slug = translate(encode(gen_random_bytes(9), 'base64'), '+/=', '-_'), updated_at = now()
  where owner_id = auth.uid() returning slug into s;
  return s;
end $$;

revoke execute on function public.bday_my_list(), public._bday_is_owner(uuid), public.bday_public(text),
  public.bday_claims_for(text, text[]), public.bday_claim(text, uuid, text, text), public.bday_unclaim(text, uuid, text),
  public.bday_new_link() from public, anon, authenticated;
grant execute on function public.bday_public(text), public.bday_claims_for(text, text[]),
  public.bday_claim(text, uuid, text, text), public.bday_unclaim(text, uuid, text) to anon, authenticated;
grant execute on function public.bday_my_list(), public.bday_new_link() to authenticated;
