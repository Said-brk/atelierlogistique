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
  { q: 'Does it check axle loads and load securing?', a: 'Yes: center of gravity, axle loads (with a suggested shift if one axle is overloaded) and the number of lashing straps according to EN 12195-1.' },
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
  description: '3D truck and container load planning, 3D palletizing, loading meters: free logistics tools, no sign-up. Plus GS1 barcodes, ZPL labels, safety stock, DDMRP, Incoterms, CMR.',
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
  description: 'Palletize your cartons, load your trucks in 3D, compute loading meters, pick the cheapest carrier and audit freight invoices. Free, nothing to install, no sign-up.',
  h1: 'Palletize. Load. Pay the right price for transport.',
  intro: 'From cartons to a full truck, all the way to the carrier invoice: optimized pallets, 3D load plan, loading meters, cheapest carrier and freight invoice audit.',
};

export const LDM_FAQ_EN = [
  { q: 'What is a loading meter?', a: 'A loading meter (LDM) is one meter of trailer length across its full width (2.40 m). Carriers use it to charge for goods that take up floor space without being heavy.' },
  { q: 'How do you calculate loading meters?', a: 'Length (m) × width (m) ÷ 2.40 for each unit on the floor. Example: a Euro pallet of 1.20 × 0.80 m = 0.96 m² ÷ 2.40 = 0.4 loading meters. 20 unstacked Euro pallets: 8 loading meters.' },
  { q: 'How many loading meters for a Euro pallet, a 1200 × 1000 pallet or a half pallet?', a: 'Euro pallet 120 × 80: 0.4 m. 1200 × 1000 pallet: 0.5 m. Half pallet 80 × 60: 0.2 m. A 13.6 m semi-trailer takes 33 Euro pallets or 26 1200 × 1000 pallets on the floor.' },
  { q: 'Does stacking reduce loading meters?', a: 'Yes. Two stacked pallets use the floor space of one: 0.2 m each instead of 0.4 m for Euro pallets. The 3D calculation takes allowed stacking, height and weight into account.' },
  { q: 'How do carriers charge by loading meter?', a: 'Usually on the higher of the actual weight and a chargeable weight derived from loading meters (for example 1,750 kg per loading meter). That is why a light but bulky load can be expensive.' },
  { q: 'Is the calculator free?', a: 'Yes, free and with no sign-up. Everything runs in your browser.' },
];

export const LDM_SECTIONS_EN = [
  { h: 'Loading meter formula', p: 'Loading meters = length × width ÷ 2.40, summed over every unit standing on the floor. A semi-trailer is 2.40 m wide inside, so one loading meter equals 2.40 m² of floor. Units stacked on another one do not count.' },
  { h: 'Reference values', p: 'Euro pallet 120 × 80: 0.4 m · 1200 × 1000 pallet: 0.5 m · Half pallet 80 × 60: 0.2 m · Full semi-trailer: 13.6 m (33 Euro or 26 1200 × 1000 pallets) · 7.3 m rigid truck: 18 Euro pallets.' },
  { h: 'Estimate or real calculation?', p: 'The instant estimate assumes nothing is stacked. The 3D calculation actually places the units in the vehicle: stacking, rotation, payload and height. Use that result to check a freight invoice or choose the right vehicle.' },
];

export const FREIGHT_FAQ_EN = [
  { q: 'What is NMFC freight class?', a: 'In the US, LTL freight is priced by a freight class from 50 to 400 set by the National Motor Freight Classification (NMFC). The higher the class, the higher the rate per hundredweight. For most commodities, class now depends on shipment density.' },
  { q: 'How do you calculate freight density?', a: 'Density (pcf) = total weight in pounds ÷ total cubic feet. Cubic feet of a unit = length × width × height in inches ÷ 1,728, pallet included. Example: a 48 × 40 × 48 in pallet weighing 500 lb = 53.3 ft³, so 9.4 pcf and class 100.' },
  { q: 'What changed in July 2025?', a: 'Since July 19, 2025 (NMFC Docket 2025-1), the density scale has 13 subprovisions instead of 11, adding class 55 (35 to under 50 pcf) and class 50 (50 pcf and over), and about 2,000 items are classed on density alone.' },
  { q: 'What is a linear foot?', a: 'One foot of trailer length across the full width. 48 × 40 pallets loaded straight, two side by side, take 4 linear feet per row: 26 pallets fill a 53 ft trailer.' },
  { q: 'What is the cubic capacity rule?', a: 'Many LTL carriers stop rating by class when a shipment takes 750 cubic feet or more at under 6 pounds per cubic foot: they charge by volume or on a minimum weight. Thresholds vary by carrier.' },
  { q: 'Is the calculator free?', a: 'Yes, free with no sign-up, and it runs in your browser. The class shown comes from the density scale: check your commodity’s NMFC item number.' },
];

