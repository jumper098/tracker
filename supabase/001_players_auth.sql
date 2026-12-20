-- Fundament V2: Spieler mit festen IDs, Login pro Spieler, Rollen, Zugriffsschutz
-- Idempotent geschrieben: kann gefahrlos mehrfach laufen.

-- 1) Spieler-Tabelle --------------------------------------------------------
create table if not exists public.players (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  user_id    uuid unique references auth.users(id) on delete set null,
  is_admin   boolean not null default false,
  created_at timestamptz not null default now()
);

-- Alle bekannten Namen uebernehmen (Sessions, Turniere, Sitzordnungen)
insert into public.players (name)
select distinct n from (
  select player_name as n from public.poker_sessions
  union select jsonb_array_elements(players)->>'name' from public.poker_tournaments where jsonb_typeof(players) = 'array'
  union select jsonb_array_elements(seats)->>'name' from public.seating_history where jsonb_typeof(seats) = 'array'
) x where n is not null and btrim(n) <> ''
on conflict (name) do nothing;

update public.players set is_admin = true where name = 'David';

-- 2) Sessions bekommen die Spieler-ID ---------------------------------------
alter table public.poker_sessions add column if not exists player_id uuid references public.players(id);
update public.poker_sessions s set player_id = p.id from public.players p where p.name = s.player_name and s.player_id is distinct from p.id;
create index if not exists poker_sessions_player_id_idx on public.poker_sessions(player_id);

-- Trigger: player_id wird immer aus player_name gesetzt, unbekannte Namen werden angelegt.
-- So muessen die bestehenden Seiten beim Speichern nichts von IDs wissen.
create or replace function public.sessions_set_player_id() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.player_name is null then return new; end if;
  insert into public.players(name) values (new.player_name) on conflict (name) do nothing;
  select id into new.player_id from public.players where name = new.player_name;
  return new;
end $$;
drop trigger if exists trg_sessions_player_id on public.poker_sessions;
create trigger trg_sessions_player_id before insert or update of player_name on public.poker_sessions
for each row execute function public.sessions_set_player_id();

-- 3) Hilfsfunktionen --------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.players where user_id = auth.uid() and is_admin)
$$;

-- Einladungscode (nicht lesbar fuer die App, nur ueber claim_player geprueft)
create table if not exists public.app_secrets (key text primary key, value text not null);
alter table public.app_secrets enable row level security;



