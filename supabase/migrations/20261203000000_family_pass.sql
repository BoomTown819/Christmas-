-- =====================================================================
-- "Add new account" for someone without a phone (like young kids).
-- Before switching to the new account, the parent gets a one-time family pass
-- (good for 30 minutes). The new account uses it to join the same families
-- as the parent, so the kids show up in the family right away.
-- Only a hash of the pass is stored, and it works once.
-- =====================================================================
create table public.family_passes (
  token_hash text primary key,
  created_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '30 minutes'
);
alter table public.family_passes enable row level security;
revoke all on public.family_passes from anon, authenticated;

create or replace function public.make_family_pass()
returns text language plpgsql security definer set search_path = public, extensions as $$
declare k text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  delete from family_passes where expires_at < now();
  k := translate(encode(gen_random_bytes(24), 'base64'), '+/=', '-_');
  insert into family_passes (token_hash, created_by) values (encode(digest(k, 'sha256'), 'hex'), auth.uid());
  return k;
end $$;

create or replace function public.use_family_pass(p_token text)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare parent uuid; n int;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select created_by into parent from family_passes
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and expires_at > now();
  if parent is null or parent = auth.uid() then return 0; end if;
  delete from family_passes where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  insert into family_members (family_id, user_id)
    select family_id, auth.uid() from family_members where user_id = parent
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.make_family_pass(), public.use_family_pass(text) from public, anon, authenticated;
grant execute on function public.make_family_pass(), public.use_family_pass(text) to authenticated;
