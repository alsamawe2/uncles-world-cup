alter table public.invites drop constraint invites_game_check;
alter table public.invites add constraint invites_game_check check (game in ('mafia','qz','azm','dom','kon','amg','tar','trx'));
