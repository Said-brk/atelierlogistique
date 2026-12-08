// Pages statiques « Combien de cartons sur une palette / dans un conteneur ? » (FR en cm, EN en pouces).
// Données : src/seo/carton-data.json (npx vite-node scripts/seo-cartons.ts). Mise en page commune : capacity-pages.mjs.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pageShell, cssHref, writePage, CAPACITY_HUB, CAPACITY_HUB_EN } from './capacity-pages.mjs';
import { SITE, SITE_NAME } from '../src/seo/pages.js';

export const CARTON_HUB = { path: '/capacite/cartons', title: 'Combien de cartons par palette et par conteneur' };
export const CARTON_HUB_EN = { path: '/en/capacity/boxes', title: 'How many boxes fit on a pallet or in a container' };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LOCALE = { fr: 'fr-FR', en: 'en-US' };
const nf = (lang, n, d = 0) => Number(n).toLocaleString(LOCALE[lang], { maximumFractionDigits: d, minimumFractionDigits: d });
const dimsTxt = (lang, c) => `${c.join(' × ')}${lang === 'en' ? ' in' : ' cm'}`;
const key = (c) => c.join('x');

const SUP = {
  fr: {
    eur: { name: 'palette Europe (120 × 80)', short: 'Palette Europe', prep: 'sur une' },
    eur3: { name: 'palette 120 × 100', short: 'Palette 120 × 100', prep: 'sur une' },
    '20ft': { name: 'conteneur 20 pieds', short: 'Conteneur 20’', prep: 'dans un' },
    '40ft': { name: 'conteneur 40 pieds', short: 'Conteneur 40’', prep: 'dans un' },
    '40hc': { name: 'conteneur 40 pieds High Cube', short: 'Conteneur 40’ HC', prep: 'dans un' },
  },
  en: {
    gma: { name: '48 × 40 pallet', short: '48 × 40 pallet', prep: 'on a' },
    '20ft': { name: '20ft container', short: '20ft container', prep: 'in a' },
    '40ft': { name: '40ft container', short: '40ft container', prep: 'in a' },
    '40hc': { name: '40ft High Cube container', short: '40ft HC', prep: 'in a' },
  },
};

const pathOf = (d) => (d.lang === 'en'
  ? `${CARTON_HUB_EN.path}/${key(d.carton)}-${d.support.kind === 'pallet' ? `on-${d.support.slugEn}` : `in-${d.support.slugEn}`}`
  : `${CARTON_HUB.path}/${key(d.carton)}-${d.support.slugFr}`);

// Longueurs : cm (FR) ou pouces (EN) ; poids : kg (FR) ou lb (EN).
const len = (lang, mm) => (lang === 'en' ? `${nf('en', mm / 25.4, 0)} in` : `${nf('fr', mm / 10, 0)} cm`);
const lenM = (lang, mm) => (lang === 'en' ? `${Math.floor(Math.round(mm / 25.4) / 12)} ft ${Math.round(mm / 25.4) % 12} in` : `${nf('fr', mm / 1000, 2)} m`);
const wt = (lang, kg, d = 0) => (lang === 'en' ? `${nf('en', kg * 2.20462262, d)} lb` : `${nf('fr', kg, d)} kg`);

