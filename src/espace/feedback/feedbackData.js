// Accès Supabase du questionnaire et de la page « Retours utilisateurs ».
import { getSupabase } from '../../shared/account/supabase';

const fail = (error) => { if (error) throw new Error(error.message); };

/** Ligne du questionnaire de l'utilisateur connecté (ou null). */
export async function mySurvey(userId) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('feedback_surveys').select('*').eq('user_id', userId).maybeSingle();
  fail(error);
  return data;
}

/** Enregistre une réponse, un « plus tard » ou un refus (upsert sur l'utilisateur). */
export async function saveSurvey(userId, patch) {
  const sb = await getSupabase();
  const { data, error } = await sb.from('feedback_surveys').upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' }).select().single();
  fail(error);
  return data;
}

/** Administrateur du site ? (false si la fonction n'existe pas encore). */
export async function isAppAdmin() {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('is_app_admin');
  return !error && data === true;
}

/** Tous les comptes : activité et réponses (administrateurs du site). */
export async function adminUsersOverview() {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('admin_users_overview');
  fail(error);
  return data ?? [];
}

/** Erreurs de l'application des 30 derniers jours (administrateurs du site). */
export async function adminClientErrors() {
  const sb = await getSupabase();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data, error } = await sb.from('client_errors').select('created_at, user_id, url, message, stack, release')
    .gte('created_at', since).order('created_at', { ascending: false }).limit(1000);
  fail(error);
  return data ?? [];
}

/** Usage anonyme des outils (compteurs par jour et par événement, 30 derniers jours). */
export async function adminToolUsage() {
  const sb = await getSupabase();
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const { data, error } = await sb.from('tool_event_counts').select('day, event, n').gte('day', since).order('day').limit(5000);
  fail(error);
  return data ?? [];
}
