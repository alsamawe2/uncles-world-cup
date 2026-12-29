alter publication supabase_realtime add table public.clan_members;
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'auth'; end if;
  update public.clans k set owner = (select m.user_id from public.clan_members m where m.clan_id = k.id and m.user_id <> me order by m.joined_at limit 1)
    where k.owner = me and exists(select 1 from public.clan_members m where m.clan_id = k.id and m.user_id <> me);
  delete from public.clans where owner = me;
  delete from auth.users where id = me;
end $$;
