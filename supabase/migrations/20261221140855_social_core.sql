-- ===== profiles =====
create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  pid text not null unique check (pid ~ '^[A-Z2-9]{6}$'),
  name text not null check (char_length(name) between 1 and 24),
  avatar text check (avatar is null or char_length(avatar) <= 500),
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create or replace function public.new_pid() returns text
language plpgsql volatile set search_path = '' as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; r text; i int;
begin
  loop
    r := '';
    for i in 1..6 loop r := r || substr(a, 1 + floor(random()*length(a))::int, 1); end loop;
    exit when not exists (select 1 from public.profiles where pid = r);
  end loop;
  return r;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare nm text; av text;
begin
  nm := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''), nullif(trim(new.raw_user_meta_data->>'name'),''), split_part(coalesce(new.email,'player'),'@',1));
  nm := left(nm, 24);
  av := coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture');
  if av is not null and av !~ '^https://' then av := null; end if;
  insert into public.profiles(id, pid, name, avatar) values (new.id, public.new_pid(), nm, left(av,500));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== friendships (a = requester, b = target) =====
create table public.friendships(
  a uuid not null references public.profiles(id) on delete cascade,
  b uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key (a,b),
  check (a <> b)
);
create index friendships_b on public.friendships(b);

-- ===== clans =====
create table public.clans(
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  owner uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.clan_members(
  clan_id uuid not null references public.clans(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (clan_id,user_id)
);
create index clan_members_user on public.clan_members(user_id);

-- ===== invites =====
create table public.invites(
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  to_user uuid references public.profiles(id) on delete cascade,
  clan_id uuid references public.clans(id) on delete cascade,
  game text not null check (game in ('mafia','dom','kon','amg')),
  code text not null check (code ~ '^[A-Z0-9]{4,8}$'),
  created_at timestamptz not null default now(),
  check ((to_user is null) <> (clan_id is null))
);
create index invites_to on public.invites(to_user);
create index invites_clan on public.invites(clan_id);
create index invites_created on public.invites(created_at);

-- ===== helpers (security definer, avoid RLS recursion) =====
create or replace function public.is_clan_member(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.clan_members where clan_id = c and user_id = auth.uid())
$$;
create or replace function public.is_friend(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.friendships where status='accepted' and ((a=auth.uid() and b=u) or (b=auth.uid() and a=u)))
$$;
create or replace function public.can_see(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select u = auth.uid()
    or exists(select 1 from public.friendships where (a=auth.uid() and b=u) or (b=auth.uid() and a=u))
    or exists(select 1 from public.clan_members m1 join public.clan_members m2 on m1.clan_id=m2.clan_id
              where m1.user_id=auth.uid() and m2.user_id=u)
$$;

-- ===== RLS =====
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.clans enable row level security;
alter table public.clan_members enable row level security;
alter table public.invites enable row level security;

create policy profiles_select on public.profiles for select to authenticated using (public.can_see(id));
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name, avatar, last_seen) on public.profiles to authenticated;

create policy friendships_select on public.friendships for select to authenticated using ((select auth.uid()) in (a,b));
revoke insert, update, delete on public.friendships from anon, authenticated;

create policy clans_select on public.clans for select to authenticated using (public.is_clan_member(id));
revoke insert, update, delete on public.clans from anon, authenticated;

create policy clan_members_select on public.clan_members for select to authenticated using (public.is_clan_member(clan_id));
revoke insert, update, delete on public.clan_members from anon, authenticated;

create policy invites_select on public.invites for select to authenticated
  using (from_user = (select auth.uid()) or to_user = (select auth.uid()) or (clan_id is not null and public.is_clan_member(clan_id)));
create policy invites_insert on public.invites for insert to authenticated
  with check (from_user = (select auth.uid()) and created_at > now() - interval '1 minute'
    and ((to_user is not null and public.is_friend(to_user)) or (clan_id is not null and public.is_clan_member(clan_id))));
revoke update, delete on public.invites from anon, authenticated;
revoke all on public.profiles, public.friendships, public.clans, public.clan_members, public.invites from anon;

-- ===== RPCs =====
create or replace function public.find_player(p text) returns table(id uuid, pid text, name text, avatar text)
language sql stable security definer set search_path = '' as $$
  select id, pid, name, avatar from public.profiles where pid = upper(trim(p)) and auth.uid() is not null limit 1
$$;

create or replace function public.friend_request(p text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); o uuid;
begin
  if me is null then raise exception 'auth'; end if;
  select id into o from public.profiles where pid = upper(trim(p));
  if o is null then return 'notfound'; end if;
  if o = me then return 'self'; end if;
  if exists(select 1 from public.friendships where (a=me and b=o) or (a=o and b=me) and status='accepted') then return 'already'; end if;
  if exists(select 1 from public.friendships where a=o and b=me) then
    update public.friendships set status='accepted' where a=o and b=me; return 'accepted';
  end if;
  if (select count(*) from public.friendships where a=me and status='pending') >= 50 then return 'limit'; end if;
  insert into public.friendships(a,b) values (me,o) on conflict do nothing;
  return 'sent';
end $$;

create or replace function public.friend_accept(u uuid) returns void
language sql security definer set search_path = '' as $$
  update public.friendships set status='accepted' where a=u and b=auth.uid()
$$;

create or replace function public.friend_remove(u uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships where (a=auth.uid() and b=u) or (b=auth.uid() and a=u)
$$;

create or replace function public.clan_create(n text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c uuid; cd text;
begin
  if me is null then raise exception 'auth'; end if;
  n := left(trim(n), 30);
  if n = '' then raise exception 'name'; end if;
  if (select count(*) from public.clan_members where user_id=me) >= 10 then raise exception 'limit'; end if;
  loop cd := public.new_pid(); exit when not exists(select 1 from public.clans where code=cd); end loop;
  insert into public.clans(name, code, owner) values (n, cd, me) returning id into c;
  insert into public.clan_members(clan_id, user_id) values (c, me);
  return c;
end $$;

create or replace function public.clan_join(cd text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c uuid;
begin
  if me is null then raise exception 'auth'; end if;
  select id into c from public.clans where code = upper(trim(cd));
  if c is null then return null; end if;
  if exists(select 1 from public.clan_members where clan_id=c and user_id=me) then return c; end if;
  if (select count(*) from public.clan_members where user_id=me) >= 10 then raise exception 'limit'; end if;
  if (select count(*) from public.clan_members where clan_id=c) >= 50 then raise exception 'full'; end if;
  insert into public.clan_members(clan_id, user_id) values (c, me);
  return c;
end $$;

create or replace function public.clan_leave(c uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); nxt uuid;
begin
  delete from public.clan_members where clan_id=c and user_id=me;
  if (select owner from public.clans where id=c) = me then
    select user_id into nxt from public.clan_members where clan_id=c order by joined_at limit 1;
    if nxt is null then delete from public.clans where id=c;
    else update public.clans set owner=nxt where id=c; end if;
  end if;
end $$;

create or replace function public.clan_kick(c uuid, u uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select owner from public.clans where id=c) is distinct from auth.uid() or u = auth.uid() then raise exception 'perm'; end if;
  delete from public.clan_members where clan_id=c and user_id=u;
end $$;

create or replace function public.touch() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set last_seen = now() where id = auth.uid();
  delete from public.invites where created_at < now() - interval '1 day';
end $$;

revoke execute on function public.new_pid(), public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.find_player(text), public.friend_request(text), public.friend_accept(uuid), public.friend_remove(uuid),
  public.clan_create(text), public.clan_join(text), public.clan_leave(uuid), public.clan_kick(uuid,uuid), public.touch(),
  public.is_clan_member(uuid), public.is_friend(uuid), public.can_see(uuid) from public, anon;
grant execute on function public.find_player(text), public.friend_request(text), public.friend_accept(uuid), public.friend_remove(uuid),
  public.clan_create(text), public.clan_join(text), public.clan_leave(uuid), public.clan_kick(uuid,uuid), public.touch(),
  public.is_clan_member(uuid), public.is_friend(uuid), public.can_see(uuid) to authenticated;

-- realtime for invites & friendships
alter publication supabase_realtime add table public.invites, public.friendships;

-- ===== avatars storage =====
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('avatars','avatars', true, 262144, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id='avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id='avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id='avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
