// Drapeaux du sélecteur de langue (français → France, anglais → États-Unis), en SVG inline, discrets :
// petits, légèrement désaturés, bord fin. Même dessin pour React (Flag.jsx) et le HTML statique (navHtml).

const FR = '<rect width="1" height="2" fill="#002654"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ED2939"/>';
const US = (() => {
  const h = 20 / 13;
  const stripes = Array.from({ length: 7 }, (_, i) => `<rect y="${(i * 2 * h).toFixed(3)}" width="30" height="${h.toFixed(3)}" fill="#B22234"/>`).join('');
  const stars = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < (r % 2 ? 4 : 5); c++) stars.push(`<circle cx="${(1.4 + c * 2.3 + (r % 2 ? 1.15 : 0)).toFixed(2)}" cy="${(1.2 + r * 2).toFixed(2)}" r=".42" fill="#fff"/>`);
  return `<rect width="30" height="20" fill="#fff"/>${stripes}<rect width="12" height="${(7 * h).toFixed(3)}" fill="#3C3B6E"/>${stars.join('')}`;
})();

export const FLAG_INNER = { fr: { viewBox: '0 0 3 2', svg: FR }, en: { viewBox: '0 0 30 20', svg: US } };
export const FLAG_LABEL = { fr: 'Français', en: 'English' };
/** Style commun : 18 × 12 px, coins arrondis, désaturé (plus net au survol du lien parent). */
export const FLAG_STYLE = 'display:inline-block;width:18px;height:12px;border-radius:2px;box-shadow:0 0 0 1px rgba(15,23,42,.15);filter:saturate(.7);opacity:.85;vertical-align:middle';

/** Drapeau en HTML (pages pré-rendues). */
export function flagHtml(lang) {
  const f = FLAG_INNER[lang];
  return `<svg viewBox="${f.viewBox}" preserveAspectRatio="none" aria-hidden="true" focusable="false" style="${FLAG_STYLE}">${f.svg}</svg>`;
}