const T = {
  fr: {
    home: 'Accueil', crumb: 'Capacités de chargement', crumbCartons: 'Cartons', answer: 'Réponse',
    h1: (d, S) => `Combien de cartons ${dimsTxt('fr', d.carton)} ${S.prep} ${S.name} ?`,
    title: (d, S) => `${d.total} cartons ${dimsTxt('fr', d.carton)} ${S.prep} ${S.name} : plan de couche | ${SITE_NAME}`,
    desc: (d, S) => `${d.total} cartons ${dimsTxt('fr', d.carton)} ${S.prep} ${S.name} : ${d.perLayer} par couche sur ${d.layers} couches. Plan de couche, hauteur, poids maximum par carton et calcul 3D gratuit.`,
    big: (n) => `${nf('fr', n)} cartons`,
    layers: (d) => `${d.perLayer} cartons par couche × ${d.layers} couches`,
    height: (d, s) => (s.kind === 'pallet'
      ? `Hauteur totale ${len('fr', d.totalHeight)}, palette comprise (maximum ${nf('fr', s.maxTotal / 1000, 2)} m).`
      : `Hauteur de charge ${len('fr', d.totalHeight)} pour ${len('fr', s.inner.height)} de hauteur intérieure.`),
    weight: (d, s) => `Jusqu’à ${wt('fr', d.maxWeightPerCarton, 1)} par carton pour rester sous ${s.kind === 'pallet' ? 'la charge maximale de la palette' : 'la charge utile du conteneur'} (${wt('fr', s.maxLoad)}).`,
    planTitle: 'Plan d’une couche vu de dessus',
    planText: (d) => `${d.perLayer} cartons, surface occupée à ${Math.round(d.areaFill * 100)} %. Les couches s’alternent (rotation de 180°) pour croiser les joints et stabiliser la charge.`,
    howTitle: 'Comment ce nombre est calculé',
    how: (s) => `Cartons debout (flèche « haut » respectée), pivotés au sol quand ça fait gagner de la place. ${s.kind === 'pallet' ? 'Charge alignée sur les bords de la palette, sans débord.' : 'Cartons chargés en vrac au sol du conteneur, avec un jeu de manutention de 3 cm en longueur, 2 cm en largeur et 5 cm en hauteur.'} Hypothèse : cartons identiques, gerbables sur toute la hauteur.`,
    faqTitle: 'Questions fréquentes', sameCarton: 'Même carton, autres supports', sameSupport: 'Autres cartons',
    faq: (d, S, s) => [
      { q: `Combien de cartons ${dimsTxt('fr', d.carton)} par couche ${S.prep} ${S.name} ?`, a: `${d.perLayer} cartons par couche, soit ${d.total} cartons sur ${d.layers} couches.` },
      { q: 'Et si les cartons peuvent être couchés ?', a: 'Le calcul garde les cartons debout. S’ils peuvent être posés sur le côté, une autre hauteur de couche peut faire entrer des cartons en plus : vérifiez-le dans l’outil de palettisation 3D, qui teste toutes les orientations autorisées.' },
      s.kind === 'pallet'
        ? { q: 'Comment mettre plus de cartons sur la palette ?', a: 'Vérifiez la hauteur maximale acceptée par le transporteur ou le client (souvent 1,80 m à 2,20 m palette comprise), essayez une palette 120 × 100, ou des cartons dont les dimensions divisent mieux 120 et 80 cm (60 × 40, 40 × 30, 30 × 20).' }
        : { q: 'Palettes ou cartons en vrac dans le conteneur ?', a: 'Le vrac fait entrer plus de cartons, en général 15 à 25 % de plus qu’avec des palettes, mais l’empotage et le dépotage sont plus longs. Comparez les deux dans le plan de chargement conteneur 3D.' },
      { q: 'Quel poids maximum par carton ?', a: `${wt('fr', d.maxWeightPerCarton, 1)} en moyenne pour ${d.total} cartons, avec ${s.kind === 'pallet' ? 'une charge maximale de palette' : 'une charge utile'} de ${wt('fr', s.maxLoad)}. Au-delà, il faut moins de couches.` },
    ],
    cta: (s) => (s.kind === 'pallet'
      ? { title: 'Plusieurs formats de cartons ? Des palettes mixtes ?', text: 'La palettisation 3D calcule vos palettes complètes et mixtes, toutes orientations, hauteur et poids maximum, puis les charge dans le camion. Gratuit, sans inscription.', href: '/outils/pallet', label: 'Palettisation 3D →' }
      : { title: 'Cartons de tailles différentes ? Palettes et vrac mélangés ?', text: 'Le plan de chargement conteneur calcule l’empotage en 3D : 20, 40 ou 40 pieds HC, gerbage, poids maximum, colis qui ne rentrent pas. Gratuit, sans inscription.', href: '/outils/plan-chargement-conteneur', label: 'Plan de chargement conteneur 3D →' }),
    hubH1: 'Combien de cartons sur une palette ou dans un conteneur ?',
    hubTitle: `Combien de cartons sur une palette Europe ou dans un conteneur ? Tableau | ${SITE_NAME}`,
    hubDesc: 'Nombre de cartons 30 × 20, 40 × 30, 60 × 40, 80 × 60 cm sur une palette Europe, une palette 120 × 100 et dans un conteneur 20, 40 ou 40 pieds High Cube, avec le plan de couche.',
    hubIntro: 'Cartons identiques, debout, gerbés sur toute la hauteur disponible. Cliquez sur un chiffre pour voir le plan de couche, la hauteur et le poids maximum par carton.',
    hubAnswer: 'En bref',
    hubAnswers: (f) => [
      `Palette Europe (120 × 80, 1,80 m) : <b>${f('60x40x40', 'eur')}</b> cartons 60 × 40 × 40, <b>${f('40x30x30', 'eur')}</b> cartons 40 × 30 × 30, <b>${f('30x20x20', 'eur')}</b> cartons 30 × 20 × 20.`,
      `Conteneur 20 pieds : <b>${f('60x40x40', '20ft')}</b> cartons 60 × 40 × 40 · 40 pieds : <b>${f('60x40x40', '40ft')}</b> · 40 pieds HC : <b>${f('60x40x40', '40hc')}</b>.`,
      'Le poids limite souvent avant le volume : vérifiez le poids maximum par carton sur chaque page.',
    ],
    carton: 'Carton (cm)', pallets: 'Palettes', related: [[CAPACITY_HUB.path, 'Combien de palettes dans un camion ou un conteneur →']],
  },
  en: {
    home: 'Home', crumb: 'Loading capacity', crumbCartons: 'Boxes', answer: 'Answer',
    h1: (d, S) => `How many ${dimsTxt('en', d.carton)} boxes fit ${S.prep} ${S.name}?`,
    title: (d, S) => `${nf('en', d.total)} boxes (${dimsTxt('en', d.carton)}) ${S.prep} ${S.name}: layer plan | ${SITE_NAME}`,
    desc: (d, S) => `${nf('en', d.total)} boxes of ${dimsTxt('en', d.carton)} fit ${S.prep} ${S.name}: ${d.perLayer} per layer, ${d.layers} layers high. Layer plan, height, maximum weight per box and free 3D calculator.`,
    big: (n) => `${nf('en', n)} boxes`,
    layers: (d) => `${d.perLayer} boxes per layer × ${d.layers} layers`,
    height: (d, s) => (s.kind === 'pallet'
      ? `Total height ${len('en', d.totalHeight)} including the pallet (maximum ${len('en', s.maxTotal)}).`
      : `Load height ${len('en', d.totalHeight)} for ${lenM('en', s.inner.height)} of inside height.`),
    weight: (d, s) => `Up to ${wt('en', d.maxWeightPerCarton, 1)} per box to stay within the ${s.kind === 'pallet' ? 'pallet’s load rating' : 'container payload'} (${wt('en', s.maxLoad)}).`,
    planTitle: 'Layer plan, top view',
    planText: (d) => `${d.perLayer} boxes, ${Math.round(d.areaFill * 100)} % of the surface used. Layers alternate (180° turn) to interlock the joints and stabilize the load.`,
    howTitle: 'How this number is calculated',
    how: (s) => `Boxes upright (this side up), turned on the floor when that fits more. ${s.kind === 'pallet' ? 'Load flush with the pallet edges, no overhang.' : 'Boxes floor-loaded in the container, with a handling clearance of about 1 in in length and width and 2 in in height.'} Assumes identical boxes, stackable to the full height.`,
    faqTitle: 'Frequently asked questions', sameCarton: 'Same box, other supports', sameSupport: 'Other box sizes',
    faq: (d, S, s) => [
      { q: `How many ${dimsTxt('en', d.carton)} boxes per layer ${S.prep} ${S.name}?`, a: `${d.perLayer} boxes per layer, so ${nf('en', d.total)} boxes on ${d.layers} layers.` },
      { q: 'What if the boxes can lie on their side?', a: 'This count keeps boxes upright. If they can lie on their side, another layer height may fit more boxes: check it in the 3D pallet calculator, which tries every allowed orientation.' },
      s.kind === 'pallet'
        ? { q: 'How can I fit more boxes on a pallet?', a: 'Check the maximum height your carrier or customer accepts (often 72 to 96 in including the pallet), avoid overhang, and prefer box sizes that divide 48 and 40 in evenly (24 × 20, 16 × 12, 12 × 10).' }
        : { q: 'Pallets or floor-loaded boxes in a container?', a: 'Floor loading fits more boxes, usually 15 to 25 % more than on pallets, but takes longer to load and unload. Compare both in the 3D container load calculator.' },
      { q: 'What is the maximum weight per box?', a: `${wt('en', d.maxWeightPerCarton, 1)} on average for ${nf('en', d.total)} boxes, with a ${s.kind === 'pallet' ? 'pallet load rating' : 'payload'} of ${wt('en', s.maxLoad)}. Heavier boxes mean fewer layers.` },
    ],
    cta: (s) => (s.kind === 'pallet'
      ? { title: 'Several box sizes? Mixed pallets?', text: 'The 3D pallet calculator builds full and mixed pallets, every orientation, height and weight limit, then loads them in the truck. Free, no sign-up.', href: '/en/palletizing-calculator', label: '3D pallet calculator →' }
      : { title: 'Different box sizes? Pallets and floor-loaded boxes?', text: 'The container load calculator plans your 20ft, 40ft or 40ft HC in 3D: stacking, payload, boxes that do not fit. Free, no sign-up.', href: '/en/container-load-calculator', label: '3D container load calculator →' }),
    hubH1: 'How many boxes fit on a pallet or in a container?',
    hubTitle: `How Many Boxes Fit on a Pallet or in a Container? (48 × 40, 20ft, 40ft) | ${SITE_NAME}`,
    hubDesc: 'Number of 12 × 12 × 12, 16 × 12 × 12, 18 × 18 × 16, 20 × 20 × 20 and 24 × 16 × 16 in boxes on a 48 × 40 pallet and in a 20ft, 40ft or 40ft High Cube container, with the layer plan.',
    hubIntro: 'Identical boxes, upright, stacked to the full available height. Click a number to see the layer plan, height and maximum weight per box.',
    hubAnswer: 'Quick answer',
    hubAnswers: (f) => [
      `48 × 40 pallet (72 in high): <b>${f('12x12x12', 'gma')}</b> boxes of 12 × 12 × 12, <b>${f('24x16x16', 'gma')}</b> of 24 × 16 × 16, <b>${f('18x18x16', 'gma')}</b> of 18 × 18 × 16.`,
      `12 × 12 × 12 boxes: <b>${f('12x12x12', '20ft')}</b> in a 20ft container, <b>${f('12x12x12', '40ft')}</b> in a 40ft, <b>${f('12x12x12', '40hc')}</b> in a 40ft High Cube.`,
      'Weight often limits before volume: check the maximum weight per box on each page.',
    ],
    carton: 'Box (in)', pallets: 'Pallets', related: [[CAPACITY_HUB_EN.path, 'How many pallets fit on a truck or in a container →']],
  },
};

