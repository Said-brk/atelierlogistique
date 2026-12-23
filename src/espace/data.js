// Accès aux données de l'espace connecté (Supabase). Toutes les requêtes passent par les règles
// d'accès de la base : un utilisateur ne lit et n'écrit que dans son entreprise.

import { t as tr, numLocale } from '../shared/i18n/core';
import { getSupabase } from '../shared/account/supabase';
import { recordsToColisRows } from '../outils/optimiseur-chargement/import/colisSchema';
import { newRowId } from '../outils/optimiseur-chargement/uiHelpers';
import { palletsToLoadRecords } from '../outils/palettisation/engine/toLoad';
import { alignStops } from './loadTruck/stops';

// Libellés traduits à la lecture (langue de l'utilisateur) : accesseurs « get ».
export const STATUS = {
  new: { get label() { return tr('Nouveau'); }, color: '#1D4ED8', bg: '#EFF6FF' },
  in_progress: { get label() { return tr('En cours'); }, color: '#B45309', bg: '#FFFBEB' },
  validated: { get label() { return tr('Validé'); }, color: '#15803D', bg: '#F0FDF4' },
  sent: { get label() { return tr('Envoyé'); }, color: '#0F766E', bg: '#F0FDFA' },
  partially_loaded: { get label() { return tr('Chargé en partie'); }, color: '#7C3AED', bg: '#FAF5FF' },
  loaded: { get label() { return tr('Chargé'); }, color: '#6D28D9', bg: '#F5F3FF' },
  cancelled: { get label() { return tr('Annulé'); }, color: '#64748B', bg: '#F1F5F9' },
};
export const SOURCE = { api: 'API', get file() { return tr('Fichier'); }, get web() { return tr('Saisie'); } };

const fail = (error) => { if (error) throw new Error(error.message); };

// Les listes ne lisent que le résumé du plan (result->summary), pas le plan 3D complet (lourd).
const SUMMARY = 'summary:result->summary';
const withSummary = (rows) => rows.map(({ summary, ...r }) => ({ ...r, result: summary ? { summary } : null }));

/** Taille de page des listes de l'espace. */
export const PAGE_SIZE = 50;

/** Texte de recherche sans les caractères qui ont un sens dans un filtre PostgREST (, ( ) * % " \). */
export const searchTerm = (q) => String(q ?? '').replace(/[,()*%"\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

/**
 * Une page d'une liste de documents, filtrée et triée par la base (pas de limite d'historique) :
 * statut, recherche (contient, sans casse) sur `searchCols`, page n° `page` (0 = la plus récente).
 * Renvoie { rows, total } (total = nombre de documents qui correspondent au filtre).
 */
async function pageOf(table, fields, orgId, { status = '', q = '', page = 0, pageSize = PAGE_SIZE, searchCols, order = 'updated_at' } = {}) {
  const sb = await getSupabase();
  let query = sb.from(table).select(fields, { count: 'exact' }).eq('org_id', orgId)
    .order(order, { ascending: false }).range(page * pageSize, page * pageSize + pageSize - 1);
  if (status) query = query.eq('status', status);
  const term = searchTerm(q);
  if (term) query = query.or(searchCols.map((c) => `${c}.ilike."*${term}*"`).join(','));
  const { data, error, count } = await query;
  fail(error);
  return { rows: withSummary(data ?? []), total: count ?? 0 };
}

/** Nombre de documents par statut (onglets des listes, tableau de bord) : un comptage par statut, sans lire les lignes. */
export async function statusCounts(table, orgId, statuses) {
  const sb = await getSupabase();
  const head = (st) => {
    let q = sb.from(table).select('id', { count: 'exact', head: true }).eq('org_id', orgId);
    if (st) q = q.eq('status', st);
    return q.then(({ count, error }) => { fail(error); return [st, count ?? 0]; });
  };
  return Object.fromEntries(await Promise.all(['', ...statuses].map(head)));
}

export async function myOrganizations(userId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('organization_members')
    .select('role, organizations(*)').eq('user_id', userId);
  fail(error);
  return data.filter((m) => m.organizations).map((m) => ({ ...m.organizations, role: m.role }));
}

/** Crée l'entreprise ; prefs = { currency, units } (ignorées si la base n'a pas encore ces colonnes). */
export async function createOrganization(name, prefs = null) {
  const sb = await getSupabase();
  const { data: id, error } = await sb.rpc('create_organization', { p_name: name.trim() });
  fail(error);
  if (prefs && id) await sb.from('organizations').update(prefs).eq('id', id);
  return id;
}

/** Devise et unités de l'entreprise (administrateurs). */
export async function saveOrganizationUnits(id, prefs) {
  const sb = await getSupabase();
  const { error } = await sb.from('organizations').update(prefs).eq('id', id);
  if (error && /column|schema cache/i.test(error.message)) throw new Error(tr('Devise et unités indisponibles : exécutez le script SQL {n} dans Supabase.', { n: '20261127000016' }));
  fail(error);
}

export async function renameOrganization(id, name) {
  const sb = await getSupabase();
  const { error } = await sb.from('organizations').update({ name: name.trim() }).eq('id', id);
  fail(error);
}

const LIST_FIELDS = `id, code, label, external_id, source, status, version, departure_at, tour, carrier, carrier_cost, created_at, updated_at, ${SUMMARY}, palletizations(code)`;

/** Liste paginée des chargements (recherche : n°, libellé, réf. WMS, tournée, transporteur). */
export const pageShipments = (orgId, opts) => pageOf('shipments', LIST_FIELDS, orgId, { ...opts, searchCols: ['code', 'label', 'external_id', 'tour', 'carrier'] });

export async function getShipment(code) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('shipments').select('*').eq('code', code).maybeSingle();
  fail(error);
  return data;
}

export async function createShipment(orgId, fields = {}) {
  const sb = await getSupabase();
  const label = fields.label ?? tr('Chargement du {d}', { d: new Date().toLocaleDateString(numLocale(), { day: 'numeric', month: 'long' }) });
  const { data, error } = await sb.from('shipments')
    .insert({ org_id: orgId, source: 'web', label, input: { rows: [] }, ...fields }).select('code').single();
  fail(error);
  return data.code;
}

/** Le document a changé en base depuis sa lecture (autre onglet, collègue, WMS) : remote = version en base. */
export class ConflictError extends Error {
  constructor(remote) { super(tr('Document modifié ailleurs')); this.name = 'ConflictError'; this.remote = remote; }
}

/**
 * Mise à jour avec contrôle de concurrence : expected = updated_at lu (null : sans contrôle). Si le document a
 * changé entre-temps, rien n'est écrit et ConflictError porte la version en base.
 */
async function guardedUpdate(table, id, patch, expected, select, reload) {
  const sb = await getSupabase();
  let q = sb.from(table).update(patch).eq('id', id);
  if (expected) q = q.eq('updated_at', expected);
  const { data, error } = await q.select(select);
  fail(error);
  if (data?.length) return data[0];
  const remote = await reload();
  if (!remote) throw new Error(tr('Document introuvable (supprimé ?).'));
  throw new ConflictError(remote);
}

export async function updateShipment(id, patch, expected = null) {
  return guardedUpdate('shipments', id, patch, expected, '*', async () => {
    const sb = await getSupabase();
    const { data } = await sb.from('shipments').select('*').eq('id', id).maybeSingle();
    return data;
  });
}

export async function signOut() {
  const sb = await getSupabase();
  await sb.auth.signOut();
}

// ---------------------------------------------------------------- Palettisations
const PZ_FIELDS = `id, code, label, external_id, source, status, version, created_at, updated_at, ${SUMMARY}, shipment_id, shipments(code, label, status)`;

/** Liste paginée des palettisations (recherche : n°, libellé, réf. WMS). */
export const pagePalletizations = (orgId, opts) => pageOf('palletizations', PZ_FIELDS, orgId, { ...opts, searchCols: ['code', 'label', 'external_id'] });

export async function getPalletization(code) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('palletizations').select('*, shipments(code, label)').eq('code', code).maybeSingle();
  fail(error);
  return data;
}

