-- وقت الدعوة من الخادم دائمًا، وبحد أقصى 20 دعوة في الدقيقة لكل لاعب
create or replace function private.invite_guard() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  new.created_at := now();
  if (select count(*) from public.invites where from_user = new.from_user and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'limit';
  end if;
  return new;
end $$;
revoke all on function private.invite_guard() from public, anon, authenticated;
drop trigger if exists invites_guard on public.invites;
create trigger invites_guard before insert on public.invites for each row execute function private.invite_guard();
create index if not exists invites_from on public.invites (from_user, created_at);
create index if not exists clans_owner on public.clans (owner);
-- آخر ظهور يُحدَّث عبر touch() فقط
revoke update (last_seen) on public.profiles from authenticated;
