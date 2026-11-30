// Données SEO des pages anglaises : une seule source pour
//  - le pré-rendu HTML (scripts/en-pages.mjs, scripts/prerender.mjs) ;
//  - les outils React en anglais (titre de l'onglet, FAQ affichée).
// Fichier sans JSX ni dépendance : importable depuis Node.

import { SITE_NAME } from './pages.js';

export const LOAD_FAQ_EN = [
  { q: 'Is the load planner free? Do I need an account?', a: 'It is free and needs no account. Everything runs in your browser: your data is neither stored nor sent to any server.' },
  { q: 'What can I load?', a: 'Rectangular cartons, cases and pallets. For each line you enter dimensions, weight, quantity, whether it may be rotated, and its stacking rule: free, top only (nothing on top), floor only, or floor only with nothing on top. The truck is loaded wall by wall, from the cab to the doors.' },
  { q: 'Which vehicles and containers are supported?', a: 'A 13.6 m semi-trailer, 20ft, 40ft and 40ft High Cube containers, and custom dimensions. The automatic fleet mode also offers vans and 12 t / 19 t rigid trucks and picks the cheapest combination that carries everything.' },
  { q: 'Can I plan a multi-drop route?', a: 'Yes. Give each line a stop number (1 = delivered first). The last stop is loaded at the front, the first by the doors, and no later drop blocks an earlier one. If not everything fits, you choose to drop a whole stop or only the excess cases.' },
  { q: 'Does it check axle loads and load securing?', a: 'Yes: centre of gravity, axle loads (with a suggested shift if one axle is overloaded) and the number of lashing straps according to EN 12195-1.' },
  { q: 'Can my ERP or WMS feed it?', a: 'Yes. Import an Excel or CSV file (or paste rows): columns and units (mm, cm, g, kg) are recognised and the mapping is saved. The loading sequence can be exported as CSV for your WMS.' },
];

export const PALLET_FAQ_EN = [
  { q: 'How many cartons fit on a Euro pallet?', a: 'Cartons per layer times the number of layers. Example: 400 × 300 × 250 mm cartons on a 1200 × 800 Euro pallet give 8 per layer; with a 1.80 m total height (144 mm deck included) that is 6 layers, so 48 cartons. The calculator also tests interlocked patterns mixing both orientations.' },
  { q: 'Euro or 1200 × 1000 pallet: which one?', a: 'Tick the pallets you actually have: the calculator picks the one that gives the fewest pallets, then the smallest truck floor area, then the lowest cost, and explains why. You can also force a pallet type per line or per customer.' },
  { q: 'What is a mixed pallet?', a: 'A pallet carrying several SKUs. The calculator first builds full single-SKU pallets (easier to pick and check), then puts the remainders on mixed pallets computed in 3D, heavy cases at the bottom and nothing on top of fragile ones.' },
  { q: 'How do I then load the pallets into a truck?', a: 'One click on “Load the truck” sends the pallets — dimensions, weight, stacking, stop — to the 3D load planner.' },
  { q: 'Is it free?', a: 'Yes, free and with no sign-up. The calculation runs in your browser: your data is not sent to any server.' },
];

/** Accueil anglais (/en) : version anglaise de l'accueil « boîte à outils » (/). */
export const HOME_PAGE_EN = {
  path: '/en',
  title: `${SITE_NAME}: free 3D truck load planner, pallet calculator and supply chain tools`,
  description: '3D truck and container load planning, 3D palletising, loading meters: free logistics tools, no sign-up. Plus GS1 barcodes, ZPL labels, safety stock, DDMRP, Incoterms, CMR.',
  h1: 'Precise tools for the supply chain',
  intro: 'Free web tools, nothing to install, no account: your data stays in your browser.',
};

/** « All tools » (/en/tools) : version anglaise de /outils. */
export const ALL_TOOLS_PAGE_EN = {
  path: '/en/tools',
  title: `All free logistics tools | ${SITE_NAME}`,
  description: 'Free tools by Atelier Logistique: 3D truck load planner, 3D pallet calculator, GS1 barcodes, ZPL labels, safety stock, DDMRP, Incoterms, CMR, OTIF.',
  h1: 'All tools',
  intro: 'Free web tools for logistics and transport, nothing to install, no account.',
};

