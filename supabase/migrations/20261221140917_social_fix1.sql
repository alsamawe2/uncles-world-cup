create or replace function public.friend_request(p text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); o uuid;
begin
  if me is null then raise exception 'auth'; end if;
  select id into o from public.profiles where pid = upper(trim(p));
  if o is null then return 'notfound'; end if;
  if o = me then return 'self'; end if;
  if exists(select 1 from public.friendships where ((a=me and b=o) or (a=o and b=me)) and status='accepted') then return 'already'; end if;
  if exists(select 1 from public.friendships where a=o and b=me) then
    update public.friendships set status='accepted' where a=o and b=me; return 'accepted';
  end if;
  if exists(select 1 from public.friendships where a=me and b=o) then return 'sent'; end if;
  if (select count(*) from public.friendships where a=me and status='pending') >= 50 then return 'limit'; end if;
  insert into public.friendships(a,b) values (me,o) on conflict do nothing;
  return 'sent';
end $$;
create policy avatars_select on storage.objects for select to authenticated
  using (bucket_id='avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
