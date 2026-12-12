-- =============================================================================================
-- Atelier Logistique — listes paginées : index de tri et de recherche
-- À exécuter une fois dans Supabase : SQL Editor → coller → Run. Ré-exécutable sans danger.
-- Les listes (chargements, palettisations, SSCC) sont triées, filtrées et paginées par la base :
-- ces index gardent les pages rapides quel que soit l'historique.
-- =============================================================================================

create index if not exists shipments_org_updated_idx on public.shipments(org_id, updated_at desc);
create index if not exists palletizations_org_updated_idx on public.palletizations(org_id, updated_at desc);

-- Recherche « contient » (n°, libellé, réf. WMS) : index trigrammes si l'extension pg_trgm est disponible.
do $$ begin
  create extension if not exists pg_trgm with schema extensions;
  execute 'create index if not exists shipments_label_trgm_idx on public.shipments using gin (label extensions.gin_trgm_ops)';
  execute 'create index if not exists shipments_external_trgm_idx on public.shipments using gin (external_id extensions.gin_trgm_ops)';
  execute 'create index if not exists palletizations_label_trgm_idx on public.palletizations using gin (label extensions.gin_trgm_ops)';
exception when others then raise notice 'Index de recherche non créés (pg_trgm indisponible) : les listes fonctionnent quand même. %', sqlerrm;
end $$;
