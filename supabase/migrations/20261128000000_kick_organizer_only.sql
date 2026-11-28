-- Only the family's organizer can kick someone out (monkey mode is organizer-only).
-- It still only removes them from the family: their account, wishlist and claims are untouched.
create or replace function public.kick_family_member(p_family_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_family_organizer(p_family_id, auth.uid()) then
    raise exception 'Only the family organizer can remove people.' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'To remove yourself, use Leave family.' using errcode = '22023';
  end if;
  delete from family_members where family_id = p_family_id and user_id = p_user_id;
  if not found then raise exception 'That person isn’t in this family.' using errcode = '22023'; end if;
end $$;

revoke execute on function public.kick_family_member(uuid, uuid) from public, anon, authenticated;
grant execute on function public.kick_family_member(uuid, uuid) to authenticated;