export async function createPalletization(orgId, fields = {}) {
  const sb = await getSupabase();
  const label = fields.label ?? tr('Palettisation du {d}', { d: new Date().toLocaleDateString(numLocale(), { day: 'numeric', month: 'long' }) });
  const { data, error } = await sb.from('palletizations')
    .insert({ org_id: orgId, source: 'web', label, input: { rows: [] }, ...fields }).select('code').single();
  fail(error);
  return data.code;
}

export async function updatePalletization(id, patch, expected = null) {
  return guardedUpdate('palletizations', id, patch, expected, '*, shipments(code, label)', async () => {
    const sb = await getSupabase();
    const { data } = await sb.from('palletizations').select('*, shipments(code, label)').eq('id', id).maybeSingle();
    return data;
  });
}

/** Palettisations qui alimentent un chargement (navigation chargement → palettes). */
export async function palletizationsOfShipment(shipmentId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('palletizations').select(`code, label, ${SUMMARY}`).eq('shipment_id', shipmentId).order('created_at');
  fail(error);
  return withSummary(data);
}

/** Lignes de chargement des palettes d'une palettisation (marquées de son n° : origin). */
export function palletRows(pzCode, records) {
  return recordsToColisRows(records).map((r) => ({ id: newRowId(), ...r, origin: pzCode }));
}

/**
 * Écrit les palettes dans le chargement (en base) : remplace celles déjà reçues de cette palettisation, garde
 * les autres lignes ; le plan est à recalculer. Refusé si le chargement n'est plus modifiable. Contrôle de
 * concurrence : la mise à jour ne passe que si le chargement n'a pas changé depuis sa lecture (2 essais).
 */
export async function putPalletsInShipment(shipmentId, pzCode, rows) {
  const sb = await getSupabase();
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data: s, error } = await sb.from('shipments').select('id, code, status, input, updated_at').eq('id', shipmentId).single();
    fail(error);
    if (!OPEN_STATUSES.includes(s.status)) throw new Error(tr('Le chargement {code} n’est plus modifiable ({status}).', { code: s.code, status: STATUS[s.status]?.label ?? s.status })); // eslint-disable-line no-use-before-define
    const kept = (s.input?.rows ?? []).filter((r) => r.origin !== pzCode && (r.reference || r.length));
    const input = { ...(s.input ?? {}), rows: [...kept, ...alignStops(kept, rows)], excludedStops: [] };
    const { data, error: e2 } = await sb.from('shipments').update({ input, result: null }).eq('id', s.id).eq('updated_at', s.updated_at).select('code');
    fail(e2);
    if (data?.length) return s.code;
  }
  throw new Error(tr('Le chargement vient d’être modifié par ailleurs : réessayez.'));
}

/**
 * Depuis un chargement : reprend les palettes de palettisations déjà calculées (même effet que « Charger le camion »
 * depuis chacune d'elles). Renvoie le nombre de palettes ajoutées.
 */
export async function pullPalletizations(shipment, codes) {
  let count = 0;
  for (const code of codes) {
    const pz = await getPalletization(code);
    const plan = pz?.result?.plan?.base;
    if (!plan?.pallets?.length) throw new Error(tr('{code} : aucune palette calculée. Ouvrez-la et lancez le calcul.', { code }));
    const rows = palletRows(pz.code, palletsToLoadRecords(plan.pallets, plan.specs, pz.input?.stacking ?? 'AUTO'));
    await linkPalletization(pz, shipment, rows); // eslint-disable-line no-use-before-define
    count += plan.pallets.length;
  }
  return count;
}

/** Crée un chargement avec les palettes d'une palettisation et les relie ; renvoie le n° du chargement. */
export async function createShipmentForPalletization(orgId, pz, rows, extra = {}) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('shipments')
    .insert({ org_id: orgId, source: 'web', label: pz.label ? tr('Chargement — {label}', { label: pz.label }) : undefined, input: { rows }, ...extra })
    .select('id, code').single();
  fail(error);
  return linkPalletization(pz, data, null); // eslint-disable-line no-use-before-define
}

/**
 * Ajout partiel : les palettes qui rentrent vont dans le chargement choisi, le reste dans un nouveau chargement
 * (relié à la palettisation). Renvoie { kept, created }.
 */
export async function splitPalletization(orgId, pz, shipment, fitRows, restRows, extra = {}) {
  await putPalletsInShipment(shipment.id, pz.code, fitRows);
  // La palettisation est reliée au nouveau chargement : ses palettes ne doivent pas être retirées du chargement choisi.
  const link = pz.shipment_id === shipment.id ? { ...pz, shipment_id: null } : pz;
  const created = await createShipmentForPalletization(orgId, link, restRows, extra);
  return { kept: shipment.code, created };
}

