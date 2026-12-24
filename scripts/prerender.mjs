// Pré-rendu SEO, exécuté après `vite build`.
//
// Pour chaque page (accueil, ressources, chaque outil), on écrit un HTML complet :
// titre, description, URL canonique, Open Graph, données structurées (logiciel gratuit,
// FAQ, fil d'Ariane) et le contenu texte de la page dans <div id="root">.
// Google lit ce contenu immédiatement ; au chargement, React remplace ce bloc par l'application
// (même contenu, version interactive). Génère aussi sitemap.xml.
//
// Source des textes : src/seo/pages.js (partagée avec les pages React).

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SITE, SITE_NAME, TOOL_PAGES, ARTICLE_PAGES, HOME_PAGE, RESSOURCES_PAGE, ALL_TOOLS_PAGE, FEATURED_TOOLS, LOAD_LANDING_PAGE, toolPath,
} from '../src/seo/pages.js';
import { siteHeaderHtml } from '../src/seo/nav.js';
import { writeCapacityPages, CAPACITY_HUB } from './capacity-pages.mjs';
import { writeCartonPages, CARTON_HUB, CARTON_HUB_EN } from './carton-pages.mjs';
import { writeEnPages, enToolPages, EN_TOOL_ALTERNATES } from './en-pages.mjs';
import { LOAD_LANDING_PAGE_EN, HOME_PAGE_EN, ALL_TOOLS_PAGE_EN } from '../src/seo/pages-en.js';
import { BRAND, aboutPage } from '../src/seo/about.js';
import { legalPage } from '../src/seo/legal.js';
import { COMPETITORS, ROWS, ROW_AL, VERIFIED, COMPARE_HUB, comparePath, ROUNDUP, ROUNDUP_COLS, ROUNDUP_SOURCES, ROUNDUP_VERIFIED } from '../src/seo/comparatifs.js';
import { HOME_REDIRECTS } from '../src/seo/homeRedirect.js';
const L_FR_PATH = '/chargement-palettisation';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const template = readFileSync(join(dist, 'index.html'), 'utf8');

