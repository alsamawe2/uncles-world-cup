alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check check (avatar is null or (char_length(avatar) <= 500 and avatar ~ '^https://(elhychzjuquxlcuboxzp\.supabase\.co/storage/v1/object/public/avatars/|lh[0-9]\.googleusercontent\.com/)[^\s"''<>]*$'));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare nm text; av text;
begin
  nm := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''), nullif(trim(new.raw_user_meta_data->>'name'),''), split_part(coalesce(new.email,'player'),'@',1));
  nm := left(regexp_replace(nm, '[<>"''`[:cntrl:]]', '', 'g'), 24);
  if nm = '' then nm := 'player'; end if;
  av := coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture');
  if av is null or char_length(av) > 500 or av !~ '^https://lh[0-9]\.googleusercontent\.com/[^\s"''<>]*$' then av := null; end if;
  insert into public.profiles(id, pid, name, avatar) values (new.id, public.new_pid(), nm, av);
  return new;
end $$;

create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c record;
begin
  if me is null then raise exception 'auth'; end if;
  for c in select clan_id from public.clan_members where user_id = me loop
    perform 1; -- ownership transfer handled below
  end loop;
  update public.clans k set owner = (select m.user_id from public.clan_members m where m.clan_id = k.id and m.user_id <> me order by m.joined_at limit 1)
    where k.owner = me and exists(select 1 from public.clan_members m where m.clan_id = k.id and m.user_id <> me);
  delete from public.clans where owner = me;
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
