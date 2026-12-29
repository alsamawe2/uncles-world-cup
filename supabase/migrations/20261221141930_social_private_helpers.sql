create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
alter function public.is_clan_member(uuid) set schema private;
alter function public.is_friend(uuid) set schema private;
alter function public.can_see(uuid) set schema private;