// Page 404 (servie par Vercel pour une URL inconnue) : l'application affiche « Page introuvable ».
writeFileSync(join(dist, '404.html'), template.replace('<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
  '<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <meta name="robots" content="noindex" />'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const toolById = Object.fromEntries(TOOL_PAGES.map((t) => [t.id, t]));
const articleBySlug = Object.fromEntries(ARTICLE_PAGES.map((a) => [a.slug, a]));

function head({ path, title, description, structured = [], alternate = null, lang = 'fr' }) {
  const url = SITE + path;
  // Version dans l'autre langue : balises hreflang (x-default = version anglaise : visiteurs ni francophones ni anglophones).
  const fr = lang === 'fr' ? url : SITE + alternate;
  const en = lang === 'en' ? url : SITE + alternate;
  const alt = alternate ? [
    `<link rel="alternate" hreflang="fr" href="${fr}" />`,
    `<link rel="alternate" hreflang="en" href="${en}" />`,
    `<link rel="alternate" hreflang="x-default" href="${en}" />`,
  ] : [];
  return [
    ...alt,
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'fr_FR'}" />`,
    `<meta name="twitter:card" content="summary" />`,
    ...structured.map(jsonLd),
  ].join('\n    ');
}

/** Remplace les balises SEO du gabarit et le contenu de #root. */
function page(headHtml, bodyHtml, lang = 'fr') {
  let html = template
    .replace(/<html lang="[^"]*"/, `<html lang="${lang}"`)
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/<meta name="description"[^>]*>/, '')
    .replace(/<meta property="og:title"[^>]*>/, '')
    .replace(/<meta property="og:description"[^>]*>/, '')
    .replace(/<meta property="og:type"[^>]*>/, '<meta property="og:type" content="website" />');
  html = html.replace('<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    ${headHtml}`);
  if (!html.includes('<div id="root"></div>')) throw new Error('Gabarit : <div id="root"></div> introuvable');
  return html.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`);
}

function write(path, html) {
  const file = path === '/' ? join(dist, 'index.html') : join(dist, path.replace(/^\//, ''), 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

const shell = (crumbs, inner, alternate = null, lang = 'fr') => `
<div class="min-h-screen bg-white text-slate-900" style="font-family:'DM Sans',system-ui,sans-serif">
  ${siteHeaderHtml(lang, alternate)}
  <nav class="max-w-5xl mx-auto px-6 pt-5 flex flex-wrap items-center gap-2 text-sm text-slate-500" aria-label="${lang === 'en' ? 'Breadcrumb' : "Fil d'Ariane"}">
    <a href="${lang === 'en' ? '/en' : '/'}" class="font-semibold text-slate-900">${SITE_NAME}</a>
    ${crumbs.map((c) => `<span>›</span>${c.href ? `<a href="${c.href}">${esc(c.label)}</a>` : `<span class="text-slate-700">${esc(c.label)}</span>`}`).join('')}
  </nav>
  <main class="max-w-3xl mx-auto px-6 py-10 space-y-8">${inner}</main>
</div>`;

const links = (items) => `<ul class="space-y-1">${items.map((i) => `<li><a class="underline" href="${i.href}">${esc(i.label)}</a>${i.desc ? ` — ${esc(i.desc)}` : ''}</li>`).join('')}</ul>`;

// ---------- Outils ----------
for (const t of TOOL_PAGES) {
  const path = toolPath(t.id);
  const structured = [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: t.name,
      description: t.description,
      url: SITE + path,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'fr',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE },
      ...(t.summary ? { abstract: t.summary } : {}),
      ...(t.updated ? { dateModified: t.updated } : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Outils', item: `${SITE}/outils` },
        { '@type': 'ListItem', position: 3, name: t.name, item: SITE + path },
      ],
    },
  ];
  if (t.faq?.length) {
    structured.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: t.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }
  const related = (t.related ?? []).map((id) => toolById[id]).filter(Boolean)
    .map((r) => ({ href: toolPath(r.id), label: r.name, desc: r.intro }));
  const guides = (t.articles ?? []).map((s) => articleBySlug[s]).filter(Boolean)
    .map((a) => ({ href: `/ressources/${a.slug}`, label: a.title }));
  if (['optimiseur-chargement', 'pallet', 'units', 'metre-plancher', 'plan-chargement-conteneur'].includes(t.id)) guides.push({ href: CAPACITY_HUB.path, label: `${CAPACITY_HUB.title} (tableau)` });
  if (['pallet', 'plan-chargement-conteneur'].includes(t.id)) guides.push({ href: CARTON_HUB.path, label: `${CARTON_HUB.title} (tableau)` });
  const inner = `
    <div>
      <h1 class="font-bold text-3xl">${esc(t.h1)}</h1>
      <p class="text-slate-600 mt-2">${esc(t.intro)}</p>
      <p class="text-sm text-slate-500 mt-1">Gratuit · sans inscription · calcul dans votre navigateur</p>
    </div>
    ${t.summary ? `<section><h2 class="font-bold text-xl mb-2">En bref</h2><p class="text-slate-700">${esc(t.summary)}</p>${t.updated ? `<p class="text-sm text-slate-500 mt-1">Mis à jour le <time datetime="${t.updated}">${new Date(t.updated + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</time></p>` : ''}</section>` : ''}
    <section><h2 class="font-bold text-xl mb-2">Fonctionnalités</h2><ul class="list-disc pl-5 space-y-1 text-slate-700">${t.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></section>
    ${(t.sections ?? []).map((x) => `<section><h2 class="font-bold text-xl mb-2">${esc(x.h)}</h2><p class="text-slate-700">${esc(x.p)}</p></section>`).join('')}
    ${t.faq?.length ? `<section><h2 class="font-bold text-xl mb-2">Questions fréquentes</h2>${t.faq.map((f) => `<details class="border border-slate-200 rounded-lg px-4 py-3 mb-2"><summary class="cursor-pointer">${esc(f.q)}</summary><p class="text-slate-600 text-sm mt-2">${esc(f.a)}</p></details>`).join('')}</section>` : ''}
    ${guides.length ? `<section><h2 class="font-bold text-xl mb-2">Guides</h2>${links(guides)}</section>` : ''}
    ${related.length ? `<section><h2 class="font-bold text-xl mb-2">Outils associés</h2>${links(related)}</section>` : ''}`;
  const alternate = EN_TOOL_ALTERNATES[t.id] ?? null;
  write(path, page(head({ path, title: t.title, description: t.description, structured, alternate }), shell([{ label: 'Outils', href: '/outils' }, { label: t.name }], inner, alternate)));
}

// ---------- Outils en anglais (même application, interface anglaise) ----------
const enTools = enToolPages();
for (const p of enTools) {
  write(p.path, page(head({ path: p.path, title: p.title, description: p.description, structured: p.structured, alternate: p.alternate, lang: 'en' }),
    shell(p.crumbs, p.inner, p.alternate, 'en'), 'en'));
}

// ---------- Accueil ----------
// Les deux outils phares d'abord, puis « Tous les outils » : ce sont les liens que Google reprend
// en liens annexes (sitelinks) sous le résultat principal.
const featured = FEATURED_TOOLS.map((id) => TOOL_PAGES.find((t) => t.id === id)).filter(Boolean);
const others = TOOL_PAGES.filter((t) => !FEATURED_TOOLS.includes(t.id));
const ORG = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE}/#organization`,
  name: SITE_NAME,
  url: `${SITE}/`,
  alternateName: BRAND.alternateNames,
  description: BRAND.definition.fr,
  slogan: BRAND.slogan.fr,
  logo: `${SITE}/favicon_atelierlogistique.png`,
  email: 'contact@atelierlogistique.com',
  sameAs: BRAND.sameAs,
  knowsAbout: BRAND.knowsAbout,
};
// Le site : porté par l'accueil, et par les pages qui le remplacent pendant le test (src/seo/homeRedirect.js),
// pour que Google garde le nom du site et la marque.
const WEBSITE = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  name: SITE_NAME,
  alternateName: ['atelierlogistique.com', 'Atelier Logistique – outils supply chain'],
  url: `${SITE}/`,
  inLanguage: 'fr',
  description: HOME_PAGE.description,
  publisher: { '@id': `${SITE}/#organization` },
};
// Le produit lui-même : « Atelier Logistique » est un logiciel (et non un lieu).
const APP = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  '@id': `${SITE}/#software`,
  name: SITE_NAME,
  alternateName: BRAND.alternateNames,
  description: BRAND.definition.fr,
  url: `${SITE}/`,
  applicationCategory: 'BusinessApplication',
  applicationSubCategory: 'Logistique et transport',
  operatingSystem: 'Web',
  inLanguage: ['fr', 'en'],
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  featureList: ['Palettisation 3D', 'Plan de chargement camion et conteneur 3D', 'Mètres plancher', 'Transporteur le moins cher', 'Contrôle des factures transport', 'QR code cariste', 'Import ERP / WMS', 'API'],
  publisher: { '@id': `${SITE}/#organization` },
  sameAs: BRAND.sameAs,
};
{
  const structured = [
    WEBSITE,
    ORG,
    APP,
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Outils Atelier Logistique',
      itemListElement: [...featured.map((t) => ({ name: t.name, url: SITE + toolPath(t.id) })), { name: ALL_TOOLS_PAGE.h1, url: SITE + ALL_TOOLS_PAGE.path }]
        .map((x, i) => ({ '@type': 'SiteNavigationElement', position: i + 1, name: x.name, url: x.url })),
    },
  ];
  const inner = `
    <div><h1 class="font-bold text-3xl">${esc(HOME_PAGE.h1)}</h1><p class="text-slate-600 mt-2">${esc(HOME_PAGE.intro)}</p><p class="mt-2">${esc(BRAND.definition.fr)} <a class="underline" href="/a-propos">À propos</a></p></div>
    <section><h2 class="font-bold text-xl mb-2">Outils phares</h2>${links(featured.map((t) => ({ href: toolPath(t.id), label: t.name, desc: t.intro })))}</section>
    <section><h2 class="font-bold text-xl mb-2"><a class="underline" href="${ALL_TOOLS_PAGE.path}">${esc(ALL_TOOLS_PAGE.h1)}</a></h2>${links(others.map((t) => ({ href: toolPath(t.id), label: t.name })))}</section>`;
  write('/', page(head({ path: '/', title: HOME_PAGE.title, description: HOME_PAGE.description, structured, alternate: '/en' }), shell([], inner, '/en')));
}

// ---------- Palettisation + chargement (page dédiée) ----------
{
  const L = LOAD_LANDING_PAGE;
  const structured = [{
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: L.title,
    url: SITE + L.path,
    inLanguage: 'fr',
    description: L.description,
    isPartOf: { '@id': `${SITE}/#website` },
    about: ['Palettisation', 'Plan de chargement camion', 'Mètre plancher', 'Contrôle des factures transport'],
  }, {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'Palettisation et chargement', item: SITE + L.path },
    ],
  }, WEBSITE, ORG, APP];
  const tools = ['optimiseur-chargement', 'pallet'].map((id) => TOOL_PAGES.find((t) => t.id === id)).filter(Boolean);
  const inner = `
    <div><h1 class="font-bold text-3xl">${esc(L.h1)}</h1><p class="text-slate-600 mt-2">${esc(L.intro)}</p></div>
    <section><h2 class="font-bold text-xl mb-2">Les outils</h2>${links(tools.map((t) => ({ href: toolPath(t.id), label: t.name, desc: t.intro })))}</section>
    <section><h2 class="font-bold text-xl mb-2">Coûts transport</h2><p>Mètres plancher et poids taxable, transporteurs et grilles (agence, tournée, zone), transporteur le moins cher, surcharge gazole mensuelle et contrôle des factures. <a class="underline" href="/ressources/controle-factures-transport">La méthode de pré-facturation</a>.</p></section>`;
  write(L.path, page(head({ path: L.path, title: L.title, description: L.description, structured, alternate: LOAD_LANDING_PAGE_EN.path }), shell([{ label: 'Palettisation et chargement' }], inner, LOAD_LANDING_PAGE_EN.path)));
}

