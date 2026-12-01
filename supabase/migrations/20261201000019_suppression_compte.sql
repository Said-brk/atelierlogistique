-- =============================================================================================
-- Atelier Logistique — suppression de compte (RGPD, droit à l'effacement) et transfert de propriété
-- À exécuter une fois dans Supabase : SQL Editor → coller → Run. Ré-exécutable sans danger.
--
--  • account_deletion_preview() : ce que la suppression va faire, entreprise par entreprise :
--      - « delete » : seul membre → l'entreprise et toutes ses données sont effacées ;
--      - « transfer » : propriétaire avec d'autres membres → la propriété passe au successeur choisi ;
--      - « leave » : simple membre ou administrateur → il quitte l'entreprise, les données restent à l'équipe.
--  • delete_my_account(p_confirm, p_successors) : confirmation = adresse e-mail du compte ;
--    p_successors = { "<org_id>": "<user_id>" } pour chaque entreprise « transfer ».
--    Efface aussi les invitations reçues, anonymise « rouvert par », puis le compte de connexion
--    (auth.users) : les documents créés gardent l'entreprise mais perdent l'auteur (created_by → null).
--    Les photos de preuve des entreprises effacées sont supprimées du stockage par l'application juste avant.
--  • transfer_ownership(p_org, p_user) : le propriétaire cède l'entreprise à un membre (il devient administrateur).
-- =============================================================================================

-- Le garde des membres autorise le changement de propriétaire quand il passe par ces fonctions.
create or replace function public.members_guard()
returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('al.owner_change', true), '') = 'on' then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' and (old.role = 'owner' or new.role = 'owner') and old.role <> new.role then
    raise exception 'Le rôle de propriétaire ne se modifie pas';
  end if;
  if tg_op = 'INSERT' and new.role = 'owner'
     and exists (select 1 from public.organization_members where org_id = new.org_id) then
    raise exception 'L''entreprise a déjà un propriétaire';
  end if;
  if tg_op = 'DELETE' and old.role = 'owner'
     and exists (select 1 from public.organizations where id = old.org_id) then
    raise exception 'Le propriétaire ne peut pas être retiré';
  end if;
  return coalesce(new, old);
end $$;

-- Transfert de propriété : seul le propriétaire, vers un membre de l'entreprise.
create or replace function public.transfer_ownership(p_org uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.organization_members where org_id = p_org and user_id = auth.uid() and role = 'owner') then
    raise exception 'Seul le propriétaire peut céder l''entreprise';
  end if;
  if p_user = auth.uid() or not exists (select 1 from public.organization_members where org_id = p_org and user_id = p_user) then
    raise exception 'Choisissez un membre de l''entreprise';
  end if;
  perform set_config('al.owner_change', 'on', true);
  update public.organization_members set role = 'admin' where org_id = p_org and user_id = auth.uid();
  update public.organization_members set role = 'owner' where org_id = p_org and user_id = p_user;
  perform set_config('al.owner_change', '', true);
end $$;

create or replace function public.account_deletion_preview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'Connexion requise'; end if;
  return jsonb_build_object(
    'email', (select email from auth.users where id = v),
    'organizations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'org_id', o.id, 'name', o.name, 'role', m.role,
        'action', case
          when not exists (select 1 from public.organization_members x where x.org_id = o.id and x.user_id <> v) then 'delete'
          when m.role = 'owner' then 'transfer' else 'leave' end,
        'shipments', (select count(*) from public.shipments s where s.org_id = o.id),
        'palletizations', (select count(*) from public.palletizations p where p.org_id = o.id),
        'members', (select coalesce(jsonb_agg(jsonb_build_object('user_id', x.user_id, 'email', u.email, 'role', x.role)
                                              order by case x.role when 'admin' then 0 else 1 end, x.created_at), '[]'::jsonb)
                    from public.organization_members x join auth.users u on u.id = x.user_id
                    where x.org_id = o.id and x.user_id <> v)
      ) order by o.name)
      from public.organization_members m join public.organizations o on o.id = m.org_id
      where m.user_id = v), '[]'::jsonb));
end $$;

create or replace function public.delete_my_account(p_confirm text, p_successors jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v uuid := auth.uid(); v_email text; v_name text; r record;
  n_deleted integer := 0; n_left integer := 0; n_transferred integer := 0; succ uuid;
begin
  if v is null then raise exception 'Connexion requise'; end if;
  select lower(email) into v_email from auth.users where id = v;
  if lower(trim(coalesce(p_confirm, ''))) <> v_email then
    raise exception 'Confirmation incorrecte : saisissez l''adresse e-mail du compte';
  end if;
  v_name := public.actor_name();

  for r in select m.org_id, m.role,
                  exists (select 1 from public.organization_members x where x.org_id = m.org_id and x.user_id <> v) as others
           from public.organization_members m where m.user_id = v loop
    if not r.others then
      delete from public.organizations where id = r.org_id;          -- tout part en cascade
      n_deleted := n_deleted + 1;
    else
      if r.role = 'owner' then
        succ := nullif(p_successors ->> r.org_id::text, '')::uuid;
        if succ is null or succ = v or not exists (select 1 from public.organization_members where org_id = r.org_id and user_id = succ) then
          raise exception 'Choisissez le nouveau propriétaire de chaque entreprise que vous partagez';
        end if;
        perform set_config('al.owner_change', 'on', true);
        update public.organization_members set role = 'owner' where org_id = r.org_id and user_id = succ;
        delete from public.organization_members where org_id = r.org_id and user_id = v;
        perform set_config('al.owner_change', '', true);
        n_transferred := n_transferred + 1;
      else
        delete from public.organization_members where org_id = r.org_id and user_id = v;
        n_left := n_left + 1;
      end if;
      -- Données personnelles restées chez l'équipe : le nom n'apparaît plus.
      if v_name is not null then
        update public.shipments set reopened_by = 'Utilisateur supprimé' where org_id = r.org_id and reopened_by = v_name;
      end if;
    end if;
  end loop;

  delete from public.invitations where email = v_email;
  delete from auth.users where id = v;                                -- identités, sessions ; created_by → null
  return jsonb_build_object('deleted', n_deleted, 'transferred', n_transferred, 'left', n_left);
end $$;

revoke all on function public.transfer_ownership(uuid, uuid), public.account_deletion_preview(),
  public.delete_my_account(text, jsonb) from public, anon;
grant execute on function public.transfer_ownership(uuid, uuid), public.account_deletion_preview(),
  public.delete_my_account(text, jsonb) to authenticated;