export const CONTAINER_FAQ_EN = [
  { q: 'How many pallets fit in a 20ft or 40ft container?', a: 'On the floor, single tier: 11 Euro pallets (1200 × 800) or 9 pallets of 1200 × 1000 or US 48 × 40 in a 20ft; 25 Euro pallets, 22 pallets of 1200 × 1000 or 20 US 48 × 40 pallets in a 40ft or 40ft High Cube. The High Cube has the same floor but 30 cm (1 ft) more height.' },
  { q: 'Can you double stack pallets in a 40ft container?', a: 'Yes, if the pallets are stackable and two of them fit in the inside height: 2.39 m (94 in) in a standard 40ft, so about 1.19 m (47 in) per pallet including the deck, and 2.69 m (106 in) in a 40ft High Cube, about 1.34 m (53 in). You then double the pallet count, within the payload.' },
  { q: 'What is the maximum weight in a container?', a: 'About 28 t (61,700 lb) payload for a 20ft and 26.5 t (58,400 lb) for a 40ft or 40ft HC (typical values, see the container’s CSC plate). Road limits for the inland leg are often lower: in the US, about 44,000 lb of cargo in a 40ft on a standard chassis. Check with your forwarder.' },
  { q: '20ft or 40ft: which container should I choose?', a: 'A 40ft offers twice the volume (67 m³ / 2,390 ft³ vs 33 m³ / 1,170 ft³) for a similar payload. Heavy, dense goods (metal, tiles, liquids) often go in a 20ft, which reaches its weight limit before it is full. Light or bulky goods go in a 40ft or 40ft High Cube.' },
  { q: 'Pallets or floor-loaded cartons in a container?', a: 'Floor loading cartons without pallets fills the container better (often 15 to 25 % more cartons) but takes longer to load and unload. Pallets speed up handling and protect the goods. The calculator handles both: enter pallets, cartons, or a mix.' },
  { q: 'Is the container load calculator free?', a: 'Yes, free with no sign-up. It runs in your browser.' },
];

export const CONTAINER_SECTIONS_EN = [
  { h: 'Shipping container inside dimensions', p: '20ft container: 5.90 × 2.35 × 2.39 m (19 ft 4 in × 7 ft 8 in × 7 ft 10 in), about 33 m³ (1,170 ft³), 28 t payload. 40ft container: 12.03 × 2.35 × 2.39 m (39 ft 6 in × 7 ft 8 in × 7 ft 10 in), about 67 m³ (2,390 ft³), 26.5 t. 40ft High Cube: 12.03 × 2.35 × 2.69 m (8 ft 10 in high), about 76 m³ (2,690 ft³), 26.5 t. Typical values: they vary slightly by carrier.' },
  { h: 'How to plan a container load', p: 'List your pallets and cartons (dimensions, weight, quantity), say what can be stacked or turned, then pick the container. The calculator places units from the front wall to the doors, within the height, payload and stacking rules, and shows volume and weight utilization. If everything does not fit, compare with a bigger container in one click.' },
  { h: 'Tips to load a container', p: 'Put heavy units on the floor and spread along the length, lighter ones on top. Fill voids (dunnage bags, timber) so the load cannot shift at sea. Keep some headroom for forklift handling. For the same floor count, a High Cube often lets you double stack pallets that do not fit twice in a standard 40ft.' },
];

