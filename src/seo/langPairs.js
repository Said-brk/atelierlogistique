// Pages françaises ↔ anglaises : une seule table pour le bouton FR / EN (React et pré-rendu),
// les balises hreflang et le plan du site. Même structure dans les deux langues :
//   accueil boîte à outils, page chargement + palettisation, tous les outils, outils traduits, à propos.

import { COMPETITORS, COMPARE_HUB, comparePath } from './comparatifs.js';

export const PAGE_PAIRS = [
  ['/', '/en'],
  ['/chargement-palettisation', '/en/load-planning-palletizing'],
  ['/outils', '/en/tools'],
  ['/outils/optimiseur-chargement', '/en/truck-load-planner'],
  ['/outils/pallet', '/en/palletizing-calculator'],
  ['/outils/metre-plancher', '/en/loading-meter-calculator'],
  ['/outils/classe-fret', '/en/freight-class-calculator'],
  ['/outils/etiquette-palette-sscc', '/en/sscc-pallet-label-generator'],
  ['/outils/plan-chargement-conteneur', '/en/container-load-calculator'],
  ['/capacite', '/en/capacity'],
  ['/a-propos', '/en/about'],
  ['/confidentialite', '/en/privacy'],
  ['/mentions-legales', '/en/legal-notice'],
  [COMPARE_HUB.fr.path, COMPARE_HUB.en.path],
  ...COMPETITORS.map((c) => [comparePath(c, 'fr'), comparePath(c, 'en')]),
];

const strip = (p) => (p.length > 1 ? p.replace(/\/+$/, '') : p);
export const isEnPath = (p) => /^\/en(\/|$)/.test(p ?? '');

/** Même page dans l'autre langue ; sans traduction : accueil de l'autre langue. */
export function otherLangHref(path) {
  const p = strip(String(path ?? '/').split(/[?#]/)[0]);
  for (const [fr, en] of PAGE_PAIRS) {
    if (p === fr) return en;
    if (p === en) return fr;
  }
  if (/^\/(?:en\/)?capac(?:ite|ity)\//.test(p)) return isEnPath(p) ? '/capacite' : '/en/capacity'; // pages détaillées : slugs différents
  if (p === '/connexion') return '/connexion?lang=en';
  return isEnPath(p) ? '/' : '/en';
}
