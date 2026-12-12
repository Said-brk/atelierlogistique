-- =============================================================================================
-- Atelier Logistique — SSCC des palettes dans les notifications (webhooks) des chargements
-- À exécuter une fois dans Supabase : SQL Editor → coller → Run. Ré-exécutable sans danger.
-- Prérequis : 20261211000023_sscc_palettes.sql (les notifications elles-mêmes : 20261124000005_webhooks.sql).
--
-- Chaque notification (validé, envoyé au quai, chargé…) contient « pallets » : les palettes étiquetées des
-- palettisations reliées au chargement (et aux chargements regroupés dedans) avec SSCC, destination,
-- poids brut et contenu. Le WMS / ERP peut ainsi produire son propre avis d'expédition.
-- =============================================================================================

-- Adresse du site (déjà créée par le script des webhooks ; recréée ici pour que ce script passe seul).
create or replace function public.site_url() returns text language sql immutable as $$ select 'https://atelierlogistique.com' $$;

create or replace function public.webhook_shipment_data(s public.shipments)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'code', s.code, 'reference', s.external_id, 'label', s.label, 'status', s.status, 'version', s.version,
    'departure_date', s.departure_at, 'updated_at', s.updated_at, 'validated_at', s.validated_at,
    'summary', case when s.result ? 'summary' then jsonb_build_object(
      'vehicles', coalesce((s.result->'summary'->>'fleet')::int, 1),
      'vehicle', s.result->'summary'->>'vehicle',
      'units_loaded', coalesce((s.result->'summary'->>'packed')::int, 0),
      'units_not_loaded', coalesce((s.result->'summary'->>'unpacked')::int, 0),
      'fill_rate_pct', round(coalesce((s.result->'summary'->>'fill')::numeric, 0) * 1000) / 10,
      'weight_kg', round(coalesce((s.result->'summary'->>'weight')::numeric, 0))) end,
    'pallets', coalesce((
      select jsonb_agg(jsonb_build_object(
               'sscc', l.sscc, 'pallet', l.pallet_ref, 'palletization', l.palletization_code, 'order', p.external_id,
               'destination', l.destination, 'gross_weight_kg', l.gross_weight, 'contents', l.contents)
             order by l.palletization_code, l.pallet_ref)
      from public.pallet_labels l
      join public.palletizations p on p.id = l.palletization_id
      where l.status = 'active' and l.org_id = s.org_id
        and (p.shipment_id = s.id
             or p.shipment_id in (select m.id from public.shipments m where m.org_id = s.org_id and m.merged_into = s.code))
    ), '[]'::jsonb),
    'links', jsonb_build_object(
      'app', public.site_url() || '/app/chargements/' || s.code,
      'api', public.site_url() || '/api/v1/shipments/' || s.code,
      'dock', case when s.status <> 'cancelled' and (s.result->'plan' ? 'guide' or jsonb_array_length(coalesce(s.result->'plan'->'guides', '[]'::jsonb)) > 0)
                   then public.site_url() || '/q/' || s.share_token end));
$$;