// ---------- Accueil anglais /en : même page que l'accueil français (boîte à outils) ----------
{
  const H = HOME_PAGE_EN;
  const enTool = { 'optimiseur-chargement': '/en/truck-load-planner', pallet: '/en/palletizing-calculator' };
  const structured = [{
    '@context': 'https://schema.org', '@type': 'WebPage', name: H.title, url: SITE + H.path, inLanguage: 'en', description: H.description,
    isPartOf: { '@id': `${SITE}/#website` },
  }, { ...ORG, description: BRAND.definition.en, slogan: BRAND.slogan.en }];
  const inner = `
    <div><h1 class="font-bold text-3xl">${esc(H.h1)}</h1><p class="text-slate-600 mt-2">${esc(H.intro)}</p><p class="mt-2">${esc(BRAND.definition.en)} <a class="underline" href="/en/about">About</a></p></div>
    <section>${links([{ href: LOAD_LANDING_PAGE_EN.path, label: '3D truck loading + 3D palletizing', desc: LOAD_LANDING_PAGE_EN.intro }])}</section>
    <section><h2 class="font-bold text-xl mb-2">The tools</h2>${links([
      { href: enTool['optimiseur-chargement'], label: '3D truck load planner', desc: 'Semi-trailers and containers, multi-drop routes, axle loads, automatic fleet, loader QR code.' },
      { href: enTool.pallet, label: '3D pallet calculator', desc: 'Full and mixed pallets, best pallet type, then load the truck in one click.' },
      { href: '/en/loading-meter-calculator', label: 'Loading meter calculator', desc: 'Loading meters of your pallets and cartons, share of a semi-trailer, 3D plan with stacking.' },
      { href: '/en/container-load-calculator', label: 'Container load calculator', desc: '3D load plan for a 20ft, 40ft or 40ft High Cube container: pallets and cartons, stacking, payload, fill rate.' },
      { href: '/en/sscc-pallet-label-generator', label: 'SSCC pallet label generator', desc: 'GS1-128 logistic labels with SSCC, GTIN, batch and weight: A6/A5 PDF and ZPL for Zebra printers.' },
      { href: '/en/freight-class-calculator', label: 'Freight class & linear feet calculator', desc: 'NMFC freight class from density (2025 13-tier scale), linear feet in a 53 ft trailer, cubic capacity check.' },
      { href: '/en/capacity', label: 'How many pallets fit?', desc: 'Pallets per semi-trailer, rigid truck, van and 20ft / 40ft container.' },
      { href: ALL_TOOLS_PAGE_EN.path, label: 'All tools', desc: ALL_TOOLS_PAGE_EN.intro },
    ])}</section>`;
  write(H.path, page(head({ path: H.path, title: H.title, description: H.description, structured, alternate: '/', lang: 'en' }), shell([], inner, '/', 'en'), 'en'));
}
// ---------- Tous les outils en anglais (/en/tools) ----------
{
  const P = ALL_TOOLS_PAGE_EN;
  const structured = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: P.title, url: SITE + P.path, inLanguage: 'en', isPartOf: { '@id': `${SITE}/#website` } }];
  const inner = `
    <div><h1 class="font-bold text-3xl">${esc(P.h1)}</h1><p class="text-slate-600 mt-2">${esc(P.intro)}</p></div>
    <section>${links([
      { href: LOAD_LANDING_PAGE_EN.path, label: '3D truck loading + 3D palletizing', desc: LOAD_LANDING_PAGE_EN.intro },
      { href: '/en/truck-load-planner', label: '3D truck load planner', desc: 'Best fill of a truck or container, cartons and pallets, 3D load plan.' },
      { href: '/en/palletizing-calculator', label: '3D pallet calculator', desc: 'Full and mixed pallets, layer plan, 3D view.' },
      { href: '/en/loading-meter-calculator', label: 'Loading meter calculator', desc: 'Loading meters (LDM) of pallets and cartons, share of a semi-trailer.' },
      { href: '/en/container-load-calculator', label: 'Container load calculator', desc: '3D load plan for 20ft, 40ft and 40ft High Cube containers.' },
      { href: '/en/sscc-pallet-label-generator', label: 'SSCC pallet label generator', desc: 'GS1-128 pallet labels, PDF and ZPL.' },
      { href: '/en/freight-class-calculator', label: 'Freight class & linear feet calculator', desc: 'NMFC freight class and density, linear feet in a 53 ft trailer.' },
      { href: '/en/capacity', label: 'Pallets per truck and container', desc: 'Capacity tables for Euro, ISO, half and US pallets.' },
      ...TOOL_PAGES.filter((t) => !['optimiseur-chargement', 'pallet', 'metre-plancher', 'classe-fret', 'plan-chargement-conteneur', 'etiquette-palette-sscc'].includes(t.id)).map((t) => ({ href: toolPath(t.id), label: `${t.name} (in French)`, desc: t.intro })),
    ])}</section>`;
  write(P.path, page(head({ path: P.path, title: P.title, description: P.description, structured, alternate: ALL_TOOLS_PAGE.path, lang: 'en' }), shell([{ label: 'Tools' }], inner, ALL_TOOLS_PAGE.path, 'en'), 'en'));
}

