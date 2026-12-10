-- =============================================================================================
-- Atelier Logistique — étiquettes SSCC : paramètres et compteur partagé
-- À exécuter une fois dans Supabase : SQL Editor → coller → Run. Ré-exécutable sans danger.
--
--  • Paramètres › Sites d'expédition (kind = 'site') et Articles (kind = 'article').
--  • Paramètres › Étiquettes SSCC : réglage unique (kind = 'setting', code = 'sscc').
--  • Agences et destinations : adresse, code postal, GLN… dans data (aucun changement de structure).
--  • sscc_counters : prochain numéro de série par préfixe GS1, réservé de façon atomique
--    (deux personnes qui impriment en même temps n'obtiennent jamais le même SSCC).
-- =============================================================================================

alter table public.reference_items drop constraint if exists reference_items_kind_check;
alter table public.reference_items add constraint reference_items_kind_check
  check (kind in ('vehicle', 'pallet', 'agency', 'tour', 'zone', 'carrier', 'site', 'article', 'setting'));

create table if not exists public.sscc_counters (
  org_id uuid not null references public.organizations(id) on delete cascade,
  prefix text not null check (prefix ~ '^[0-9]{6,12}$'),
  next_serial bigint not null default 1 check (next_serial >= 0),
  updated_at timestamptz not null default now(),
  primary key (org_id, prefix)
);
alter table public.sscc_counters enable row level security;
drop policy if exists sscc_counters_read on public.sscc_counters;
create policy sscc_counters_read on public.sscc_counters for select to authenticated using (public.is_member(org_id));
-- Pas d'écriture directe : uniquement par les fonctions ci-dessous.

-- Réserve p_count numéros consécutifs pour ce préfixe et renvoie le premier.
-- p_min : premier numéro souhaité (reprise d'une numérotation existante) ; le compteur ne recule jamais.
create or replace function public.reserve_sscc_serials(p_org uuid, p_prefix text, p_count integer, p_min bigint default 1)
returns bigint language plpgsql security definer set search_path = public as $$
declare first bigint; cap bigint;
begin
  if not public.is_member(p_org) then raise exception 'Accès refusé'; end if;
  if p_prefix !~ '^[0-9]{6,12}$' then raise exception 'Préfixe GS1 invalide'; end if;
  if p_count is null or p_count < 1 or p_count > 500 then raise exception 'Nombre de palettes invalide (1 à 500)'; end if;
  cap := power(10, 16 - length(p_prefix))::bigint; -- numéros de série possibles : 0 … cap - 1
  insert into public.sscc_counters as c (org_id, prefix, next_serial)
    values (p_org, p_prefix, greatest(coalesce(p_min, 1), 0) + p_count)
  on conflict (org_id, prefix) do update
    set next_serial = greatest(c.next_serial, greatest(coalesce(p_min, 1), 0)) + p_count, updated_at = now()
  returning next_serial - p_count into first;
  if first + p_count > cap then raise exception 'Numéros de série épuisés pour ce préfixe'; end if;
  return first;
end $$;
revoke all on function public.reserve_sscc_serials(uuid, text, integer, bigint) from public, anon;
grant execute on function public.reserve_sscc_serials(uuid, text, integer, bigint) to authenticated;

-- Administrateurs : place le compteur à p_next (reprise d'une numérotation, correction). Jamais en arrière,
-- sauf p_force (après confirmation dans l'écran) : risque de doublons si des étiquettes ont déjà été imprimées.
create or replace function public.set_sscc_counter(p_org uuid, p_prefix text, p_next bigint, p_force boolean default false)
returns bigint language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  if not public.is_admin(p_org) then raise exception 'Réservé aux administrateurs'; end if;
  if p_prefix !~ '^[0-9]{6,12}$' then raise exception 'Préfixe GS1 invalide'; end if;
  if p_next is null or p_next < 0 or p_next >= power(10, 16 - length(p_prefix)) then raise exception 'Numéro invalide'; end if;
  insert into public.sscc_counters as c (org_id, prefix, next_serial) values (p_org, p_prefix, p_next)
  on conflict (org_id, prefix) do update
    set next_serial = case when p_force then p_next else greatest(c.next_serial, p_next) end, updated_at = now()
  returning next_serial into v;
  return v;
end $$;
revoke all on function public.set_sscc_counter(uuid, text, bigint, boolean) from public, anon;
grant execute on function public.set_sscc_counter(uuid, text, bigint, boolean) to authenticated;
