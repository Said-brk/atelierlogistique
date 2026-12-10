-- =============================================================================================
-- Atelier Logistique — SSCC des palettes (étiquettes générées depuis une palettisation)
-- À exécuter une fois dans Supabase : SQL Editor → coller → Run. Ré-exécutable sans danger.
-- Prérequis : 20261210000022_sscc_parametres.sql (compteur partagé).
--
--  • Une ligne par palette étiquetée : SSCC, palettisation, destination, contenu, poids.
--  • Réimpression : le SSCC est réutilisé tant que la palette n'a pas changé (signature).
--  • Palette modifiée ou supprimée par un nouveau calcul : son SSCC passe « annulé », jamais réutilisé.
--  • L'historique reste après la suppression de la palettisation (n° conservé en clair).
-- =============================================================================================

create table if not exists public.pallet_labels (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.organizations(id) on delete cascade,
  sscc               text not null check (sscc ~ '^[0-9]{18}$'),
  palletization_id   uuid references public.palletizations(id) on delete set null,
  palletization_code text,
  pallet_ref         text not null,                 -- PAL-001 (n° de palette dans le plan)
  signature          text not null,                 -- destination + support + contenu : détecte un changement
  destination        text,
  contents           jsonb not null default '[]'::jsonb,   -- [{ reference, quantity, gtin? }]
  gross_weight       numeric,
  status             text not null default 'active' check (status in ('active', 'cancelled')),
  print_count        integer not null default 0,
  printed_at         timestamptz,
  created_by         uuid references auth.users(id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  unique (org_id, sscc)
);
create index if not exists pallet_labels_pz_idx on public.pallet_labels(palletization_id, status);
create index if not exists pallet_labels_org_idx on public.pallet_labels(org_id, created_at desc);
-- Deux personnes qui étiquettent la même palettisation en même temps : une seule réussit.
create unique index if not exists pallet_labels_active_uq on public.pallet_labels(palletization_id, pallet_ref) where status = 'active';

alter table public.pallet_labels enable row level security;
drop policy if exists pallet_labels_read on public.pallet_labels;
create policy pallet_labels_read on public.pallet_labels for select to authenticated using (public.is_member(org_id));
drop policy if exists pallet_labels_insert on public.pallet_labels;
create policy pallet_labels_insert on public.pallet_labels for insert to authenticated with check (public.is_member(org_id));
drop policy if exists pallet_labels_update on public.pallet_labels;
create policy pallet_labels_update on public.pallet_labels for update to authenticated using (public.is_member(org_id)) with check (public.is_member(org_id));
-- Pas de suppression : un SSCC imprimé reste tracé (annulé au besoin).