// ---------- Chargement + palettisation en anglais : même page que /chargement-palettisation ----------
{
  const L = LOAD_LANDING_PAGE_EN;
  const structured = [{
    '@context': 'https://schema.org', '@type': 'WebPage', name: L.title, url: SITE + L.path, inLanguage: 'en', description: L.description,
    isPartOf: { '@id': `${SITE}/#website` }, about: ['Palletizing', 'Truck load planning', 'Loading meters', 'Freight invoice audit'],
  }, WEBSITE, { ...ORG, description: BRAND.definition.en, slogan: BRAND.slogan.en }];
  const inner = `
    <div><h1 class="font-bold text-3xl">${esc(L.h1)}</h1><p class="text-slate-600 mt-2">${esc(L.intro)}</p></div>
    <section><h2 class="font-bold text-xl mb-2">The tools</h2>${links([
      { href: '/en/truck-load-planner', label: '3D truck load planner', desc: 'Semi-trailers and containers, multi-drop routes, axle loads, automatic fleet, loader QR code.' },
      { href: '/en/palletizing-calculator', label: '3D pallet calculator', desc: 'Full and mixed pallets, best pallet type, then load the truck in one click.' },
      { href: '/en/capacity', label: 'How many pallets fit?', desc: 'Pallets per semi-trailer, rigid truck, van and 20ft / 40ft container.' },
    ])}</section>
    <section><h2 class="font-bold text-xl mb-2">Freight costs</h2><p>Loading meters and chargeable weight, carriers and rate cards (branch, route, zone), cheapest carrier, monthly fuel surcharge and freight invoice audit.</p></section>`;
  write(L.path, page(head({ path: L.path, title: L.title, description: L.description, structured, alternate: L_FR_PATH, lang: 'en' }), shell([{ label: 'Palletizing & loading' }], inner, L_FR_PATH, 'en'), 'en'));
}