/** Chargements qui peuvent encore recevoir des palettes : Nouveau ou En cours (pas validés, envoyés ni annulés). */
export const OPEN_STATUSES = ['new', 'in_progress'];
export async function openShipments(orgId, limit = 50, { withInput = false } = {}) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('shipments').select(withInput ? `${LIST_FIELDS}, input` : LIST_FIELDS).eq('org_id', orgId).in('status', OPEN_STATUSES)
    .order('updated_at', { ascending: false }).limit(limit);
  fail(error);
  return withSummary(data);
}

/**
 * Relie une palettisation à un chargement. rows : ses palettes, écrites d'abord dans le chargement (null : déjà
 * fait à la création). Si elle alimentait un autre chargement encore modifiable, ses palettes en sont retirées
 * ensuite (lignes marquées de son n°) et le plan de ce chargement est à recalculer.
 */
export async function linkPalletization(pz, shipment, rows) {
  const sb = await getSupabase();
  if (rows) await putPalletsInShipment(shipment.id, pz.code, rows);
  const { error } = await sb.from('palletizations').update({ shipment_id: shipment.id }).eq('id', pz.id);
  fail(error);
  if (pz.shipment_id && pz.shipment_id !== shipment.id) {
    const { data: old } = await sb.from('shipments').select('id, status, input').eq('id', pz.shipment_id).maybeSingle();
    const oldRows = old?.input?.rows;
    if (old && OPEN_STATUSES.includes(old.status) && Array.isArray(oldRows) && oldRows.some((r) => r.origin === pz.code)) {
      const { error: e0 } = await sb.from('shipments').update({ input: { ...old.input, rows: oldRows.filter((r) => r.origin !== pz.code) }, result: null }).eq('id', old.id);
      fail(e0);
    }
  }
  return shipment.code;
}

// ---------------------------------------------------------------- Lien quai (cariste, sans compte)
/** Lien permanent d'un chargement : ouvre le dernier plan enregistré, sans compte. */
export const shareUrlOf = (doc) => (doc?.share_token ? `${window.location.origin}/q/${doc.share_token}` : null);

/** Chargement ouvert par son lien de partage (fonction de la base, accessible sans compte). */
export async function shipmentByToken(token) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('shipment_by_token', { p_token: token });
  fail(error);
  return data?.[0] ?? null;
}

// ---------------------------------------------------------------- Mot de passe
/** Définit ou change le mot de passe (connexion sans attendre d'e-mail). */
export async function setPassword(password) {
  const sb = await getSupabase();
  const { error } = await sb.auth.updateUser({ password, data: { has_password: true } });
  if (error && /different from the old/i.test(error.message)) return; // même mot de passe : rien à faire
  if (error && /weak|at least/i.test(error.message)) throw new Error(tr('Mot de passe trop simple : 8 caractères minimum, avec lettres et chiffres.'));
  fail(error);
}

// ---------------------------------------------------------------- Équipe et invitations
export const ROLES = { get owner() { return tr('Propriétaire'); }, get admin() { return tr('Administrateur'); }, get member() { return tr('Membre'); } };

export async function orgMembers(orgId) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('org_members', { p_org: orgId });
  fail(error);
  return data;
}

export async function setMemberRole(orgId, userId, role) {
  const sb = await getSupabase();
  const { error } = await sb.from('organization_members').update({ role }).eq('org_id', orgId).eq('user_id', userId);
  fail(error);
}

/** Retirer un membre (ou se retirer soi-même : quitter l'entreprise). */
export async function removeMember(orgId, userId) {
  const sb = await getSupabase();
  const { error } = await sb.from('organization_members').delete().eq('org_id', orgId).eq('user_id', userId);
  fail(error);
}

export async function listInvitations(orgId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('invitations').select('id, email, role, created_at, expires_at').eq('org_id', orgId).order('created_at', { ascending: false });
  fail(error);
  return data;
}

export async function inviteMember(orgId, email, role) {
  const sb = await getSupabase();
  const { error } = await sb.rpc('invite_member', { p_org: orgId, p_email: email.trim().toLowerCase(), p_role: role });
  fail(error);
}

export async function revokeInvitation(id) {
  const sb = await getSupabase();
  const { error } = await sb.from('invitations').delete().eq('id', id);
  fail(error);
}

export async function myInvitations() {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('my_invitations');
  fail(error);
  return data ?? [];
}

export async function acceptInvitation(id) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('accept_invitation', { p_id: id });
  fail(error);
  return data; // id de l'entreprise rejointe
}

export async function declineInvitation(id) {
  const sb = await getSupabase();
  const { error } = await sb.rpc('decline_invitation', { p_id: id });
  fail(error);
}

/** Lien et message d'invitation à envoyer au collègue (la création du compte se fait avec son adresse). */
export function invitationMessage(orgName, email) {
  const url = `${window.location.origin}/connexion?mode=inscription&email=${encodeURIComponent(email)}`;
  const text = [
    tr('Bonjour,'), '',
    tr('Je t’invite à rejoindre « {org} » sur Atelier Logistique (chargements, palettisations, plans 3D).', { org: orgName }), '',
    tr('1. Ouvre ce lien et crée ton compte avec l’adresse {email} :', { email }), url,
    tr('2. Choisis ton mot de passe, connecte-toi et accepte l’invitation.'), '',
    tr('Tu as déjà un compte avec cette adresse ? Connecte-toi simplement : l’invitation t’attend.'),
  ].join('\n');
  return { url, text, subject: tr('Invitation à rejoindre {org} sur Atelier Logistique', { org: orgName }) };
}

// ---------------------------------------------------------------- Clés d'API
export async function listApiKeys(orgId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('api_keys').select('id, name, prefix, created_at, last_used_at, revoked_at').eq('org_id', orgId).order('created_at', { ascending: false });
  fail(error);
  return data;
}

/** Crée une clé : renvoyée EN CLAIR une seule fois (la base n'en garde que l'empreinte). */
export async function createApiKey(orgId, name) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('create_api_key', { p_org: orgId, p_name: name });
  fail(error);
  return data?.[0];
}

