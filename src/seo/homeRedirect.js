// Test (déc. 2026) : l'accueil mène à la page chargement + palettisation, le temps de mesurer son effet.
// Redirection temporaire (307) côté serveur dans vercel.json, reprise ici pour la navigation dans l'application,
// le plan du site et la mesure. Un test vérifie que les deux disent la même chose.
//
// Pour remettre l'accueil « boîte à outils » : vider HOME_REDIRECTS et retirer les deux règles de vercel.json.

/** Accueil → page affichée à la place, par langue. */
export const HOME_REDIRECTS = {
  '/': '/chargement-palettisation',
  '/en': '/en/load-planning-palletizing',
};

/** Repère ajouté par la redirection du serveur (?src=home), retiré de l'adresse dès l'arrivée. */
export const HOME_MARK = { key: 'src', value: 'home' };

/** Page à afficher à la place de cet accueil, ou null. Les anciens liens /?tool=… gardent leur comportement. */
export function homeTarget(path, search = '') {
  return new URLSearchParams(search).has('tool') ? null : HOME_REDIRECTS[path] ?? null;
}

/**
 * Arrivée par l'accueil ? search : paramètres de l'adresse ; referrer : page précédente ; origin : ce site.
 * marked : le repère est là (à retirer). entry : vraie arrivée sur le site (un clic sur le logo n'en est pas une).
 */
export function homeArrival(search, referrer, origin) {
  const marked = new URLSearchParams(search).get(HOME_MARK.key) === HOME_MARK.value;
  return { marked, entry: marked && !(referrer && (referrer === origin || referrer.startsWith(`${origin}/`))) };
}

/** Adresse sans le repère, autres paramètres gardés. */
export function withoutHomeMark(pathname, search, hash = '') {
  const p = new URLSearchParams(search);
  p.delete(HOME_MARK.key);
  const q = p.toString();
  return `${pathname}${q ? `?${q}` : ''}${hash}`;
}
