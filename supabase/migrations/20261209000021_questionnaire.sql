-- Questionnaire utilisateurs (3 jours après l'inscription) et tableau « Retours utilisateurs »
-- réservé aux administrateurs du site.

-- ---------------------------------------------------------------- Administrateurs du site
-- Distinct des rôles d'entreprise : accès aux retours et à l'activité de tous les comptes.
-- Ajout : insert into public.app_admins (user_id) select id from auth.users where email = '…';
create table if not exists public.app_admins (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.app_admins enable row level security; -- aucune règle : lecture par is_app_admin() seulement

create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- Réponses
create table if not exists public.feedback_surveys (
  user_id             uuid primary key references auth.users(id) on delete cascade,
  org_id              uuid references public.organizations(id) on delete set null,
  status              text not null default 'later' check (status in ('answered', 'dismissed', 'later')),
  lang                text not null default 'fr' check (lang in ('fr', 'en')),
  activity            text check (activity in ('shipper', 'distributor', 'logistics', 'carrier', 'forwarder', 'other')),
  uses                text[] not null default '{}'
                        check (uses <@ array['truck', 'container', 'pallet', 'ldm', 'invoices', 'other']),
  volume              text check (volume in ('lt5', '5to20', '20to100', 'gt100')),
  previous_tool       text check (previous_tool in ('excel', 'experience', 'erp', 'software')),
  previous_tool_name  text check (length(previous_tool_name) <= 120),
  wishes              text[] not null default '{}'
                        check (wishes <@ array['erp_import', 'team', 'labels', 'carriers', 'mobile', 'api'] and cardinality(wishes) <= 2),
  nps                 smallint check (nps between 0 and 10),
  comment             text check (length(comment) <= 2000),
  interview           boolean not null default false,
  shown_count         integer not null default 0,
  answered_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

alter table public.feedback_surveys enable row level security;
drop policy if exists feedback_select on public.feedback_surveys;
drop policy if exists feedback_insert on public.feedback_surveys;
drop policy if exists feedback_update on public.feedback_surveys;
create policy feedback_select on public.feedback_surveys for select to authenticated using (user_id = auth.uid());
create policy feedback_insert on public.feedback_surveys for insert to authenticated
  with check (user_id = auth.uid() and (org_id is null or public.is_member(org_id)));
create policy feedback_update on public.feedback_surveys for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and (org_id is null or public.is_member(org_id)));

create or replace function public.feedback_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if new.status = 'answered' and (tg_op = 'INSERT' or old.status is distinct from 'answered') then new.answered_at := now(); end if;
  return new;
end $$;
drop trigger if exists feedback_touch on public.feedback_surveys;
create trigger feedback_touch before insert or update on public.feedback_surveys
  for each row execute function public.feedback_touch();

-- ---------------------------------------------------------------- Vue administrateur
-- Un compte par ligne : activité réelle (hors chargements de démonstration DEMO-…) et réponses.
create or replace function public.admin_users_overview()
returns table (
  user_id uuid, email text, signed_up_at timestamptz, last_sign_in_at timestamptz, provider text,
  org_name text, shipments bigint, computed bigint, palletizations bigint, invoices bigint, members bigint,
  last_activity timestamptz, survey jsonb
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select u.id, u.email::text, u.created_at, u.last_sign_in_at, (u.raw_app_meta_data->>'provider')::text,
    o.name,
    (select count(*) from public.shipments s where s.org_id = o.id and coalesce(s.external_id, '') not like 'DEMO-%'),
    (select count(*) from public.shipments s where s.org_id = o.id and s.result is not null and coalesce(s.external_id, '') not like 'DEMO-%'),
    (select count(*) from public.palletizations p where p.org_id = o.id),
    (select count(*) from public.carrier_invoices i where i.org_id = o.id),
    (select count(*) from public.organization_members m2 where m2.org_id = o.id),
    greatest(
      (select max(s.updated_at) from public.shipments s where s.org_id = o.id and coalesce(s.external_id, '') not like 'DEMO-%'),
      (select max(p.created_at) from public.palletizations p where p.org_id = o.id),
      (select max(i.created_at) from public.carrier_invoices i where i.org_id = o.id)
    ),
    (select to_jsonb(f) - 'user_id' - 'org_id' from public.feedback_surveys f where f.user_id = u.id)
  from auth.users u
  left join lateral (
    select m.org_id from public.organization_members m where m.user_id = u.id order by m.created_at limit 1
  ) mm on true
  left join public.organizations o on o.id = mm.org_id
  order by u.created_at desc;
end $$;

revoke all on function public.is_app_admin(), public.admin_users_overview() from public, anon;
grant execute on function public.is_app_admin(), public.admin_users_overview() to authenticated;
