-- =====================================================================
-- "Remember this phone": keeps people signed in when they close and reopen the app.
--
-- Phones sometimes hand back an older copy of the sign-in after the app is closed,
-- and the sign-in service then cancels it for safety. So after signing in, each
-- device also gets its own long random key. It never changes, so it can't go stale.
-- If the normal sign-in is lost, the device trades its key for a fresh sign-in.
--
-- * device_keys     : only a SHA-256 hash of each key is stored. Nobody can read it.
-- * remember_device : (signed in) makes a new key for this device; keeps the newest 10.
-- * device_login    : key -> one-time password for that account (same as PIN login).
-- * forget_device   : drops a key (on log out).
-- Only name+PIN accounts can use it (they're the ones that can sign in again).
-- =====================================================================
create table public.device_keys (
  key_hash     text primary key,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);
create index device_keys_user on public.device_keys (user_id, created_at desc);
alter table public.device_keys enable row level security;
revoke all on public.device_keys from anon, authenticated;

create or replace function public.remember_device()
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  k text;
begin
  if me is null then return null; end if;
  if not exists (select 1 from auth.users where id = me and email = public._pin_login_email(me)) then return null; end if;
  k := translate(encode(gen_random_bytes(32), 'base64'), '+/=', '-_');
  insert into device_keys (key_hash, user_id) values (encode(digest(k, 'sha256'), 'hex'), me);
  delete from device_keys where user_id = me and key_hash in (
    select key_hash from device_keys where user_id = me order by created_at desc offset 10);
  return k;
end $$;

create or replace function public.device_login(p_key text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid;
  secret text;
  login_email text;
begin
  if p_key is null or length(p_key) < 30 or length(p_key) > 100 then return jsonb_build_object('ok', false); end if;
  update device_keys set last_used_at = now() where key_hash = encode(digest(p_key, 'sha256'), 'hex') returning user_id into uid;
  if uid is null then return jsonb_build_object('ok', false); end if;
  select email into login_email from auth.users where id = uid;
  if login_email is null or login_email <> public._pin_login_email(uid) then return jsonb_build_object('ok', false); end if;
  secret := encode(gen_random_bytes(32), 'base64');
  update auth.users set encrypted_password = crypt(secret, gen_salt('bf', 10)), updated_at = now() where id = uid;
  return jsonb_build_object('ok', true, 'email', login_email, 'password', secret);
end $$;

create or replace function public.forget_device(p_key text)
returns void language sql security definer set search_path = public, extensions as $$
  delete from device_keys where key_hash = encode(digest(coalesce(p_key, ''), 'sha256'), 'hex');
$$;

revoke execute on function public.remember_device(), public.device_login(text), public.forget_device(text) from public, anon, authenticated;
grant execute on function public.remember_device() to authenticated;
grant execute on function public.device_login(text), public.forget_device(text) to anon, authenticated;