// ---------- Tous les outils ----------
{
  const structured = [{
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: ALL_TOOLS_PAGE.title,
    url: SITE + ALL_TOOLS_PAGE.path,
    inLanguage: 'fr',
    isPartOf: { '@id': `${SITE}/#website` },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: TOOL_PAGES.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: SITE + toolPath(t.id) })),
    },
  }, {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: ALL_TOOLS_PAGE.h1, item: SITE + ALL_TOOLS_PAGE.path },
    ],
  }];
  const inner = `
    <div><h1 class="font-bold text-3xl">${esc(ALL_TOOLS_PAGE.h1)}</h1><p class="text-slate-600 mt-2">${esc(ALL_TOOLS_PAGE.intro)}</p></div>
    <section>${links([{ href: LOAD_LANDING_PAGE.path, label: 'Chargement camion 3D + palettisation 3D', desc: LOAD_LANDING_PAGE.intro }])}</section>
    <section>${links([...featured, ...others].map((t) => ({ href: toolPath(t.id), label: t.name, desc: t.intro })))}</section>`;
  write(ALL_TOOLS_PAGE.path, page(head({ path: ALL_TOOLS_PAGE.path, title: ALL_TOOLS_PAGE.title, description: ALL_TOOLS_PAGE.description, structured, alternate: ALL_TOOLS_PAGE_EN.path }), shell([{ label: ALL_TOOLS_PAGE.h1 }], inner, ALL_TOOLS_PAGE_EN.path)));
}