export async function revokeApiKey(id) {
  const sb = await getSupabase();
  const { error } = await sb.from('api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', id);
  fail(error);
}

/** Appels des 30 derniers jours (total et erreurs). */
export async function apiUsage(orgId) {
  const sb = await getSupabase();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const q = () => sb.from('usage_events').select('id', { count: 'exact', head: true }).eq('org_id', orgId).gte('created_at', since);
  const [all, errors] = await Promise.all([q(), q().gte('http_status', 400)]);
  fail(all.error); fail(errors.error);
  return { calls: all.count ?? 0, errors: errors.count ?? 0 };
}

// ---------------------------------------------------------------- Notifications (webhooks)
export const WEBHOOK_EVENTS = [
  { id: 'shipment.validated', get label() { return tr('Chargement validé'); } },
  { id: 'shipment.sent', get label() { return tr('Envoyé au quai'); } },
  { id: 'shipment.partially_loaded', get label() { return tr('Chargé en partie (flotte)'); } },
  { id: 'shipment.loaded', get label() { return tr('Chargé (photo du cariste)'); } },
  { id: 'shipment.cancelled', get label() { return tr('Annulé'); } },
  { id: 'shipment.reopened', get label() { return tr('Rouvert (après validation)'); } },
];

export async function listWebhooks(orgId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('webhooks').select('id, url, description, events, secret, active, created_at, last_status, last_delivery_at, failure_count').eq('org_id', orgId).order('created_at');
  fail(error);
  return data;
}

export async function createWebhook(orgId, url, events, description) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('webhooks').insert({ org_id: orgId, url: url.trim(), events, description: description?.trim() || null }).select('id').single();
  if (error && /check constraint/i.test(error.message)) throw new Error(tr('Adresse refusée : elle doit commencer par https:// et être publique (pas d’adresse locale).'));
  fail(error);
  return data;
}

export async function updateWebhook(id, patch) {
  const sb = await getSupabase();
  const { error } = await sb.from('webhooks').update(patch).eq('id', id);
  fail(error);
}

export async function deleteWebhook(id) {
  const sb = await getSupabase();
  const { error } = await sb.from('webhooks').delete().eq('id', id);
  fail(error);
}

export async function testWebhook(id) {
  const sb = await getSupabase();
  const { error } = await sb.rpc('webhook_test', { p_webhook: id });
  fail(error);
}

export async function listDeliveries(orgId, limit = 15) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('webhook_deliveries').select('id, webhook_id, event, shipment_code, status, attempt, http_status, error, created_at, next_attempt_at').eq('org_id', orgId).order('created_at', { ascending: false }).limit(limit);
  fail(error);
  return data;
}

// ---------------------------------------------------------------- Preuve de chargement (photos du cariste)
const PROOF_BUCKET = 'preuves';

