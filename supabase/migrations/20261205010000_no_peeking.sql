-- =====================================================================
-- No peeking through a second account.
-- An account made with "Add new account" is linked to the person who made it.
-- That account (and any account it makes) can never see claims on its maker's
-- list: no claim list, no "available" counts, and claiming there is refused.
-- The maker still sees claims on the kids' lists, so they can shop for them.
-- =====================================================================
create table public.account_links (
  child_id  uuid primary key references public.profiles (id) on delete cascade,
  parent_id uuid not null references public.profiles (id) on delete cascade,
  linked_at timestamptz not null default now(),
  check (child_id <> parent_id)
);
alter table public.account_links enable row level security;
revoke all on public.account_links from anon, authenticated;

-- Is `viewer` an account made (directly or further down) by `owner`?
create or replace function public._made_by(viewer uuid, owner uuid)
returns boolean language sql stable security definer set search_path = public as $$
  with recursive up as (
    select parent_id, 1 as depth from account_links where child_id = viewer
    union all
    select l.parent_id, up.depth + 1 from account_links l join up on l.child_id = up.parent_id where up.depth < 10
  )
  select viewer is not null and owner is not null and exists (select 1 from up where parent_id = owner);
$$;
revoke execute on function public._made_by(uuid, uuid) from public, anon, authenticated;

-- The family pass now also records who made the new account.
create or replace function public.use_family_pass(p_token text)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare parent uuid; n int;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select created_by into parent from family_passes
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and expires_at > now();
  if parent is null or parent = auth.uid() then return 0; end if;
  delete from family_passes where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  insert into account_links (child_id, parent_id) values (auth.uid(), parent) on conflict (child_id) do nothing;
  insert into family_members (family_id, user_id)
    select family_id, auth.uid() from family_members where user_id = parent
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Claims: nothing for the owner, and nothing for accounts the owner made.
create or replace function public.get_claims(p_slug text, p_guest_tokens text[] default '{}')
returns table (item_id uuid, status text, claimer_name text, is_mine boolean, claimed_at timestamptz, claimer_character jsonb)
language sql stable security definer set search_path = public, extensions as $$
  select c.item_id, c.status, c.claimer_name,
         (c.claimer_id is not null and c.claimer_id = auth.uid())
           or (c.guest_token_hash is not null and c.guest_token_hash = any (
                select encode(digest(t, 'sha256'), 'hex') from unnest(p_guest_tokens) t)),
         c.created_at,
         case when c.claimer_id is not null then (
           select public._character_card(ch.user_id) from characters ch
           where ch.user_id = c.claimer_id
             and (ch.show_publicly or ch.user_id = auth.uid() or public.shares_family(ch.user_id, auth.uid()))) end
  from gift_claims c join wishlists w on w.id = c.wishlist_id
  where w.share_slug = p_slug
    and w.owner_id is distinct from auth.uid()
    and not public._made_by(auth.uid(), w.owner_id);
$$;

create or replace function public._claimable_item(p_slug text, p_item_id uuid)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare w record;
begin
  select wl.* into w from wishlists wl join wishlist_items i on i.wishlist_id = wl.id
  where wl.share_slug = p_slug and i.id = p_item_id;
  if w.id is null then raise exception 'That item is no longer on this wishlist.' using errcode = 'P0002'; end if;
  if w.owner_id = auth.uid() then raise exception 'You can’t claim gifts on your own wishlist.' using errcode = '42501'; end if;
  if public._made_by(auth.uid(), w.owner_id) then raise exception 'Nope! We’re not letting you ruin your own surprise.' using errcode = '42501'; end if;
  return w.id;
end $$;

-- Dashboard: the "available" count is hidden from the owner and from accounts the owner made.
create or replace function public.get_family_dashboard(p_family_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not is_family_member(p_family_id, me) then raise exception 'not a member of this family'; end if;
  return jsonb_build_object(
    'family', (select jsonb_build_object('id', f.id, 'name', f.name,
                 'my_role', (select role from family_members where family_id = f.id and user_id = me))
               from families f where f.id = p_family_id),
    'members', coalesce((
      select jsonb_agg(card order by (card ->> 'is_me')::boolean desc, card ->> 'display_name')
      from (
        select jsonb_strip_nulls(jsonb_build_object(
          'user_id', p.id,
          'display_name', p.display_name,
          'avatar', p.avatar,
          'avatar_color', p.avatar_color,
          'character', public._character_card(p.id),
          'role', m.role,
          'is_me', p.id = me,
          'made_me', public._made_by(me, p.id),
          'shared', w.share_with_family,
          'share_slug', case when w.share_with_family or p.id = me then w.share_slug end,
          'item_count', case when w.share_with_family or p.id = me then (select count(*) from wishlist_items i where i.wishlist_id = w.id) end,
          'preview', case when w.share_with_family or p.id = me then (
              select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'image_url', x.image_url, 'rating', x.rating)), '[]'::jsonb)
              from (select name, image_url, rating from wishlist_items i where i.wishlist_id = w.id
                    order by rating desc, position limit 3) x) end,
          'available_count', case when p.id <> me and w.share_with_family and not public._made_by(me, p.id) then (
              select count(*) from wishlist_items i where i.wishlist_id = w.id
              and not exists (select 1 from gift_claims c where c.item_id = i.id)) end
        )) as card
        from family_members m join profiles p on p.id = m.user_id join wishlists w on w.owner_id = p.id
        where m.family_id = p_family_id
      ) cards), '[]'::jsonb),
    'invite_code', (select code from family_invitations where family_id = p_family_id and revoked_at is null
                    and expires_at > now() order by created_at desc limit 1));
end $$;

-- For the "Nope" screen: is this list off limits to me, and who's in my families (the angry crowd)?
create or replace function public.peek_check(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); owner uuid;
begin
  select owner_id into owner from wishlists where share_slug = p_slug;
  if me is null or owner is null or not public._made_by(me, owner) then return jsonb_build_object('blocked', false); end if;
  return jsonb_build_object('blocked', true,
    'owner_name', (select display_name from profiles where id = owner),
    'crowd', coalesce((select jsonb_agg(x) from (
      select jsonb_strip_nulls(jsonb_build_object('name', p.display_name, 'avatar', p.avatar, 'avatar_color', p.avatar_color,
               'character', public._character_card(p.id))) as x
      from profiles p
      where p.id in (select m2.user_id from family_members m1 join family_members m2 on m2.family_id = m1.family_id where m1.user_id = me)
      order by p.display_name limit 14) s), '[]'::jsonb));
end $$;

revoke execute on function public.peek_check(text) from public, anon, authenticated;
grant execute on function public.peek_check(text) to authenticated;
revoke execute on function public.use_family_pass(text) from public, anon, authenticated;
grant execute on function public.use_family_pass(text) to authenticated;
grant execute on function public.get_claims(text, text[]) to anon, authenticated;