export const SSCC_FAQ_EN = [
  { q: 'What is an SSCC?', a: 'The SSCC (Serial Shipping Container Code) is the unique 18-digit number that identifies a logistic unit: a pallet, a case, a container. It is made of an extension digit, the GS1 Company Prefix, a serial reference and a check digit, and is encoded in GS1-128 after Application Identifier (00).' },
  { q: 'Do I need a GS1 Company Prefix to create SSCCs?', a: 'Yes. An SSCC is globally unique because it starts with the company prefix assigned by GS1 (GS1 US in the United States). Without a prefix, the tool prints an internal Code 128 ID: useful in-house, but it is not an SSCC.' },
  { q: 'How is the SSCC check digit calculated?', a: 'Multiply the first 17 digits alternately by 3 and 1 starting from the right, add them up, and the check digit is what is needed to reach the next multiple of ten. Example: 3 7612345 000001234 gives check digit 7, so SSCC 376123450000012347. The calculator on this page does it for you.' },
  { q: 'What goes on a GS1 pallet label?', a: 'The SSCC is mandatory and always in the bottom barcode. For a homogeneous pallet, add the GTIN of the cases (AI 02) and the case count (AI 37), then as needed the batch (AI 10), date (AI 15 or 17), gross weight (AI 3301 in kg or 3401 in lb), purchase order (AI 400) and ship-to location (AI 410 or 420). A mixed pallet only carries the SSCC.' },
  { q: 'What label size and where to place it?', a: 'A6 (105 × 148 mm, about 4 × 6 in) or A5 (148 × 210 mm), two identical labels on two adjacent sides of the pallet, barcodes 400 to 800 mm (16 to 32 in) above the floor and at least 50 mm (2 in) from the edge. Bars must be at least 32 mm (1.25 in) tall.' },
  { q: 'Can I print on a Zebra printer?', a: 'Yes: download the ZPL file (203 or 300 dpi) and send it to the printer, or check it first in the ZPL Viewer. On an office printer, use “Print / PDF” in A6 or A5 at 100 % scale.' },
];

export const SSCC_SECTIONS_EN = [
  { h: 'SSCC structure', p: 'An SSCC has 18 digits: the extension digit (0 to 9, free, to extend numbering capacity), the GS1 Company Prefix (6 to 12 digits), the serial reference chosen by the company and the calculated check digit. A number must never be reused for another pallet for at least one year: the tool remembers the last number printed with your prefix.' },
  { h: 'The GS1 logistic label', p: 'The label reads top to bottom: transport (ship from, ship to), human-readable content (SSCC, item, case count, batch, dates, weight), then the GS1-128 barcodes, the SSCC always last. Each barcode holds at most 48 characters; the tool spreads the data over several barcodes when needed and checks every value (check digits, lengths, allowed characters).' },
];

