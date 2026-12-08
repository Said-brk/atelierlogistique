// Génère src/seo/carton-data.json : nombre de cartons identiques par palette et par conteneur
// (pages « combien de cartons sur une palette / dans un conteneur »).
// Cartons debout (flèche « haut » respectée), pivot de 90° au sol autorisé : plan de couche guillotine
// de la palettisation × nombre de couches limité par la hauteur. Conteneurs : jeu de manutention
// (30 mm en longueur, 20 mm en largeur, 50 mm en hauteur), cartons chargés en vrac au sol.
// Lancer : npx vite-node scripts/seo-cartons.ts
import { writeFileSync } from 'node:fs';
import { CONTAINER_PRESETS } from '../src/outils/optimiseur-chargement/constants/containers';
import { bestLayerPattern, centerPattern } from '../src/outils/palettisation/engine/layerPattern';

const IN = 25.4;
const c = (id: string) => CONTAINER_PRESETS.find((x) => x.id === id)!;
const container = (id: string, slugFr: string, slugEn: string) => ({
  id, kind: 'container', slugFr, slugEn,
  length: c(id).length - 30, width: c(id).width - 20, deck: 0, maxTotal: c(id).height - 50, maxLoad: c(id).maxWeight,
  inner: { length: c(id).length, width: c(id).width, height: c(id).height },
});

const SUPPORTS = {
  fr: [
    { id: 'eur', kind: 'pallet', slugFr: 'palette-europe', length: 1200, width: 800, deck: 144, maxTotal: 1800, maxLoad: 1000 },
    { id: 'eur3', kind: 'pallet', slugFr: 'palette-120x100', length: 1200, width: 1000, deck: 144, maxTotal: 1800, maxLoad: 1000 },
    container('20ft', 'conteneur-20-pieds', '20ft-container'),
    container('40ft', 'conteneur-40-pieds', '40ft-container'),
    container('40hc', 'conteneur-40-pieds-high-cube', '40ft-high-cube-container'),
  ],
  en: [
    // Palette GMA : 48 × 40 in, plancher 5,5 in, hauteur totale 72 in, 2 500 lb.
    { id: 'gma', kind: 'pallet', slugEn: '48x40-pallet', length: 48 * IN, width: 40 * IN, deck: 5.5 * IN, maxTotal: 72 * IN, maxLoad: 1134 },
    container('20ft', 'conteneur-20-pieds', '20ft-container'),
    container('40ft', 'conteneur-40-pieds', '40ft-container'),
    container('40hc', 'conteneur-40-pieds-high-cube', '40ft-high-cube-container'),
  ],
};
// Formats courants : cm (pages françaises), pouces (pages anglaises).
const CARTONS = {
  fr: [[30, 20, 20], [40, 30, 20], [40, 30, 30], [60, 40, 30], [60, 40, 40], [80, 60, 40]],
  en: [[12, 12, 12], [16, 12, 12], [18, 18, 16], [20, 20, 20], [24, 16, 16], [24, 18, 18]],
};

const out: unknown[] = [];
for (const lang of ['fr', 'en'] as const) {
  for (const dims of CARTONS[lang]) {
    const [l, w, h] = dims.map((v) => (lang === 'en' ? v * IN : v * 10));
    for (const s of SUPPORTS[lang]) {
      const pat = centerPattern(bestLayerPattern(s.length, s.width, l, w, true), s.length, s.width);
      const availH = s.maxTotal - s.deck;
      const layers = Math.floor(availH / h + 1e-9);
      const total = pat.count * layers;
      const loadHeight = layers * h;
      out.push({
        lang, carton: dims, support: { ...s, length: Math.round(s.length), width: Math.round(s.width) },
        perLayer: pat.count, layers, total,
        totalHeight: Math.round(s.deck + loadHeight),
        areaFill: (pat.count * l * w) / (s.length * s.width),
        maxWeightPerCarton: total ? Math.floor((s.maxLoad / total) * 10) / 10 : null,
        boxes: pat.boxes.map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.d)]),
      });
      console.log(lang, dims.join('×').padEnd(10), s.id.padEnd(5), `${pat.count} × ${layers} = ${total}`);
    }
  }
}
writeFileSync(new URL('../src/seo/carton-data.json', import.meta.url), JSON.stringify(out));
