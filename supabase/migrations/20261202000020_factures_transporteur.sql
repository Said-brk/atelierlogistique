-- =============================================================================================
-- Atelier Logistique — factures transporteurs (fiche facture + lignes)
-- À exécuter une fois dans Supabase : SQL Editor → coller → Run. Ré-exécutable sans danger.
--
--  • carrier_invoices : une facture d'un transporteur (n°, date, période, total HT annoncé, statut).
--    Une facture couvre un transport ou plusieurs (relevé mensuel, par semaine…).
--  • carrier_invoice_lines : lignes de la facture : transport d'un chargement, gazole, frais annexes
--    (attente, hayon, rendez-vous, 2e présentation, péage, autre), rattachées ou non à un chargement.
--  • Les montants « transport + gazole » d'un chargement sont reportés sur shipments.invoiced_* :
--    la page Contrôle transport continue de comparer facturé / théorique.
-- =============================================================================================

create table if not exists public.carrier_invoices (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  carrier       text not null check (char_length(carrier) between 1 and 40),
  number        text not null check (char_length(number) between 1 and 60),
  invoice_date  date not null default current_date,
  period_from   date,
  period_to     date,
  total_ht      numeric(12, 2),
  status        text not null default 'to_check' check (status in ('to_check', 'approved', 'disputed')),
  note          text check (note is null or char_length(note) <= 2000),
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint carrier_invoices_period check (period_from is null or period_to is null or period_from <= period_to)
);
-- Même n° de facture du même transporteur : une seule fois (doublon bloqué).
create unique index if not exists carrier_invoices_number_uq on public.carrier_invoices (org_id, carrier, upper(number));
create index if not exists carrier_invoices_org_date on public.carrier_invoices (org_id, invoice_date desc);

create table if not exists public.carrier_invoice_lines (
  id            uuid primary key default gen_random_uuid(),
  invoice_id    uuid not null references public.carrier_invoices(id) on delete cascade,
  org_id        uuid not null references public.organizations(id) on delete cascade,
  shipment_id   uuid references public.shipments(id) on delete set null,
  shipment_code text check (shipment_code is null or char_length(shipment_code) <= 60), -- garde la référence après purge
  kind          text not null default 'transport'
                check (kind in ('transport', 'fuel', 'waiting', 'tailgate', 'appointment', 'redelivery', 'toll', 'other')),
  label         text check (label is null or char_length(label) <= 200),
  qty           numeric(12, 3),
  amount        numeric(12, 2) not null,
  sort          integer not null default 0
);
create index if not exists carrier_invoice_lines_invoice on public.carrier_invoice_lines (invoice_id, sort);
create index if not exists carrier_invoice_lines_shipment on public.carrier_invoice_lines (shipment_id) where shipment_id is not null;

alter table public.carrier_invoices enable row level security;
alter table public.carrier_invoice_lines enable row level security;
drop policy if exists carrier_invoices_all on public.carrier_invoices;
create policy carrier_invoices_all on public.carrier_invoices for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));
drop policy if exists carrier_invoice_lines_all on public.carrier_invoice_lines;
create policy carrier_invoice_lines_all on public.carrier_invoice_lines for all to authenticated
  using (public.is_member(org_id)) with check (
    public.is_member(org_id)
    and exists (select 1 from public.carrier_invoices i where i.id = invoice_id and i.org_id = carrier_invoice_lines.org_id)
    and (shipment_id is null or exists (select 1 from public.shipments s where s.id = shipment_id and s.org_id = carrier_invoice_lines.org_id)));

create or replace function public.carrier_invoices_touch()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.created_by := coalesce(new.created_by, auth.uid());
  else new.updated_at := now(); new.org_id := old.org_id; new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists carrier_invoices_touch on public.carrier_invoices;
create trigger carrier_invoices_touch before insert or update on public.carrier_invoices
  for each row execute function public.carrier_invoices_touch();

-- Report sur le chargement : transport + gazole facturés (comparables au coût théorique), quantité, n° de facture.
create or replace function public.sync_shipment_invoice(p_shipment uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_amount numeric; v_qty numeric; v_refs text; v_n integer;
begin
  if p_shipment is null then return; end if;
  select count(*), sum(l.amount) filter (where l.kind in ('transport', 'fuel')),
         sum(l.qty) filter (where l.kind = 'transport'),
         left(string_agg(distinct i.number, ', '), 60)
    into v_n, v_amount, v_qty, v_refs
    from public.carrier_invoice_lines l join public.carrier_invoices i on i.id = l.invoice_id
   where l.shipment_id = p_shipment;
  if v_n = 0 then
    -- Plus aucune ligne de facture : on efface ce qui venait des factures (pas une saisie manuelle sans n°).
    update public.shipments set invoiced_amount = null, invoiced_qty = null, invoice_ref = null, invoiced_on = null
     where id = p_shipment and invoice_ref is not null;
  else
    update public.shipments set invoiced_amount = v_amount, invoiced_qty = v_qty, invoice_ref = v_refs,
           invoiced_on = coalesce(invoiced_on, current_date)
     where id = p_shipment;
  end if;
end $$;

create or replace function public.carrier_invoice_lines_sync()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform public.sync_shipment_invoice(old.shipment_id); end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.sync_shipment_invoice(new.shipment_id);
  end if;
  return null;
end $$;
drop trigger if exists carrier_invoice_lines_sync on public.carrier_invoice_lines;
create trigger carrier_invoice_lines_sync after insert or update or delete on public.carrier_invoice_lines
  for each row execute function public.carrier_invoice_lines_sync();

-- Le n° de facture change : report sur les chargements concernés.
create or replace function public.carrier_invoices_sync()
returns trigger language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  if new.number is distinct from old.number then
    for s in select distinct shipment_id from public.carrier_invoice_lines where invoice_id = new.id and shipment_id is not null loop
      perform public.sync_shipment_invoice(s);
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists carrier_invoices_sync on public.carrier_invoices;
create trigger carrier_invoices_sync after update on public.carrier_invoices
  for each row execute function public.carrier_invoices_sync();

revoke all on function public.sync_shipment_invoice(uuid) from public, anon, authenticated;