// ---------- À propos (/a-propos) et About (/en/about) ----------
const aboutPaths = [];
for (const lang of ['fr', 'en']) {
  const A = aboutPage(lang);
  const structured = [{
    '@context': 'https://schema.org', '@type': 'AboutPage', name: A.title, url: SITE + A.path, inLanguage: lang, description: A.description,
    isPartOf: { '@id': `${SITE}/#website` }, about: { '@id': `${SITE}/#organization` }, mainEntity: { '@id': `${SITE}/#software` },
  }, lang === 'en' ? { ...ORG, description: BRAND.definition.en, slogan: BRAND.slogan.en } : ORG,
  lang === 'en' ? { ...APP, description: BRAND.definition.en, applicationSubCategory: 'Logistics and transport' } : APP];
  const inner = `
    <div><h1 class="font-bold text-3xl">${esc(A.h1)}</h1><p class="mt-2">${esc(A.definition)}</p><p class="text-slate-600 mt-2">${esc(A.disambiguation)}</p></div>
    ${A.sections.map((x) => `<section><h2 class="font-bold text-xl mb-2">${esc(x.h)}</h2>${x.items ? `<ul class="list-disc pl-5 space-y-1">${x.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : `<p>${esc(x.text)}</p>`}</section>`).join('')}
    <section><h2 class="font-bold text-xl mb-2">${esc(A.contactH)}</h2><p>${esc(A.contact)} <a class="underline" href="mailto:contact@atelierlogistique.com">contact@atelierlogistique.com</a> · <a class="underline" href="${BRAND.sameAs[0]}" rel="me">${esc(A.linkedin)}</a></p></section>`;
  write(A.path, page(head({ path: A.path, title: A.title, description: A.description, structured, alternate: A.alt, lang }), shell([{ label: A.kicker === 'ABOUT' ? 'About' : 'À propos' }], inner, A.alt, lang), lang));
  aboutPaths.push(A.path);
}

// ---------- Pages légales (/confidentialite, /mentions-legales, /en/privacy, /en/legal-notice) ----------
const legalPaths = [];
for (const kind of ['privacy', 'notice']) for (const lang of ['fr', 'en']) {
  const L = legalPage(kind, lang);
  const inner = `<div><h1 class="font-bold text-3xl">${esc(L.h1)}</h1><p class="text-slate-600 mt-2">${esc(L.intro)}</p><p class="text-sm text-slate-500 mt-1">${lang === 'en' ? 'Updated' : 'Mise à jour le'} <time datetime="${L.updated}">${L.updated}</time></p></div>
    ${L.sections.map((x) => `<section><h2 class="font-bold text-xl mb-2">${esc(x.h)}</h2>${x.items ? `<ul class="list-disc pl-5 space-y-1">${x.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : `<p>${esc(x.text)}</p>`}</section>`).join('')}`;
  write(L.path, page(head({ path: L.path, title: L.title, description: L.description, alternate: L.alt, lang,
    structured: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: L.title, url: SITE + L.path, inLanguage: lang, dateModified: L.updated, isPartOf: { '@id': `${SITE}/#website` } }] }),
    shell([{ label: L.h1 }], inner, L.alt, lang), lang));
  legalPaths.push(L.path);
}