function layerSvg(d, lang) {
  const s = d.support; const W = 640; const k = W / s.length; const H = Math.max(40, Math.round(s.width * k));
  const r = (x, y, w, h, fill, stroke) => `<rect x="${(x * k).toFixed(1)}" y="${(y * k).toFixed(1)}" width="${(w * k).toFixed(1)}" height="${(h * k).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
  const boxes = d.boxes.map(([x, y, w, dd], i) => r(x, y, w, dd, i % 2 ? '#BFDBFE' : '#93C5FD', '#1D4ED8')).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(lang === 'en' ? `Layer plan: ${d.perLayer} boxes` : `Plan de couche : ${d.perLayer} cartons`)}" style="max-height:420px">
    ${r(0, 0, s.length, s.width, s.kind === 'pallet' ? '#F5E6C8' : '#F1F5F9', '#64748B')}${boxes}</svg>`;
}

function pageFor(d, all, css) {
  const lang = d.lang; const t = T[lang]; const S = SUP[lang][d.support.id]; const s = d.support;
  const path = pathOf(d);
  const h1 = t.h1(d, S);
  const faq = t.faq(d, S, s);
  const cta = t.cta(s);
  const sameCarton = all.filter((x) => x.lang === lang && key(x.carton) === key(d.carton) && x !== d);
  const sameSupport = all.filter((x) => x.lang === lang && x.support.id === s.id && x !== d);
  const li = (x, label) => `<li><a class="underline" href="${pathOf(x)}">${esc(label)}</a> : <b>${nf(lang, x.total)}</b></li>`;
  const hub = lang === 'en' ? CARTON_HUB_EN : CARTON_HUB;
  const body = `
    <h1 class="font-bold text-3xl sm:text-4xl leading-tight" style="font-family:'Bricolage Grotesque',sans-serif">${esc(h1)}</h1>
    <div class="rounded-xl border-2 p-5" style="border-color:#2563EB;background:#EFF6FF">
      <div class="text-sm text-slate-600">${t.answer}</div>
      <div class="font-bold text-4xl" style="font-family:'Bricolage Grotesque',sans-serif;color:#2563EB">${t.big(d.total)}</div>
      <div class="text-slate-800 mt-1">${t.layers(d)}</div>
      <div class="text-slate-600 text-sm mt-1">${esc(t.height(d, s))}</div>
      ${d.maxWeightPerCarton ? `<div class="text-slate-600 text-sm mt-1">${esc(t.weight(d, s))}</div>` : ''}
    </div>
    <section>
      <h2 class="font-bold text-xl mb-2">${t.planTitle}</h2>
      <div class="rounded-xl border border-slate-200 p-3 bg-white">${layerSvg(d, lang)}</div>
      <p class="text-sm text-slate-600 mt-2">${esc(t.planText(d))}</p>
    </section>
    <section>
      <h2 class="font-bold text-xl mb-2">${t.howTitle}</h2>
      <p class="text-slate-700">${esc(t.how(s))}</p>
    </section>
    <div class="rounded-xl p-5 sm:p-6" style="background:#0F172A">
      <div class="font-bold text-xl text-white" style="font-family:'Bricolage Grotesque',sans-serif">${esc(cta.title)}</div>
      <p class="text-slate-300 text-sm mt-2">${esc(cta.text)}</p>
      <a href="${cta.href}" class="inline-block mt-4 px-4 py-2.5 rounded-md font-semibold text-slate-900" style="background:#F59E0B">${esc(cta.label)}</a>
    </div>
    <section>
      <h2 class="font-bold text-xl mb-3">${t.faqTitle}</h2>
      ${faq.map((f) => `<details class="border border-slate-200 rounded-lg px-4 py-3 mb-2"><summary class="cursor-pointer font-medium">${esc(f.q)}</summary><p class="text-slate-600 text-sm mt-2">${esc(f.a)}</p></details>`).join('')}
    </section>
    <section class="grid sm:grid-cols-2 gap-6 text-sm">
      <div><h2 class="font-bold text-lg mb-2">${t.sameCarton}</h2><ul class="space-y-1">${sameCarton.map((x) => li(x, SUP[lang][x.support.id].short)).join('')}</ul></div>
      <div><h2 class="font-bold text-lg mb-2">${t.sameSupport} · ${esc(S.short)}</h2><ul class="space-y-1">${sameSupport.map((x) => li(x, dimsTxt(lang, x.carton))).join('')}</ul></div>
    </section>
    <p class="text-sm"><a class="underline" href="${hub.path}">${esc(hub.title)} →</a></p>`;
  const capHub = lang === 'en' ? CAPACITY_HUB_EN : CAPACITY_HUB;
  const structured = [
    { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE_NAME, item: SITE + (lang === 'en' ? '/en' : '/') },
      { '@type': 'ListItem', position: 2, name: t.crumb, item: SITE + capHub.path },
      { '@type': 'ListItem', position: 3, name: t.crumbCartons, item: SITE + hub.path },
      { '@type': 'ListItem', position: 4, name: h1, item: SITE + path },
    ] },
  ];
  return { path, html: pageShell({ lang, path, title: t.title(d, S), description: t.desc(d, S), structured, body, css,
    crumbs: [{ label: t.crumb, href: capHub.path }, { label: t.crumbCartons, href: hub.path }, { label: `${d.carton.join(' × ')} · ${S.short}` }] }) };
}