-- Profil uebernehmen: der eingeloggte Auth-User wird mit einem freien Spieler verknuepft
create or replace function public.claim_player(p_player uuid, p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Nicht eingeloggt'; end if;
  if not exists (select 1 from public.app_secrets where key = 'invite_code' and upper(value) = upper(btrim(p_code))) then
    raise exception 'Einladungscode falsch';
  end if;
  if exists (select 1 from public.players where user_id = auth.uid()) then
    raise exception 'Dieser Account hat schon ein Profil';
  end if;
  update public.players set user_id = auth.uid() where id = p_player and user_id is null;
  if not found then raise exception 'Profil ist schon vergeben'; end if;
end $$;

-- Admin: Account eines Spielers zuruecksetzen (PIN vergessen) -> Profil wieder frei
create or replace function public.reset_player_account(p_player uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid;
begin
  if not public.is_admin() then raise exception 'Nur fuer Admins'; end if;
  select user_id into v_user from public.players where id = p_player;
  update public.players set user_id = null where id = p_player;
  if v_user is not null then delete from auth.users where id = v_user; end if;
end $$;

-- Namen in alten Turnieren und Sitzordnungen mitziehen (JSON)
create or replace function public._rename_in_json(p_old text, p_new text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.poker_tournaments set
    players = (select jsonb_agg(case when e->>'name' = p_old then jsonb_set(e, '{name}', to_jsonb(p_new)) else e end) from jsonb_array_elements(players) e),
    results = (select jsonb_agg(case when e->>'name' = p_old then jsonb_set(e, '{name}', to_jsonb(p_new)) else e end) from jsonb_array_elements(results) e)
  where jsonb_typeof(players) = 'array' and jsonb_typeof(results) = 'array'
    and (players @> jsonb_build_array(jsonb_build_object('name', p_old)) or results @> jsonb_build_array(jsonb_build_object('name', p_old)));
  update public.seating_history set
    seats = (select jsonb_agg(case when e->>'name' = p_old then jsonb_set(e, '{name}', to_jsonb(p_new)) else e end) from jsonb_array_elements(seats) e)
  where jsonb_typeof(seats) = 'array' and seats @> jsonb_build_array(jsonb_build_object('name', p_old));
end $$;
revoke execute on function public._rename_in_json(text, text) from anon, authenticated, public;

-- Umbenennen (Version mit JSON)
create or replace function public.rename_player(p_player uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare v_old text; v_new text := btrim(p_name);
begin
  if v_new = '' then raise exception 'Name fehlt'; end if;
  if not (public.is_admin() or exists (select 1 from public.players where id = p_player and user_id = auth.uid())) then
    raise exception 'Keine Berechtigung';
  end if;
  select name into v_old from public.players where id = p_player;
  if v_old is null then raise exception 'Spieler nicht gefunden'; end if;
  if exists (select 1 from public.players where name = v_new and id <> p_player) then raise exception 'Name ist schon vergeben'; end if;
  update public.players set name = v_new where id = p_player;
  update public.poker_sessions set player_name = v_new where player_id = p_player;
  perform public._rename_in_json(v_old, v_new);
end $$;

-- Admin: zwei Spieler zusammenfuehren (Doppelte wie "Daniel" / "Daniel (Benji)")
create or replace function public.merge_players(p_from uuid, p_into uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_name text; v_from_name text; v_from_user uuid;
begin
  if not public.is_admin() then raise exception 'Nur fuer Admins'; end if;
  if p_from = p_into then raise exception 'Gleicher Spieler'; end if;
  select name into v_name from public.players where id = p_into;
  select name, user_id into v_from_name, v_from_user from public.players where id = p_from;
  if v_name is null or v_from_name is null then raise exception 'Spieler nicht gefunden'; end if;
  update public.poker_sessions set player_name = v_name, player_id = p_into where player_id = p_from;
  perform public._rename_in_json(v_from_name, v_name);
  update public.players set user_id = null where id = p_from;
  update public.players set user_id = coalesce(user_id, v_from_user) where id = p_into;
  delete from public.players where id = p_from;
end $$;

grant execute on function public.claim_player(uuid, text), public.reset_player_account(uuid),
  public.rename_player(uuid, text), public.merge_players(uuid, uuid), public.is_admin() to authenticated;
revoke execute on function public.reset_player_account(uuid), public.merge_players(uuid, uuid),
  public.rename_player(uuid, text), public.claim_player(uuid, text) from anon, public;

-- 4) Zugriffsschutz (RLS) ---------------------------------------------------
-- Lesen: alle (auch Gaeste). Schreiben: nur eingeloggte Spieler. Loeschen fertiger Abende: nur Admin.
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('players','poker_sessions','poker_tournaments','seating_history','session_notes','live_session','live_session_events','live_tournament')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table public.players enable row level security;
create policy "lesen" on public.players for select using (true);
create policy "anlegen" on public.players for insert to authenticated with check (user_id is null and not is_admin);
create policy "admin aendern" on public.players for update to authenticated using (public.is_admin()) with check (true);
create policy "admin loeschen" on public.players for delete to authenticated using (public.is_admin());

do $$
declare t text;
begin
  foreach t in array array['poker_sessions','poker_tournaments','seating_history','session_notes','live_session','live_session_events','live_tournament'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "lesen" on public.%I for select using (true)', t);
    execute format('create policy "anlegen" on public.%I for insert to authenticated with check (true)', t);
    execute format('create policy "aendern" on public.%I for update to authenticated using (true) with check (true)', t);
    if t in ('poker_sessions','poker_tournaments') then
      execute format('create policy "admin loeschen" on public.%I for delete to authenticated using (public.is_admin())', t);
    else
      execute format('create policy "loeschen" on public.%I for delete to authenticated using (true)', t);
    end if;
  end loop;
end $$;

-- Realtime fuer die Spielerliste
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'players') then
    alter publication supabase_realtime add table public.players;
  end if;
end $$;
