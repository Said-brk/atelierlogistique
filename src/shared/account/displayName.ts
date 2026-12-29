// Prénom et nom de l'utilisateur connecté.
//   1. ceux saisis dans Paramètres › Mon compte (user_metadata.first_name / last_name) ;
//   2. sinon le nom transmis par Google ou Microsoft ;
//   3. sinon le début de l'adresse e-mail (« said.barko@… » → « Said »).
// Clés à nous, distinctes de full_name : Google et Microsoft réécrivent la leur à chaque connexion.

export interface AccountUser { email?: string | null; user_metadata?: Record<string, unknown> | null }

export const NAME_MAX = 60;
/** Espaces en trop retirés, longueur limitée. */
export const cleanName = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim() : '');
export const joinName = (firstName: unknown, lastName: unknown): string => [cleanName(firstName), cleanName(lastName)].filter(Boolean).join(' ');

const providerName = (m: Record<string, unknown>) => cleanName(m.full_name) || cleanName(m.name);

/** Champs du formulaire : ce qui est enregistré, sinon une proposition tirée du nom Google / Microsoft. */
export function nameFields(user: AccountUser | null | undefined): { firstName: string; lastName: string } {
  const m = user?.user_metadata ?? {};
  if ('first_name' in m || 'last_name' in m) return { firstName: cleanName(m.first_name), lastName: cleanName(m.last_name) };
  if (cleanName(m.given_name) || cleanName(m.family_name)) return { firstName: cleanName(m.given_name), lastName: cleanName(m.family_name) };
  const [first = '', ...rest] = providerName(m).split(' ');
  return { firstName: first, lastName: rest.join(' ') };
}

/** Nom affiché (« Bonjour Saïd Barko »). */
export function displayName(user: AccountUser | null | undefined): string {
  const m = user?.user_metadata ?? {};
  const own = joinName(m.first_name, m.last_name) || providerName(m);
  if (own) return own;
  const start = user?.email?.split('@')[0]?.split('.')[0] ?? '';
  return start.charAt(0).toUpperCase() + start.slice(1);
}