/** Outils disponibles en anglais (mêmes id que TOOL_PAGES). */
export const TOOL_PAGES_EN = [
  {
    id: 'etiquette-palette-sscc',
    path: '/en/sscc-pallet-label-generator',
    name: 'SSCC pallet label generator',
    title: `Free SSCC Pallet Label Generator (GS1-128): 4×6 / A6 PDF & ZPL | ${SITE_NAME}`,
    description: 'Create GS1 logistic labels for free: SSCC with check digit, GTIN, case count, batch, best-before date, weight, ship-to. A6 / A5 PDF and ZPL for Zebra printers. No sign-up.',
    h1: 'SSCC pallet label generator (GS1-128)',
    intro: 'Print-ready GS1 logistic labels: SSCC, content, batch, weight, ship-to. A6 or A5 PDF, ZPL for Zebra printers.',
    features: [
      'SSCCs built from your GS1 Company Prefix, check digit calculated, numbering remembered between prints.',
      'GS1-128 content: GTIN (AI 02), case count (37), batch (10), best before / use by (15 / 17), gross weight (3301 kg / 3401 lb), PO (400), ship-to (410 / 420).',
      'A6 or A5 PDF with several copies, 203 / 300 dpi ZPL file for Zebra printers, CSV list of SSCCs.',
      'SSCC check digit calculator and GS1 validation of every value.',
    ],
    sections: SSCC_SECTIONS_EN,
    faq: SSCC_FAQ_EN,
    summary: 'The SSCC is the 18-digit GS1 number that identifies a pallet: extension digit + GS1 Company Prefix + serial reference + check digit (modulo 10). It is encoded in GS1-128 after AI (00), always in the bottom barcode of the logistic label, A6 or A5 size, placed on two adjacent sides 400 to 800 mm above the floor. Free generator (PDF and ZPL) on Atelier Logistique.',
    updated: '2026-12-10',
  },
  {
    id: 'plan-chargement-conteneur',
    path: '/en/container-load-calculator',
    name: 'Container load calculator',
    title: `Free 3D Container Load Calculator: 20ft, 40ft & 40ft High Cube | ${SITE_NAME}`,
    description: 'Free 3D container load calculator: plan pallets and cartons in a 20ft, 40ft or 40ft High Cube container, with stacking, payload and fill rate. No sign-up.',
    h1: 'Container load calculator 3D',
    intro: 'How many pallets and cartons fit in your container? Pick a 20ft, 40ft or 40ft HC and get the 3D load plan.',
    features: [
      '3D load plan for a 20ft, 40ft or 40ft High Cube container, or custom dimensions.',
      'Mixed pallets and cartons, stacking, rotation, maximum weight and payload.',
      'Volume and weight utilization, compare 20ft / 40ft / 40ft HC in one click.',
      'Excel / CSV packing list import, printable loading sheet.',
    ],
    sections: CONTAINER_SECTIONS_EN,
    faq: CONTAINER_FAQ_EN,
    summary: '20ft container: 5.90 × 2.35 × 2.39 m, 33 m³ (1,170 ft³), 11 Euro pallets or 9 US 48 × 40 pallets on the floor. 40ft container: 12.03 × 2.35 × 2.39 m, 67 m³ (2,390 ft³), 25 Euro pallets or 20 US 48 × 40 pallets. 40ft High Cube: same floor, 2.69 m (8 ft 10 in) high, 76 m³. Double stacking doubles the count when height and payload (26.5 to 28 t) allow. Free 3D calculator on Atelier Logistique.',
    updated: '2026-12-08',
  },
  {
    id: 'classe-fret',
    path: '/en/freight-class-calculator',
    name: 'Freight class & linear feet calculator',
    title: `Freight Class Calculator (NMFC 2025 density scale) & Linear Feet | ${SITE_NAME}`,
    description: 'Free freight class calculator: density in pcf, NMFC class on the 13-subprovision density scale (July 2025), linear feet in a 53 ft trailer and cubic capacity check. No sign-up.',
    h1: 'Freight class (NMFC) & linear feet calculator',
    intro: 'Density, freight class and trailer length of your LTL shipment, based on the 13-tier NMFC density scale in effect since July 2025.',
    features: [
      'Density in pounds per cubic foot and freight class on the 13-tier NMFC density scale (class 50 to 400).',
      'Linear feet in a 53 ft trailer, stackable or not, loaded straight or turned.',
      'Alerts: cubic capacity rule (750 ft³ under 6 pcf), linear foot rule, volume LTL quote.',
      'Inches and pounds, or centimeters and kilograms.',
    ],
    faq: FREIGHT_FAQ_EN,
    summary: 'Freight class: density = weight (lb) ÷ cubic feet, cubic feet = L × W × H in inches ÷ 1,728. Since July 2025 the NMFC density scale has 13 tiers: under 1 pcf = class 400, 6–8 pcf = class 125, 8–10 = class 100, 15–22.5 = class 70, 50 pcf and over = class 50. 48 × 40 pallets take 4 linear feet per pair; 26 pallets fill a 53 ft trailer. Free calculator on Atelier Logistique.',
    updated: '2026-12-03',
  },
  {
    id: 'optimiseur-chargement',
    path: '/en/truck-load-planner',
    name: '3D truck load planner',
    title: `Free 3D Truck Loading Calculator & Load Planner (trailers, containers) | ${SITE_NAME}`,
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
    title: `Loading Meter Calculator (LDM): Free Online Tool + Formula | ${SITE_NAME}`,
    description: 'Free loading meter (LDM) calculator for pallets and cartons: formula, Euro pallet = 0.4 m, stacking, share of a 13.6 m semi-trailer and 3D load plan. No sign-up.',
    h1: 'Loading meter calculator',
    intro: 'Loading meters = length × width ÷ 2.40 (Euro pallet = 0.4 LDM, full semi-trailer = 13.6 LDM). Instant estimate, then the real 3D calculation with stacking.',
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
    title: `Free 3D Pallet Calculator & Palletizing Software (48 × 40, Euro pallets) | ${SITE_NAME}`,
    description: 'How many cartons per pallet? Free 3D palletizing calculator: full and mixed pallets, Euro, 1200 × 1000 or custom pallets, then load the truck in one click. No sign-up.',
    h1: '3D pallet calculator',
    intro: 'Turn your cartons into optimized pallets — full and mixed — then send them to the truck load planner in one click.',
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
