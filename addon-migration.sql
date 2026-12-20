-- Einmal im Supabase SQL Editor ausführen (Supabase → SQL Editor → New query → Run)
alter table poker_sessions add column if not exists addons numeric default 0;
alter table poker_sessions add column if not exists addon_count integer default 0;