// ---------- Comparatifs (/comparatifs, /en/compare) ----------
const comparePaths = [];
for (const lang of ['fr', 'en']) {
  const H = COMPARE_HUB[lang]; const other = COMPARE_HUB[lang === 'en' ? 'fr' : 'en'].path; const en = lang === 'en';
  write(H.path, page(head({ path: H.path, title: H.title, description: H.description, lang, alternate: other,
    structured: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: H.title, url: SITE + H.path, inLanguage: lang, dateModified: ROUNDUP_VERIFIED.iso, isPartOf: { '@id': `${SITE}/#website` } },
      { '@context': 'https://schema.org', '@type': 'ItemList', name: H.h1, itemListElement: ROUNDUP.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.name })) }] }),
    shell([{ label: en ? 'Comparisons' : 'Comparatifs' }], `<div><h1 class="font-bold text-3xl">${esc(H.h1)}</h1><p class="text-slate-600 mt-2">${esc(H.intro)}</p></div>
    <p><a class="underline" href="${en ? '/en/truck-load-planner' : '/outils/optimiseur-chargement'}">${en ? 'Try the free 3D load planner' : 'Essayer le chargement 3D gratuit'}</a></p>
    <section><h2 class="font-bold text-xl mb-2">${esc(H.tableH)}</h2><table class="w-full text-sm border"><thead><tr><th>${en ? 'Software' : 'Logiciel'}</th>${ROUNDUP_COLS.map((x) => `<th>${esc(x[lang])}</th>`).join('')}</tr></thead><tbody>${
      ROUNDUP.map((r) => `<tr><td>${esc(r.name)}${r.compare ? ` (<a class="underline" href="${comparePath(COMPETITORS.find((x) => x.id === r.compare), lang)}">${en ? 'full comparison' : 'comparatif détaillé'}</a>)` : ''}</td>${ROUNDUP_COLS.map((x) => `<td>${esc(r[x.k][lang])}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <p class="text-xs text-slate-500">${en ? `Checked on ${ROUNDUP_VERIFIED.en} from public sources. Prices excl. VAT, may change.` : `Vérifié le ${ROUNDUP_VERIFIED.fr} à partir de sources publiques. Prix HT, susceptibles d’évoluer.`}</p>
      <ol class="text-xs text-slate-500">${ROUNDUP_SOURCES.map((x) => `<li>[${x.n}] <a class="underline" rel="nofollow noopener" href="${x.href}">${esc(x.label)}</a></li>`).join('')}</ol></section>
    <section><h2 class="font-bold text-xl mb-2">${esc(H.detailH)}</h2>${links(COMPETITORS.map((c) => ({ href: comparePath(c, lang), label: c.h1[lang], desc: c.description[lang] })))}</section>`, other, lang), lang));
  comparePaths.push(H.path);
  for (const c of COMPETITORS) {
    const path = comparePath(c, lang); const alt = comparePath(c, en ? 'fr' : 'en');
    const table = `<table class="w-full text-sm border"><thead><tr><th>${en ? 'Feature' : 'Fonction'}</th>${c.columns.map((x) => `<th>${esc(x[lang])}</th>`).join('')}<th>Atelier Logistique</th></tr></thead><tbody>${
      ROWS.map((r) => `<tr><td>${esc(r[lang])}</td>${c.cells[r.k].map((x) => `<td>${esc(x[lang])}</td>`).join('')}<td>${esc(ROW_AL[r.k][lang])}</td></tr>`).join('')}</tbody></table>
      <p class="text-xs text-slate-500">${en ? `Checked on ${VERIFIED.en} from public sources.` : `Vérifié le ${VERIFIED.fr} à partir de sources publiques.`}</p>`;
    const inner = `<div><h1 class="font-bold text-3xl">${esc(c.h1[lang])}</h1><p class="text-slate-600 mt-2">${esc(c.intro[lang])}</p></div>
      <p><a class="underline" href="${en ? '/en/truck-load-planner' : '/outils/optimiseur-chargement'}">${en ? 'Try the free 3D load planner' : 'Essayer le chargement 3D gratuit'}</a> · <a class="underline" href="${en ? '/en/palletizing-calculator' : '/outils/pallet'}">${en ? '3D pallet calculator' : 'Palettisation 3D'}</a></p>
      <section><h2 class="font-bold text-xl mb-2">${esc(en ? `${c.name} or Atelier Logistique: the differences` : `${c.name} ou Atelier Logistique : les différences`)}</h2>${table}</section>
      <section><h2 class="font-bold text-xl mb-2">${en ? 'Frequently asked questions' : 'Questions fréquentes'}</h2>${c.faq[lang].map((f) => `<h3 class="font-semibold">${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}</section>
      <section><h2 class="font-bold text-lg mb-2">Sources</h2><ol>${c.sources.map((x) => `<li>[${x.n}] <a href="${x.href}" rel="nofollow">${esc(x.label)}</a></li>`).join('')}</ol>
      <p class="text-xs">${esc(en ? `Atelier Logistique is independent and not affiliated with ${c.name}. ${c.name} is a trademark of its owner.` : `Atelier Logistique est indépendant et sans lien avec ${c.name}. ${c.name} est une marque de son propriétaire.`)}</p></section>`;
    const structured = [
      { '@context': 'https://schema.org', '@type': 'WebPage', name: c.title[lang], url: SITE + path, inLanguage: lang, dateModified: VERIFIED.iso, isPartOf: { '@id': `${SITE}/#website` }, about: [{ '@type': 'SoftwareApplication', name: c.name }, { '@id': `${SITE}/#software` }] },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faq[lang].map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: SITE_NAME, item: SITE + (en ? '/en' : '/') },
        { '@type': 'ListItem', position: 2, name: en ? 'Comparisons' : 'Comparatifs', item: SITE + COMPARE_HUB[lang].path },
        { '@type': 'ListItem', position: 3, name: c.name, item: SITE + path }] },
    ];
    write(path, page(head({ path, title: c.title[lang], description: c.description[lang], structured, alternate: alt, lang }),
      shell([{ label: en ? 'Comparisons' : 'Comparatifs', href: COMPARE_HUB[lang].path }, { label: c.name }], inner, alt, lang), lang));
    comparePaths.push(path);
  }
}

// ---------- Ressources ----------
{
  const inner = `
    <div><h1 class="font-bold text-3xl">${esc(RESSOURCES_PAGE.h1)}</h1><p class="text-slate-600 mt-2">${esc(RESSOURCES_PAGE.intro)}</p></div>
    <section>${links([...ARTICLE_PAGES.map((a) => ({ href: `/ressources/${a.slug}`, label: a.title })), { href: CAPACITY_HUB.path, label: CAPACITY_HUB.title }])}</section>`;
  write(RESSOURCES_PAGE.path, page(head({ path: RESSOURCES_PAGE.path, title: RESSOURCES_PAGE.title, description: RESSOURCES_PAGE.description }), shell([{ label: 'Ressources' }], inner)));
}

