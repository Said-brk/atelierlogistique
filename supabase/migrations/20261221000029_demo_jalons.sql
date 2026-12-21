-- Données de démonstration cohérentes :
--  • la 1re version d'un chargement prend la date de création du chargement (historique d'exemple antidaté) ;
--  • rattrapage des chargements « DÉMO · » déjà créés : jalons validé / envoyé / chargé / facturé renseignés,
--    versions datées comme le chargement. Ne touche à aucune donnée réelle (libellés « DÉMO · » / « DEMO · » seulement).

create or replace function public.shipments_after_write()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if tg_op = 'INSERT' or new.version <> old.version then
    insert into public.shipment_versions(shipment_id, version, status, result, created_by, created_at)
    values (new.id, new.version, new.status, new.result, auth.uid(),
            case when tg_op = 'INSERT' then least(coalesce(new.created_at, now()), now()) else now() end)
    on conflict (shipment_id, version) do nothing;
  end if;
  return null;
end $function$;

-- Rattrapage sans déclencheurs (pas de nouvelle version, pas de webhook, updated_at conservé).
alter table public.shipments disable trigger user;

with h as (
  select id, departure_at d from public.shipments
   where label ~ '^(DÉMO|DEMO) · ' and status = 'loaded' and departure_at is not null and loaded_at is null
)
update public.shipments s set
  created_at   = h.d - interval '45 hours',
  validated_at = h.d - interval '18 hours',
  sent_at      = h.d - interval '1 hour',
  loaded_at    = h.d + interval '48 minutes',
  updated_at   = h.d + interval '48 minutes',
  invoiced_on  = case when s.invoice_ref is not null then least((h.d + interval '12 days')::date, current_date) end
from h where s.id = h.id;

update public.shipments set validated_at = created_at
 where label ~ '^(DÉMO|DEMO) · ' and status = 'validated' and validated_at is null;

update public.shipments set created_at = departure_at - interval '72 hours', updated_at = departure_at - interval '45 hours'
 where label ~ '^(DÉMO|DEMO) · ' and status = 'cancelled' and merged_into is not null and created_at >= departure_at;

update public.shipment_versions v set created_at = s.created_at
  from public.shipments s
 where s.id = v.shipment_id and s.label ~ '^(DÉMO|DEMO) · ' and v.version = 1 and v.created_at > s.created_at;

alter table public.shipments enable trigger user;
