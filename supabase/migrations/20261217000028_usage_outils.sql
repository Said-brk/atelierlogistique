-- =============================================================================================
-- Usage des outils (anonyme) : compteurs par jour et par événement (plans calculés, palettisations,
-- mètres plancher, étiquettes SSCC, exports, comptes créés…). Aucune donnée saisie, aucun identifiant :
-- seulement « tel événement, tel jour, N fois ». Lisible par les administrateurs du site seulement.
-- =============================================================================================

create table if not exists public.tool_event_counts (
  day date not null default (now() at time zone 'Europe/Paris')::date,
  event text not null check (event ~ '^[a-z][a-z0-9_]{2,47}$'),
  n integer not null default 0,
  primary key (day, event)
);
alter table public.tool_event_counts enable row level security;
drop policy if exists tool_event_counts_admin on public.tool_event_counts;
create policy tool_event_counts_admin on public.tool_event_counts for select to authenticated using (public.is_app_admin());

-- Envoi depuis le navigateur (visiteur ou connecté). Plafonds : 200 événements différents par jour,
-- 100 000 par événement et par jour.
create or replace function public.track_tool_event(p_event text)
returns void language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Europe/Paris')::date;
begin
  if p_event is null or p_event !~ '^[a-z][a-z0-9_]{2,47}$' then return; end if;
  if not exists (select 1 from public.tool_event_counts where day = d and event = p_event)
     and (select count(*) from public.tool_event_counts where day = d) >= 200 then return; end if;
  insert into public.tool_event_counts (day, event, n) values (d, p_event, 1)
  on conflict (day, event) do update set n = public.tool_event_counts.n + 1 where public.tool_event_counts.n < 100000;
end $$;
revoke all on function public.track_tool_event(text) from public;
grant execute on function public.track_tool_event(text) to anon, authenticated;
