-- Profile ohne Einladungscode: Profil antippen und drin sein, PIN optional pro Spieler.
alter table public.players add column if not exists has_pin boolean not null default false;
update public.players set has_pin = true where user_id is not null and has_pin = false;

drop function if exists public.claim_player(uuid, text);
create or replace function public.claim_player(p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Nicht eingeloggt'; end if;
  if exists (select 1 from public.players where user_id = auth.uid()) then
    raise exception 'Dieser Account hat schon ein Profil';
  end if;
  update public.players set user_id = auth.uid(), has_pin = false where id = p_player and user_id is null;
  if not found then raise exception 'Profil ist schon vergeben'; end if;
end $$;

create or replace function public.set_has_pin(p_has boolean) returns void
language sql security definer set search_path = public as $$
  update public.players set has_pin = p_has where user_id = auth.uid();
$$;

create or replace function public.reset_player_account(p_player uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid;
begin
  if not public.is_admin() then raise exception 'Nur fuer Admins'; end if;
  select user_id into v_user from public.players where id = p_player;
  update public.players set user_id = null, has_pin = false where id = p_player;
  if v_user is not null then delete from auth.users where id = v_user; end if;
end $$;

revoke execute on function public.claim_player(uuid), public.set_has_pin(boolean) from anon, public;
grant execute on function public.claim_player(uuid), public.set_has_pin(boolean) to authenticated;
delete from public.app_secrets where key = 'invite_code';

-- Nachtrag: Admin-Profile koennen nie ohne PIN uebernommen werden
create or replace function public.claim_player(p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Nicht eingeloggt'; end if;
  if exists (select 1 from public.players where id = p_player and is_admin) then
    raise exception 'Admin-Profile brauchen eine PIN';
  end if;
  if exists (select 1 from public.players where user_id = auth.uid()) then
    raise exception 'Dieser Account hat schon ein Profil';
  end if;
  update public.players set user_id = auth.uid(), has_pin = false where id = p_player and user_id is null;
  if not found then raise exception 'Profil ist schon vergeben'; end if;
end $$;
create or replace function public.set_has_pin(p_has boolean) returns void
language sql security definer set search_path = public as $$
  update public.players set has_pin = p_has or is_admin where user_id = auth.uid();
$$;
