-- Follow-up to profiles_roles_entitlements, found by checking the applied schema:
-- 1. service_role had no table privileges (new tables are not exposed by default), so server code
--    could not read or write profiles and entitlements. Grant them explicitly. RLS does not apply to it.
-- 2. is_admin() lived in public, where PostgREST exposes it as /rest/v1/rpc/is_admin (security advisor 0029).
--    Move it to a private schema that the API does not expose; RLS policies can still call it.
-- 3. set_updated_at() is a trigger function; nobody needs EXECUTE on it.

grant select, insert, update, delete on public.profiles, public.entitlements to service_role;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.is_admin() returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
$$;
revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

drop policy profiles_select_admin on public.profiles;
drop policy entitlements_select_admin on public.entitlements;
drop function public.is_admin();

create policy profiles_select_admin on public.profiles
  for select to authenticated using ((select private.is_admin()));
create policy entitlements_select_admin on public.entitlements
  for select to authenticated using ((select private.is_admin()));

revoke execute on function public.set_updated_at() from public, anon, authenticated;
