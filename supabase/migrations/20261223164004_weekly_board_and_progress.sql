create table public.weekly (
  user_id uuid not null references public.profiles(id) on delete cascade,
  week date not null,
  xp int not null default 0 check (xp >= 0),
  plays int not null default 0,
  wins int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);
create index weekly_week_idx on public.weekly(week);
alter table public.weekly enable row level security;
create policy weekly_select on public.weekly for select to authenticated using (private.can_see(user_id));

create table public.progress (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  stats jsonb not null check (jsonb_typeof(stats) = 'object' and pg_column_size(stats) < 4000),
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
create policy progress_select on public.progress for select to authenticated using (user_id = (select auth.uid()));
create policy progress_insert on public.progress for insert to authenticated with check (user_id = (select auth.uid()));
create policy progress_update on public.progress for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.weekly, public.progress from anon, authenticated;
grant select on public.weekly to authenticated;
grant select on public.progress to authenticated;
grant insert (user_id, stats), update (user_id, stats) on public.progress to authenticated;

-- الأسبوع يبدأ السبت بتوقيت بغداد
create function public.week_start() returns date language sql stable set search_path to '' as $$
  select (date_trunc('week', (now() at time zone 'Asia/Baghdad') + interval '2 days') - interval '2 days')::date
$$;

-- النقاط يحسبها الخادم، وبحد أدنى 20 ثانية بين نتيجتين
create function public.add_result(g text, win boolean, solo boolean) returns boolean
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null then raise exception 'auth'; end if;
  if win is null or solo is null or g is null or g not in ('qz','azm','dom','kon','tar','trx') then raise exception 'args'; end if;
  insert into public.weekly as w (user_id, week, xp, plays, wins)
    values (me, public.week_start(), (case when win then 30 else 10 end) * (case when solo then 1 else 2 end), 1, win::int)
  on conflict (user_id, week) do update set xp = w.xp + excluded.xp, plays = w.plays + 1, wins = w.wins + excluded.wins, updated_at = now()
    where w.updated_at < now() - interval '20 seconds';
  get diagnostics n = row_count;
  delete from public.weekly where user_id = me and week < public.week_start() - 60;
  return n > 0;
end $$;

-- هذا الأسبوع والماضي؛ RLS تحصر النتائج بالأصدقاء وأعضاء الكلان
create function public.board() returns table(user_id uuid, cur boolean, xp int, plays int, wins int)
language sql stable security invoker set search_path to '' as $$
  select w.user_id, w.week = public.week_start(), w.xp, w.plays, w.wins from public.weekly w where w.week >= public.week_start() - 7
$$;
revoke execute on function public.week_start(), public.add_result(text,boolean,boolean), public.board() from public, anon;
grant execute on function public.week_start(), public.add_result(text,boolean,boolean), public.board() to authenticated;

revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