// ---------- Menu des articles statiques (dist/ressources/*.html) ----------
// Les guides sont écrits à la main ; leur menu d'en-tête est remplacé ici par le menu commun
// (src/seo/nav.js), pour qu'il n'existe qu'une seule définition du menu.
{
  // En-tête commun : tout le premier bloc <nav … sticky …> de l'article est remplacé par l'en-tête du site.
  const MARK = '<nav class="border-b border-slate-200 sticky top-0';
  const dir = join(dist, 'ressources');
  let patched = 0;
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.html') && n !== 'index.html')) {
    const file = join(dir, f);
    const html = readFileSync(file, 'utf8');
    const start = html.indexOf(MARK);
    if (start < 0) { console.warn(`En-tête non remplacé : ${f}`); continue; }
    // Fin du bloc : on équilibre les <nav> ouvrants / fermants.
    let depth = 0;
    let i = start;
    const re = /<nav\b|<\/nav>/g;
    re.lastIndex = start;
    let m;
    while ((m = re.exec(html))) {
      depth += m[0] === '</nav>' ? -1 : 1;
      if (depth === 0) { i = m.index + m[0].length; break; }
    }
    writeFileSync(file, html.slice(0, start) + siteHeaderHtml('fr') + html.slice(i));
    patched++;
  }
  console.log(`Menu commun appliqué à ${patched} guide(s)`);
}

// ---------- Pages « Combien de palettes dans un … » ----------
const capacityPaths = writeCapacityPages(root, dist);
console.log(`Capacités : ${capacityPaths.length} pages (FR + EN)`);
const cartonPaths = writeCartonPages(root, dist);
console.log(`Cartons : ${cartonPaths.length} pages (FR + EN)`);
const enPaths = writeEnPages(dist);
console.log(`Pages anglaises : ${enPaths.length + enTools.length}`);

// ---------- Sitemap ----------
{
  const today = new Date().toISOString().slice(0, 10);
  // On conserve la date de mise à jour des guides déclarée dans public/sitemap.xml.
  const prev = existsSync(join(root, 'public', 'sitemap.xml')) ? readFileSync(join(root, 'public', 'sitemap.xml'), 'utf8') : '';
  const lastmodOf = (loc) => new RegExp(`<loc>${loc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</loc>\\s*<lastmod>([^<]+)</lastmod>`).exec(prev)?.[1] ?? today;
  const entries = [
    { loc: `${SITE}/`, lastmod: today, freq: 'weekly', prio: '1.0' },
    { loc: SITE + ALL_TOOLS_PAGE.path, lastmod: today, freq: 'weekly', prio: '0.9' },
    { loc: SITE + LOAD_LANDING_PAGE.path, lastmod: today, freq: 'weekly', prio: '0.95' },
    ...TOOL_PAGES.map((t) => ({ loc: SITE + toolPath(t.id), lastmod: today, freq: 'monthly', prio: ['optimiseur-chargement', 'pallet', 'metre-plancher', 'classe-fret', 'plan-chargement-conteneur', 'etiquette-palette-sscc'].includes(t.id) ? '0.9' : '0.7' })),
    { loc: `${SITE}/ressources`, lastmod: today, freq: 'weekly', prio: '0.8' },
    ...aboutPaths.map((p) => ({ loc: SITE + p, lastmod: today, freq: 'monthly', prio: '0.7' })),
    ...legalPaths.map((p) => ({ loc: SITE + p, lastmod: today, freq: 'yearly', prio: '0.2' })),
    ...comparePaths.map((p) => ({ loc: SITE + p, lastmod: today, freq: 'monthly', prio: '0.8' })),
    ...ARTICLE_PAGES.map((a) => ({ loc: `${SITE}/ressources/${a.slug}`, lastmod: lastmodOf(`${SITE}/ressources/${a.slug}`), freq: 'monthly', prio: '0.8' })),
    ...capacityPaths.map((p) => ({ loc: SITE + p, lastmod: today, freq: 'monthly', prio: p === CAPACITY_HUB.path || p === '/en/capacity' ? '0.8' : '0.6' })),
    ...cartonPaths.map((p) => ({ loc: SITE + p, lastmod: today, freq: 'monthly', prio: p === CARTON_HUB.path || p === CARTON_HUB_EN.path ? '0.8' : '0.6' })),
    ...[...enPaths, ALL_TOOLS_PAGE_EN.path, LOAD_LANDING_PAGE_EN.path, ...enTools.map((p) => p.path)].map((p) => ({ loc: SITE + p, lastmod: today, freq: 'monthly', prio: '0.8' })),
  ].filter((e) => !HOME_REDIRECTS[e.loc.slice(SITE.length)]); // une page redirigée n'a rien à faire dans le plan du site
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((e) => `  <url><loc>${e.loc}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.freq}</changefreq><priority>${e.prio}</priority></url>`).join('\n')}
</urlset>
`;
  writeFileSync(join(dist, 'sitemap.xml'), xml);
}

console.log(`Pré-rendu : ${TOOL_PAGES.length + 4} pages + sitemap.xml`);