function hubFor(all, css, lang) {
  const t = T[lang]; const rows = all.filter((d) => d.lang === lang);
  const cartons = [...new Map(rows.map((d) => [key(d.carton), d.carton])).values()];
  const supports = Object.keys(SUP[lang]);
  const get = (k, sid) => rows.find((d) => key(d.carton) === k && d.support.id === sid);
  const f = (k, sid) => nf(lang, get(k, sid)?.total ?? 0);
  const hub = lang === 'en' ? CARTON_HUB_EN : CARTON_HUB; const other = lang === 'en' ? CARTON_HUB : CARTON_HUB_EN;
  const capHub = lang === 'en' ? CAPACITY_HUB_EN : CAPACITY_HUB;
  const body = `
    <h1 class="font-bold text-3xl sm:text-4xl leading-tight" style="font-family:'Bricolage Grotesque',sans-serif">${t.hubH1}</h1>
    <div class="rounded-xl border-2 p-5" style="border-color:#2563EB;background:#EFF6FF">
      <div class="text-sm text-slate-600 mb-1">${t.hubAnswer}</div>
      <ul class="space-y-1 text-slate-800">${t.hubAnswers(f).map((x) => `<li>${x}</li>`).join('')}</ul>
    </div>
    <p class="text-slate-600">${t.hubIntro}</p>
    <div class="overflow-x-auto rounded-xl border border-slate-200">
      <table class="w-full text-sm">
        <thead><tr class="bg-slate-50 text-slate-600"><th class="px-3 py-2 text-left font-medium">${t.carton}</th>${supports.map((sid) => `<th class="px-2 py-2 font-medium">${esc(SUP[lang][sid].short)}</th>`).join('')}</tr></thead>
        <tbody>${cartons.map((c) => `<tr class="border-t border-slate-100"><td class="px-3 py-2 font-jetbrains">${c.join(' × ')}</td>${supports.map((sid) => { const d = get(key(c), sid); return `<td class="px-2 py-2 text-center"><a class="underline font-semibold" href="${pathOf(d)}">${nf(lang, d.total)}</a></td>`; }).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
    <p class="text-sm">${t.related.map(([h, l]) => `<a class="underline" href="${h}">${esc(l)}</a>`).join(' · ')}</p>`;
  const structured = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: SITE_NAME, item: SITE + (lang === 'en' ? '/en' : '/') },
    { '@type': 'ListItem', position: 2, name: t.crumb, item: SITE + capHub.path },
    { '@type': 'ListItem', position: 3, name: t.crumbCartons, item: SITE + hub.path },
  ] }];
  return { path: hub.path, html: pageShell({ lang, path: hub.path, alternate: other.path, title: t.hubTitle, description: t.hubDesc, structured, body, css,
    crumbs: [{ label: t.crumb, href: capHub.path }, { label: t.crumbCartons }] }) };
}

/** Écrit les pages cartons (FR + EN) et renvoie leurs chemins (sitemap). */
export function writeCartonPages(root, dist) {
  const all = JSON.parse(readFileSync(join(root, 'src/seo/carton-data.json'), 'utf8'));
  const css = cssHref(dist);
  const pages = [hubFor(all, css, 'fr'), hubFor(all, css, 'en'), ...all.map((d) => pageFor(d, all, css))];
  pages.forEach((pg) => writePage(dist, pg));
  return pages.map((p) => p.path);
}