/** Cariste (sans compte) : envoie les photos dans le dossier du lien quai, puis confirme le chargement. */
export async function confirmLoadingWithPhotos(token, truck, name, blobs) {
  const sb = await getSupabase();
  const paths = [];
  for (const b of blobs) {
    const path = `${token}/${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from(PROOF_BUCKET).upload(path, b, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error(tr('Photo non envoyée : {msg}', { msg: error.message }));
    paths.push(path);
  }
  const { data, error } = await sb.rpc('confirm_loading', { p_token: token, p_truck: truck, p_name: name || null, p_photos: paths });
  fail(error);
  return data;
}

/** Preuves de chargement d'un chargement, avec des liens temporaires (1 h) vers les photos. */
export async function loadingProofs(shipmentId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('shipment_loadings').select('id, truck, loaded_by, photos, created_at').eq('shipment_id', shipmentId).order('created_at', { ascending: false });
  fail(error);
  const all = data.flatMap((l) => l.photos);
  if (!all.length) return data.map((l) => ({ ...l, urls: [] }));
  const { data: signed, error: e2 } = await sb.storage.from(PROOF_BUCKET).createSignedUrls(all, 3600);
  fail(e2);
  const urlOf = Object.fromEntries((signed ?? []).map((x) => [x.path, x.signedUrl]));
  return data.map((l) => ({ ...l, urls: l.photos.map((p) => urlOf[p]).filter(Boolean) }));
}

/** « Marquer chargé » depuis l'espace, sans passer par le QR code (tous les camions restants). */
export async function markShipmentLoaded(id) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('mark_shipment_loaded', { p_id: id });
  if (error && /mark_shipment_loaded/.test(error.message)) throw new Error(tr('Fonction absente de la base : exécutez la migration 20261128000017 dans Supabase.'));
  fail(error);
  return data;
}

/** Statut seul (léger) : suivi du chargement au quai pendant que la page est ouverte. */
export async function shipmentStatus(id) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('shipments').select('status, loaded_at, version, updated_at').eq('id', id).maybeSingle();
  fail(error);
  return data;
}
/** Chargements au quai : contenu figé (le verrou est aussi dans la base). */
export const DOCK_STATUSES = ['sent', 'partially_loaded', 'loaded'];

// ---------------------------------------------------------------- Tables de référence
// Véhicules / contenants, supports de palettisation, réglages (arrimage) de l'entreprise.

const REF_COLS = 'id, kind, code, label, data, active, sort';

export async function listReferences(orgId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('reference_items').select(REF_COLS).eq('org_id', orgId).order('sort');
  fail(error);
  return data;
}

/** Création (sans id) ou modification. */
export async function saveReference(orgId, item) {
  const sb = await getSupabase();
  const row = { kind: item.kind, code: item.code.trim(), label: item.label.trim(), data: item.data, active: item.active, sort: Number(item.sort) || 0 };
  const q = item.id ? sb.from('reference_items').update(row).eq('id', item.id) : sb.from('reference_items').insert({ org_id: orgId, ...row });
  const { data, error } = await q.select(REF_COLS).single();
  if (error?.code === '23505') throw new Error(tr('Le code « {code} » existe déjà.', { code: row.code }));
  fail(error);
  return data;
}

export async function deleteReference(id) {
  const sb = await getSupabase();
  const { error } = await sb.from('reference_items').delete().eq('id', id);
  fail(error);
}

export async function resetReferences(orgId, kind) {
  const sb = await getSupabase();
  const { error } = await sb.rpc('reset_reference_items', { p_org: orgId, p_kind: kind });
  fail(error);
}

// ---------------------------------------------------------------- Compteur SSCC (script 20261210000022)
/** Prochain numéro de série pour ce préfixe (null : jamais utilisé ; undefined : table absente). */
export async function getSsccCounter(orgId, prefix) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('sscc_counters').select('next_serial').eq('org_id', orgId).eq('prefix', prefix).maybeSingle();
  if (error && /sscc_counters/.test(error.message) && /does not exist|schema cache|not find/i.test(error.message)) return undefined;
  fail(error);
  return data ? Number(data.next_serial) : null;
}

/** Réserve count numéros consécutifs (atomique, partagé par l'équipe) : renvoie le premier. */
export async function reserveSsccSerials(orgId, prefix, count, min = 1) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('reserve_sscc_serials', { p_org: orgId, p_prefix: prefix, p_count: count, p_min: min });
  fail(error);
  return Number(data);
}

/** Administrateurs : place le compteur (jamais en arrière sans force). */
export async function setSsccCounter(orgId, prefix, next, force = false) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('set_sscc_counter', { p_org: orgId, p_prefix: prefix, p_next: next, p_force: force });
  fail(error);
  return Number(data);
}

// ---------------------------------------------------------------- SSCC des palettes (script 20261211000023)
const missingLabels = (error) => error && /pallet_labels/.test(error.message) && /does not exist|schema cache|not find/i.test(error.message);
const LABELS_SQL = () => new Error(tr('Étiquettes de palettes indisponibles : exécutez le script SQL {n} dans Supabase.', { n: '20261211000023' }));

/** SSCC déjà attribués aux palettes d'une palettisation (actifs et annulés). */
export async function palletLabelsOf(palletizationId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('pallet_labels').select('*').eq('palletization_id', palletizationId).order('created_at');
  if (missingLabels(error)) throw LABELS_SQL();
  fail(error);
  return data ?? [];
}

/**
 * Enregistre les étiquettes : annule les SSCC des palettes modifiées, réserve des numéros au compteur
 * partagé pour les nouvelles palettes et les inscrit. rows(first) : lignes à insérer pour le 1er numéro.
 */
export async function assignPalletLabels(orgId, { cancelIds, prefix, count, makeRows }) {
  const sb = await getSupabase();
  if (cancelIds.length) {
    const { error } = await sb.from('pallet_labels').update({ status: 'cancelled' }).in('id', cancelIds);
    if (missingLabels(error)) throw LABELS_SQL();
    fail(error);
  }
  if (!count) return [];
  const first = await reserveSsccSerials(orgId, prefix, count); // eslint-disable-line no-use-before-define
  const rows = makeRows(first).map((r) => ({ ...r, org_id: orgId }));
  const { data, error } = await sb.from('pallet_labels').insert(rows).select('*');
  if (missingLabels(error)) throw LABELS_SQL();
  if (error && /pallet_labels_active_uq|duplicate key/.test(error.message)) throw new Error(tr('Ces palettes viennent d’être étiquetées par un autre utilisateur : rouvrez les étiquettes.'));
  fail(error);
  return data ?? [];
}

/** Impression : compteur et date de dernière impression (pour l'historique). */
export async function markPalletLabelsPrinted(labels) {
  const sb = await getSupabase();
  const now = new Date().toISOString();
  await Promise.all(labels.map((l) => sb.from('pallet_labels').update({ print_count: (l.print_count ?? 0) + 1, printed_at: now }).eq('id', l.id)));
}

/** Historique des SSCC : recherche par SSCC (avec ou sans espaces / (00)), palettisation ou destination. */
/** Historique des SSCC, paginé : recherche par SSCC (chiffres, avec ou sans « (00) »), palettisation, destination ou palette. */
export async function searchPalletLabels(orgId, query = '', { page = 0, pageSize = PAGE_SIZE } = {}) {
  const sb = await getSupabase();
  let q = sb.from('pallet_labels').select('*', { count: 'exact' }).eq('org_id', orgId).order('created_at', { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize - 1);
  const raw = String(query).trim();
  const digits = raw.replace(/\(00\)|\s/g, '');
  if (/^\d{4,18}$/.test(digits)) q = q.like('sscc', `*${digits}*`);
  else if (searchTerm(raw)) { const v = searchTerm(raw); q = q.or(`palletization_code.ilike."*${v}*",destination.ilike."*${v}*",pallet_ref.ilike."*${v}*"`); }
  const { data, error, count } = await q;
  if (missingLabels(error)) throw LABELS_SQL();
  fail(error);
  return { rows: data ?? [], total: count ?? 0 };
}

/**
 * Expédition d'un chargement (liste de colisage, DESADV) : palettisations reliées au chargement et aux
 * chargements regroupés dedans, avec leurs palettes calculées, et les SSCC actifs de ces palettes.
 */
export async function shipmentDispatchData(shipment) {
  const sb = await getSupabase();
  const { data: merged, error: e0 } = await sb.from('shipments').select('id').eq('org_id', shipment.org_id).eq('merged_into', shipment.code);
  if (e0 && !/merged_into/.test(e0.message)) fail(e0);
  const ids = [shipment.id, ...(merged ?? []).map((m) => m.id)];
  const { data: pzs, error } = await sb.from('palletizations').select('id, code, label, external_id, input, result').in('shipment_id', ids).order('created_at');
  fail(error);
  const palletizations = (pzs ?? []).map((p) => ({
    id: p.id, code: p.code, label: p.label, external_id: p.external_id, rows: p.input?.rows ?? [], pallets: p.result?.plan?.base?.pallets ?? [],
    specs: (p.result?.plan?.base?.specs ?? []).map((x) => ({ id: x.id, label: x.label })),
  }));
  let labels = [];
  if (palletizations.length) {
    const { data, error: e1 } = await sb.from('pallet_labels').select('palletization_id, pallet_ref, sscc, status, gross_weight')
      .in('palletization_id', palletizations.map((p) => p.id)).eq('status', 'active');
    if (!missingLabels(e1)) fail(e1);
    labels = data ?? [];
  }
  return { palletizations, labels };
}

// ---------------------------------------------------------------- Regroupement de chargements
/** Statuts regroupables : pas encore au quai ni annulés. */
export const CONSOLIDABLE = ['new', 'in_progress', 'validated'];

/** Chargements datés à venir (depuis hier), avec leurs lignes, pour l'analyse des regroupements. */
export async function datedShipments(orgId) {
  const sb = await getSupabase();
  const since = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const { data, error } = await sb.from('shipments').select(`id, code, label, external_id, status, departure_at, tour, carrier, updated_at, input, ${SUMMARY}`)
    .eq('org_id', orgId).in('status', CONSOLIDABLE).gte('departure_at', since).order('departure_at').limit(300);
  fail(error);
  return data;
}

/**
 * Regroupe des chargements en une seule opération de la base (tout ou rien) : crée le chargement commun
 * (lignes fusionnées, flotte déjà calculée), y rattache leurs palettisations, annule les originaux (« → regroupé
 * dans PL-… »). La base revérifie que chaque original est encore regroupable et inchangé depuis l'analyse
 * (updated_at) ; sinon rien n'est fait. Renvoie le n° du nouveau chargement.
 */
export async function consolidateShipments(orgId, list, { rows, plan, summary, fleetVehicles, label, tour, carrier }) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('consolidate_shipments', {
    p_org: orgId,
    p_sources: list.map((s) => ({ id: s.id, updated_at: s.updated_at })),
    p_label: label || tr('Regroupement {codes}', { codes: list.map((s) => s.code).join(' + ') }),
    p_departure: list[0].departure_at,
    p_input: { rows, vehicleMode: 'fleet', deliveryMode: 'STRICT', excludedStops: [], containerId: 'semi',
      custom: { label: tr('Mon contenant'), length: 600, width: 240, height: 240, maxWeight: '' }, fleetVehicles },
    p_result: { summary, plan: { fleet: plan, guides: null } },
  });
  if (error && /consolidate_shipments|schema cache|does not exist/i.test(error.message)) {
    throw new Error(tr('Regroupement indisponible : exécutez le script SQL {n} dans Supabase.', { n: '20261125000010' }));
  }
  fail(error);
  // Tournée commune aux chargements regroupés : reportée sur le nouveau chargement.
  // Tournée et transporteur communs aux chargements regroupés : reportés sur le nouveau chargement.
  if (tour || carrier) await sb.from('shipments').update({ ...(tour ? { tour } : {}), ...(carrier ? { carrier } : {}) }).eq('org_id', orgId).eq('code', data);
  return data;
}

// ---------------------------------------------------------------- Calendrier des chargements
const CAL_FIELDS = `id, code, label, external_id, status, departure_at, tour, ${SUMMARY}, rows:input->rows`;

/** Chargements datés entre deux jours (AAAA-MM-JJ, inclus) + chargements à faire sans date (hors annulés). */
export async function calendarShipments(orgId, from, to) {
  const sb = await getSupabase();
  const [dated, undated] = await Promise.all([
    sb.from('shipments').select(CAL_FIELDS).eq('org_id', orgId).neq('status', 'cancelled')
      .gte('departure_at', `${from}T00:00:00Z`).lte('departure_at', `${to}T23:59:59Z`).order('departure_at').limit(500),
    sb.from('shipments').select(CAL_FIELDS).eq('org_id', orgId).in('status', ['new', 'in_progress', 'validated'])
      .is('departure_at', null).order('updated_at', { ascending: false }).limit(100),
  ]);
  fail(dated.error); fail(undated.error);
  return { dated: dated.data, undated: undated.data };
}

/** Change la date de départ (glisser-déposer du calendrier). day = AAAA-MM-JJ ou null. */
export async function setDeparture(id, day) {
  const sb = await getSupabase();
  const { error } = await sb.from('shipments').update({ departure_at: day ? `${day}T00:00:00.000Z` : null }).eq('id', id);
  fail(error);
}

// ---------------------------------------------------------------- Supprimer / dupliquer
const missingFn = (error, fn) => error && new RegExp(`${fn}|schema cache|does not exist`, 'i').test(error.message);

/**
 * Supprime définitivement un chargement et ses dépendances : palettisations, chargements regroupés dans
 * celui-ci, versions, confirmations ; photos de preuve effacées du stockage d'abord. Le WMS reçoit « annulé ».
 */
export async function deleteShipment(id) {
  const sb = await getSupabase();
  const { data: loads } = await sb.from('shipment_loadings').select('photos').eq('shipment_id', id);
  const photos = (loads ?? []).flatMap((l) => l.photos ?? []);
  if (photos.length) await sb.storage.from('preuves').remove(photos).catch(() => {}); // photos : au mieux
  const { data, error } = await sb.rpc('delete_shipment', { p_id: id });
  if (missingFn(error, 'delete_shipment')) throw new Error(tr('Suppression indisponible : exécutez le script SQL {n} dans Supabase.', { n: '20261125000012' }));
  fail(error);
  return { ...data, photos: photos.length };
}

/** Supprime une palettisation ; ses palettes sont retirées de son chargement s'il est encore modifiable. */
export async function deletePalletization(id) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('delete_palletization', { p_id: id });
  if (missingFn(error, 'delete_palletization')) throw new Error(tr('Suppression indisponible : exécutez le script SQL {n} dans Supabase.', { n: '20261125000012' }));
  fail(error);
  return data;
}

/** Copie d'un document (saisie et plan) : nouveau n°, statut Nouveau, sans référence WMS ni date de départ. */
async function duplicate(table, doc) {
  const sb = await getSupabase();
  const { data, error } = await sb.from(table).insert({
    org_id: doc.org_id, source: 'web', status: 'new',
    label: tr('Copie de {label}', { label: doc.label || doc.code }).slice(0, 200),
    // Les lignes ne sont plus « reçues » d'une palettisation : la copie est indépendante.
    input: { ...(doc.input ?? {}), rows: (doc.input?.rows ?? []).map(({ origin, fromShipment, ...r }) => r) },
    result: doc.result ?? null,
    ...(doc.tour ? { tour: doc.tour } : {}),
    ...(doc.carrier ? { carrier: doc.carrier } : {}),
  }).select('code').single();
  fail(error);
  return data.code;
}
export const duplicateShipment = (doc) => duplicate('shipments', doc);
export const duplicatePalletization = (doc) => duplicate('palletizations', doc);

/** Nombre de chargements d'origine regroupés dans celui-ci (pour annoncer ce que la suppression emporte). */
export async function mergedCount(orgId, code) {
  const sb = await getSupabase();
  const { count } = await sb.from('shipments').select('id', { count: 'exact', head: true }).eq('org_id', orgId).eq('merged_into', code);
  return count ?? 0;
}

// ---------------------------------------------------------------- Tableau de bord
/**
 * Données des indicateurs depuis le 1er jour du mois `fromMonth` (AAAA-MM) : chargements (résumé du plan, coûts,
 * regroupements), palettisations (palettes préparées) et étiquettes SSCC. Tables absentes : listes vides.
 */
export async function dashboardData(orgId, fromMonth) {
  const sb = await getSupabase();
  const from = `${fromMonth}-01T00:00:00Z`;
  const base = `id, code, status, departure_at, created_at, carrier_cost, invoiced_amount, ${SUMMARY}`;
  const ships = (fields) => sb.from('shipments').select(fields).eq('org_id', orgId)
    .or(`departure_at.gte.${from},and(departure_at.is.null,created_at.gte.${from})`).limit(3000);
  let r = await ships(`${base}, merged_into`);
  if (r.error && /merged_into|invoiced_amount/.test(r.error.message)) r = await ships(`id, code, status, departure_at, created_at, carrier_cost, ${SUMMARY}`);
  fail(r.error);
  const [pz, labels] = await Promise.all([
    sb.from('palletizations').select(`created_at, ${SUMMARY}`).eq('org_id', orgId).gte('created_at', from).limit(3000),
    sb.from('pallet_labels').select('created_at, status').eq('org_id', orgId).gte('created_at', from).limit(10000),
  ]);
  fail(pz.error);
  return { shipments: r.data ?? [], palletizations: pz.data ?? [], labels: missingLabels(labels.error) ? [] : (fail(labels.error), labels.data ?? []) };
}

// ---------------------------------------------------------------- Contrôle transport
const CONTROL_FIELDS = `id, code, label, external_id, status, departure_at, created_at, tour, carrier, carrier_cost, carrier_quote,
  invoiced_amount, invoiced_qty, invoice_ref, invoiced_on, ${SUMMARY}`;

/** Chargements d'un mois (date de départ, sinon de création) ayant un transporteur ; annulés et regroupés exclus. */
export async function controlShipments(orgId, month) {
  const sb = await getSupabase();
  const [y, m] = month.split('-').map(Number);
  const from = new Date(Date.UTC(y, m - 1, 1)).toISOString();
  const to = new Date(Date.UTC(y, m, 1)).toISOString();
  const { data, error } = await sb.from('shipments').select(CONTROL_FIELDS)
    .eq('org_id', orgId).not('carrier', 'is', null).neq('status', 'cancelled').is('merged_into', null)
    .or(`and(departure_at.gte.${from},departure_at.lt.${to}),and(departure_at.is.null,created_at.gte.${from},created_at.lt.${to})`)
    .order('departure_at', { ascending: true, nullsFirst: false }).limit(1000);
  fail(error);
  return data;
}

/** Facture transporteur d'un chargement (montant, quantité, n°) : colonnes hors verrou du quai. */
export async function saveInvoice(id, { invoiced_amount, invoiced_qty, invoice_ref }) {
  const sb = await getSupabase();
  const patch = {};
  if (invoiced_amount !== undefined) patch.invoiced_amount = invoiced_amount;
  if (invoiced_qty !== undefined) patch.invoiced_qty = invoiced_qty;
  if (invoice_ref !== undefined) patch.invoice_ref = invoice_ref || null;
  patch.invoiced_on = patch.invoiced_amount == null && invoiced_amount !== undefined ? null : new Date().toISOString().slice(0, 10);
  const { data, error } = await sb.from('shipments').update(patch).eq('id', id).select(CONTROL_FIELDS).single();
  fail(error);
  return data;
}

// ---------------------------------------------------------------- Compte : export et suppression (RGPD)
const SQL_ACCOUNT = '20261201000019';

/** Ce que la suppression du compte va faire, entreprise par entreprise (delete / transfer / leave). */
export async function accountDeletionPreview() {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('account_deletion_preview');
  if (missingFn(error, 'account_deletion_preview')) throw new Error(tr('Suppression indisponible : exécutez le script SQL {n} dans Supabase.', { n: SQL_ACCOUNT }));
  fail(error);
  return data;
}

/** Export de portabilité (RGPD art. 20) : compte et données des entreprises dont on est membre, en JSON. */
export async function exportMyData(user) {
  const sb = await getSupabase();
  const { data: orgs, error } = await sb.from('organization_members').select('role, created_at, organizations(*)').eq('user_id', user.id);
  fail(error);
  const all = async (table, orgId) => {
    const { data, error: e } = await sb.from(table).select('*').eq('org_id', orgId).limit(10000);
    return e ? { error: e.message } : data;
  };
  const organizations = [];
  for (const m of orgs ?? []) {
    const o = m.organizations; if (!o) continue;
    organizations.push({
      ...o, my_role: m.role, joined_at: m.created_at,
      shipments: await all('shipments', o.id),
      palletizations: await all('palletizations', o.id),
      reference_items: await all('reference_items', o.id),
      loadings: await all('shipment_loadings', o.id),
      sscc_counters: await all('sscc_counters', o.id),
      pallet_labels: await all('pallet_labels', o.id),
    });
  }
  const { data: survey } = await sb.from('feedback_surveys').select('*').eq('user_id', user.id).maybeSingle();
  return {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email, created_at: user.created_at, last_sign_in_at: user.last_sign_in_at, providers: user.app_metadata?.providers ?? [], profile: user.user_metadata ?? {} },
    organizations,
    feedback_survey: survey ?? null,
  };
}

/**
 * Supprime définitivement le compte. Photos de preuve des entreprises effacées retirées du stockage d'abord
 * (au mieux), puis tout le reste côté base ; enfin, déconnexion locale (la session n'existe plus).
 */
export async function deleteMyAccount({ confirm, successors = {}, deleteOrgIds = [] }) {
  const sb = await getSupabase();
  if (deleteOrgIds.length) {
    const { data: loads } = await sb.from('shipment_loadings').select('photos').in('org_id', deleteOrgIds);
    const photos = (loads ?? []).flatMap((l) => l.photos ?? []);
    for (let i = 0; i < photos.length; i += 100) await sb.storage.from('preuves').remove(photos.slice(i, i + 100)).catch(() => {});
  }
  const { data, error } = await sb.rpc('delete_my_account', { p_confirm: confirm, p_successors: successors });
  if (missingFn(error, 'delete_my_account')) throw new Error(tr('Suppression indisponible : exécutez le script SQL {n} dans Supabase.', { n: SQL_ACCOUNT }));
  fail(error);
  await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  return data;
}

// ---------------------------------------------------------------- Factures transporteurs (fiche + lignes)
const SQL_INVOICES = '20261202000020';
const missingInvoices = (error) => error && (error.code === '42P01' || /carrier_invoice/.test(error.message ?? '') && /(does not exist|schema cache|n'existe pas)/i.test(error.message ?? ''));
const invoicesFail = (error) => {
  if (missingInvoices(error)) throw new Error(tr('Factures indisponibles : exécutez le script SQL {n} dans Supabase.', { n: SQL_INVOICES }));
  if (error?.code === '23505') throw new Error(tr('Ce n° de facture existe déjà pour ce transporteur.'));
  fail(error);
};

export async function listCarrierInvoices(orgId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('carrier_invoices')
    .select('id, carrier, number, invoice_date, period_from, period_to, total_ht, status, updated_at, carrier_invoice_lines(amount, kind, shipment_id)')
    .eq('org_id', orgId).order('invoice_date', { ascending: false }).limit(500);
  invoicesFail(error);
  return data;
}

export async function getCarrierInvoice(id) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('carrier_invoices').select('*, carrier_invoice_lines(*)').eq('id', id).single();
  invoicesFail(error);
  data.lines = (data.carrier_invoice_lines ?? []).sort((a, b) => a.sort - b.sort);
  delete data.carrier_invoice_lines;
  return data;
}

/** Enregistre la fiche puis remplace ses lignes. Renvoie l'id. */
export async function saveCarrierInvoice(orgId, inv, lines) {
  const sb = await getSupabase();
  const head = {
    carrier: inv.carrier, number: inv.number.trim(), invoice_date: inv.invoice_date, period_from: inv.period_from || null,
    period_to: inv.period_to || null, total_ht: inv.total_ht ?? null, status: inv.status ?? 'to_check', note: inv.note || null,
  };
  let id = inv.id;
  if (id) { const { error } = await sb.from('carrier_invoices').update(head).eq('id', id); invoicesFail(error); }
  else {
    const { data, error } = await sb.from('carrier_invoices').insert({ ...head, org_id: orgId }).select('id').single();
    invoicesFail(error); id = data.id;
  }
  const { error: de } = await sb.from('carrier_invoice_lines').delete().eq('invoice_id', id);
  invoicesFail(de);
  const rows = lines.filter((l) => l.amount != null).map((l, i) => ({
    invoice_id: id, org_id: orgId, shipment_id: l.shipment_id || null, shipment_code: l.shipment_code || null,
    kind: l.kind, label: l.label || null, qty: l.qty ?? null, amount: l.amount, sort: i,
  }));
  if (rows.length) { const { error } = await sb.from('carrier_invoice_lines').insert(rows); invoicesFail(error); }
  return id;
}

export async function setCarrierInvoiceStatus(id, status) {
  const sb = await getSupabase();
  const { error } = await sb.from('carrier_invoices').update({ status }).eq('id', id);
  invoicesFail(error);
}

export async function deleteCarrierInvoice(id) {
  const sb = await getSupabase();
  const { error } = await sb.from('carrier_invoices').delete().eq('id', id);
  invoicesFail(error);
}

/**
 * Chargements d'une période (date de départ, sinon de création), hors annulés / regroupés.
 * carrier : un transporteur, ou null pour tous (y compris ceux sans transporteur).
 */
export async function carrierShipments(orgId, carrier, from, to) {
  const sb = await getSupabase();
  const f = new Date(`${from}T00:00:00Z`).toISOString();
  const t = new Date(new Date(`${to}T00:00:00Z`).getTime() + 86400000).toISOString();
  let q = sb.from('shipments').select(CONTROL_FIELDS).eq('org_id', orgId);
  if (carrier) q = q.eq('carrier', carrier);
  const { data, error } = await q.neq('status', 'cancelled').is('merged_into', null)
    .or(`and(departure_at.gte.${f},departure_at.lt.${t}),and(departure_at.is.null,created_at.gte.${f},created_at.lt.${t})`)
    .order('departure_at', { ascending: true, nullsFirst: false }).limit(1000);
  fail(error);
  return data;
}

/** Chargements par code ou réf. WMS / ERP (rapprochement du collage). */
export async function shipmentsByRefs(orgId, refs) {
  const sb = await getSupabase();
  const up = [...new Set(refs.map((r) => r.trim()).filter(Boolean))];
  if (!up.length) return [];
  const list = up.map((r) => `"${r.replace(/"/g, '')}"`).join(',');
  const { data, error } = await sb.from('shipments').select(CONTROL_FIELDS).eq('org_id', orgId)
    .or(`code.in.(${list}),external_id.in.(${list})`).limit(1000);
  fail(error);
  return data;
}

/** Autres factures où ces chargements sont déjà facturés (transport) : { shipment_id: [n°…] }. */
export async function invoicedElsewhere(orgId, shipmentIds, exceptInvoiceId) {
  if (!shipmentIds.length) return {};
  const sb = await getSupabase();
  let q = sb.from('carrier_invoice_lines').select('shipment_id, invoice_id, carrier_invoices(number)')
    .eq('org_id', orgId).eq('kind', 'transport').in('shipment_id', shipmentIds);
  if (exceptInvoiceId) q = q.neq('invoice_id', exceptInvoiceId);
  const { data, error } = await q;
  if (missingInvoices(error)) return {};
  fail(error);
  const out = {};
  for (const l of data ?? []) (out[l.shipment_id] ??= []).push(l.carrier_invoices?.number ?? '?');
  for (const k of Object.keys(out)) out[k] = [...new Set(out[k])];
  return out;
}

export async function shipmentsByIdList(orgId, ids) {
  if (!ids.length) return [];
  const sb = await getSupabase();
  const { data, error } = await sb.from('shipments').select(CONTROL_FIELDS).eq('org_id', orgId).in('id', ids);
  fail(error);
  return data;
}
