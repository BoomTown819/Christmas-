-- =====================================================================
-- Delete an account that lives on this phone (like a kid's account you made).
-- Proof is the account's own "remember this phone" key: only a phone that can
-- already sign in as that account can delete it. You must be in a different
-- account at the time (so nobody deletes the account they're using by accident).
-- It won't delete someone who started a family, since that would delete the
-- whole family with them.
-- Deleting removes their wishlist, character and family spots; gifts they
-- claimed become unclaimed.
-- =====================================================================
create or replace function public.delete_phone_account(p_key text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid;
  who text;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if p_key is null or length(p_key) < 30 or length(p_key) > 100 then
    return jsonb_build_object('ok', false, 'message', 'That account isn’t on this phone anymore.');
  end if;
  select user_id into uid from device_keys where key_hash = encode(digest(p_key, 'sha256'), 'hex');
  if uid is null then return jsonb_build_object('ok', false, 'message', 'That account isn’t on this phone anymore.'); end if;
  select display_name into who from profiles where id = uid;
  if uid = auth.uid() then
    return jsonb_build_object('ok', false, 'message', 'Switch to a different account first, then delete this one.');
  end if;
  if exists (select 1 from families where created_by = uid) then
    return jsonb_build_object('ok', false, 'message',
      coalesce(who, 'This person') || ' started a family, so deleting them would delete that whole family. Remove them from this phone instead.');
  end if;
  delete from auth.users where id = uid;
  return jsonb_build_object('ok', true, 'name', who);
end $$;

revoke execute on function public.delete_phone_account(text) from public, anon, authenticated;
grant execute on function public.delete_phone_account(text) to authenticated;