/** Chargement + palettisation en anglais (/en/load-planning-palletizing) : version anglaise de /chargement-palettisation. */
export const LOAD_LANDING_PAGE_EN = {
  path: '/en/load-planning-palletizing',
  title: `Free 3D truck load planner & pallet calculator | ${SITE_NAME}`,
  description: 'Palletise your cartons, load your trucks in 3D, compute loading meters, pick the cheapest carrier and audit freight invoices. Free, nothing to install, no sign-up.',
  h1: 'Palletise. Load. Pay the right price for transport.',
  intro: 'From cartons to a full truck, all the way to the carrier invoice: optimised pallets, 3D load plan, loading meters, cheapest carrier and freight invoice audit.',
};

export const LDM_FAQ_EN = [
  { q: 'What is a loading meter?', a: 'A loading meter (LDM) is one metre of trailer length across its full width (2.40 m). Carriers use it to charge for goods that take up floor space without being heavy.' },
  { q: 'How do you calculate loading meters?', a: 'Length (m) × width (m) ÷ 2.40 for each unit on the floor. Example: a Euro pallet of 1.20 × 0.80 m = 0.96 m² ÷ 2.40 = 0.4 loading meters. 20 unstacked Euro pallets: 8 loading meters.' },
  { q: 'How many loading meters for a Euro pallet, a 1200 × 1000 pallet or a half pallet?', a: 'Euro pallet 120 × 80: 0.4 m. 1200 × 1000 pallet: 0.5 m. Half pallet 80 × 60: 0.2 m. A 13.6 m semi-trailer takes 33 Euro pallets or 26 1200 × 1000 pallets on the floor.' },
  { q: 'Does stacking reduce loading meters?', a: 'Yes. Two stacked pallets use the floor space of one: 0.2 m each instead of 0.4 m for Euro pallets. The 3D calculation takes allowed stacking, height and weight into account.' },
  { q: 'How do carriers charge by loading meter?', a: 'Usually on the higher of the actual weight and a chargeable weight derived from loading meters (for example 1,750 kg per loading meter). That is why a light but bulky load can be expensive.' },
  { q: 'Is the calculator free?', a: 'Yes, free and with no sign-up. Everything runs in your browser.' },
];

export const LDM_SECTIONS_EN = [
  { h: 'Loading meter formula', p: 'Loading meters = length × width ÷ 2.40, summed over every unit standing on the floor. A semi-trailer is 2.40 m wide inside, so one loading meter equals 2.40 m² of floor. Units stacked on another one do not count.' },
  { h: 'Reference values', p: 'Euro pallet 120 × 80: 0.4 m · 1200 × 1000 pallet: 0.5 m · Half pallet 80 × 60: 0.2 m · Full semi-trailer: 13.6 m (33 Euro or 26 1200 × 1000 pallets) · 7.2 m rigid truck: 18 Euro pallets.' },
  { h: 'Estimate or real calculation?', p: 'The instant estimate assumes nothing is stacked. The 3D calculation actually places the units in the vehicle: stacking, rotation, payload and height. Use that result to check a freight invoice or choose the right vehicle.' },
];

/** Outils disponibles en anglais (mêmes id que TOOL_PAGES). */
export const TOOL_PAGES_EN = [
  {
    id: 'optimiseur-chargement',
    path: '/en/truck-load-planner',
    name: '3D truck load planner',
    title: `Free 3D truck load planner: semi-trailer & container loading plan | ${SITE_NAME}`,
    description: 'Free online 3D load planner for semi-trailers and 20ft / 40ft containers: pallets and cartons, multi-drop routes, stacking, axle loads, lashing straps. No sign-up.',
    h1: '3D truck load planner',
    intro: 'Plan how your pallets and cartons fit in a semi-trailer or a shipping container, in 3D, in seconds. Free, no sign-up, your data stays in your browser.',
    features: [
      '3D loading plan for a 13.6 m semi-trailer, 20ft, 40ft and 40ft High Cube containers or custom dimensions.',
      'Multi-drop routes: the first delivery is loaded by the doors and nothing blocks an earlier stop.',
      'Stacking rules, rotation, payload, axle loads with suggested load shift, lashing straps (EN 12195-1).',
      'Automatic fleet mode: the cheapest mix of vans, rigid trucks and trailers that carries everything.',
      'Excel / CSV import from your ERP or WMS, loading-sequence export, printable loading sheet.',
      'Step-by-step loading guide on the loader’s phone via QR code, with a photo of the loaded truck at the end.',
    ],
    faq: LOAD_FAQ_EN,
    summary: 'Atelier Logistique builds a free 3D load plan for a semi-trailer (13.6 × 2.45 × 2.70 m, 24 t) or a 20ft, 40ft or 40ft High Cube container, with no sign-up. It handles multi-drop routes (first delivery by the doors), stacking, axle loads, lashing straps and loading meters used. Rule of thumb: a semi-trailer takes 33 Euro pallets or 26 1200 × 1000 pallets on the floor.',
    updated: '2026-11-30',
  },
  {
    id: 'metre-plancher',
    path: '/en/loading-meter-calculator',
    name: 'Loading meter calculator',
    title: `Free loading meter calculator (LDM) for trucks | ${SITE_NAME}`,
    description: 'Free loading meter (LDM) calculator for pallets and cartons: formula, Euro pallet = 0.4 m, stacking, share of a 13.6 m semi-trailer and 3D load plan. No sign-up.',
    h1: 'Loading meter calculator',
    intro: 'How many loading meters do your pallets and cartons take? Instant estimate, then the real 3D calculation with stacking.',
    features: [
      'Loading meters, share of a 13.6 m semi-trailer and number of trucks.',
      'Instant estimate without stacking, then a real 3D calculation with stacking, rotation and payload.',
      'Euro and 1200 × 1000 pallets, half pallets, cartons and custom sizes, Excel / CSV import.',
      '3D load plan and printable sheet with loading meters per truck.',
    ],
    sections: LDM_SECTIONS_EN,
    faq: LDM_FAQ_EN,
    summary: 'Loading meters = length × width ÷ 2.40 m. A Euro pallet (120 × 80) takes 0.4 m, a 1200 × 1000 pallet 0.5 m, a half pallet (80 × 60) 0.2 m; a full semi-trailer is 13.6 m, i.e. 33 Euro pallets. Stacking divides loading meters: two stacked Euro pallets take 0.4 m in total. Free calculator, no sign-up, on Atelier Logistique.',
    updated: '2026-11-30',
  },
  {
    id: 'pallet',
    path: '/en/palletizing-calculator',
    name: '3D pallet calculator',
    title: `Free 3D pallet calculator: palletizing plan for Euro & 1200 × 1000 pallets | ${SITE_NAME}`,
    description: 'How many cartons per pallet? Free 3D palletizing calculator: full and mixed pallets, Euro, 1200 × 1000 or custom pallets, then load the truck in one click. No sign-up.',
    h1: '3D pallet calculator',
    intro: 'Turn your cartons into optimised pallets — full and mixed — then send them to the truck load planner in one click.',
    features: [
      'Full single-SKU pallets first: best layer pattern (interlocked), alternating layers, centred load.',
      'Remainders on mixed pallets computed in 3D, never mixing two delivery stops.',
      'Tick the pallets you own (Euro, 1200 × 1000, half, US 48 × 40, custom): the best one is chosen and explained.',
      'Height and weight limits, pallet tare, stackable or not in the truck.',
      'Printable sheet, CSV export, and one-click transfer to the 3D truck load planner.',
    ],
    faq: PALLET_FAQ_EN,
    summary: 'Atelier Logistique builds a free 3D palletizing plan with no sign-up: cases per layer, number of layers, full pallets then mixed pallets per destination, and the best pallet (Euro 120 × 80, 1200 × 1000, half pallet, US 48 × 40). Example: 40 × 30 × 25 cm cartons give 8 cartons per layer on a Euro pallet. The pallets then go to the truck load planner in one click.',
    updated: '2026-11-30',
  },
];

export const toolSeoEn = (id) => TOOL_PAGES_EN.find((t) => t.id === id) ?? null;
