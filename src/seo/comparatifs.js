// Comparatifs « alternative à … » : une seule source pour les pages React et le pré-rendu (Google).
// Chaque ligne concurrente est relevée sur une source publique, datée et citée (publicité comparative :
// informations exactes, vérifiables, sans dénigrement). À revérifier avant chaque mise à jour de VERIFIED.
// Fichier sans JSX ni dépendance : importable depuis Node.

export const VERIFIED = { fr: '29 novembre 2026', en: 'November 29, 2026', iso: '2026-11-29' };

/** Valeurs d'une case : yes / no / partial / unknown, avec un court texte. */
const Y = (fr, en) => ({ v: 'yes', fr, en });
const N = (fr, en) => ({ v: 'no', fr, en });
const P = (fr, en) => ({ v: 'partial', fr, en });
const U = { v: 'unknown', fr: 'Non annoncé', en: 'Not stated' };

/** Colonne Atelier Logistique (fonctions réellement en ligne). */
const AL = {
  price: Y('Gratuit', 'Free'),
  signup: Y('Non : outils en ligne sans compte', 'No: online tools need no account'),
  custom: Y('Oui', 'Yes'),
  pallet: Y('Oui : palettes complètes et mixtes en 3D', 'Yes: full and mixed pallets in 3D'),
  multistop: Y('Oui : dernier livré chargé au fond', 'Yes: last drop loaded at the front'),
  axle: Y('Oui, avec décalage proposé si un essieu est en surcharge', 'Yes, with a suggested shift if an axle is overloaded'),
  lashing: Y('Oui : nombre de sangles (EN 12195-1)', 'Yes: number of straps (EN 12195-1)'),
  fleet: Y('Oui : combinaison de véhicules la moins chère', 'Yes: cheapest combination of vehicles'),
  dock: Y('QR code cariste, plan pas à pas, confirmation avec photos', 'Loader QR code, step-by-step plan, confirmation with photos'),
  cost: Y('Grilles transporteurs, transporteur le moins cher, contrôle des factures', 'Carrier rate tables, cheapest carrier, invoice audit'),
  import: Y('Excel / CSV (ERP, WMS) et API', 'Excel / CSV (ERP, WMS) and API'),
  lang: Y('Français, anglais ; unités métriques ou US', 'French, English; metric or US units'),
};

export const ROWS = [
  { k: 'price', fr: 'Prix', en: 'Price' },
  { k: 'signup', fr: 'Inscription obligatoire', en: 'Sign-up required' },
  { k: 'custom', fr: 'Dimensions de marchandises personnalisées', en: 'Custom cargo dimensions' },
  { k: 'pallet', fr: 'Palettisation', en: 'Palletizing' },
  { k: 'multistop', fr: 'Tournées multi-arrêts', en: 'Multi-drop routes' },
  { k: 'axle', fr: 'Charge à l’essieu', en: 'Axle loads' },
  { k: 'lashing', fr: 'Calcul des sangles d’arrimage', en: 'Lashing strap calculation' },
  { k: 'fleet', fr: 'Choix automatique des véhicules', en: 'Automatic vehicle selection' },
  { k: 'dock', fr: 'Au quai', en: 'At the dock' },
  { k: 'cost', fr: 'Coût transport et factures', en: 'Freight cost and invoices' },
  { k: 'import', fr: 'Import des données', en: 'Data import' },
  { k: 'lang', fr: 'Langues et unités', en: 'Languages and units' },
];

export const COMPETITORS = [
  {
    id: 'goodloading',
    name: 'Goodloading',
    slug: { fr: 'alternative-goodloading', en: 'goodloading-alternative' },
    title: {
      fr: 'Alternative gratuite à Goodloading : chargement 3D sans inscription | Atelier Logistique',
      en: 'Free Goodloading Alternative: 3D Load Planner, No Sign-up | Atelier Logistique',
    },
    description: {
      fr: 'Goodloading ou Atelier Logistique ? Comparatif daté et sourcé : version gratuite, inscription, palettisation, charge à l’essieu, tournées. Atelier Logistique est gratuit et sans compte.',
      en: 'Goodloading or Atelier Logistique? Dated, sourced comparison: free version, sign-up, palletizing, axle loads, multi-drop. Atelier Logistique is free with no account.',
    },
    h1: { fr: 'Alternative gratuite à Goodloading', en: 'A free alternative to Goodloading' },
    intro: {
      fr: 'Goodloading est un planificateur de chargement reconnu, proposé en version gratuite et en version PRO payante. Si vous cherchez à faire la même chose sans compte, avec des dimensions libres et la palettisation incluses, voici ce qui change avec Atelier Logistique.',
      en: 'Goodloading is a well-known load planner, offered as a free version and a paid PRO version. If you want to do the same with no account, with custom dimensions and palletizing included, here is what changes with Atelier Logistique.',
    },
    // Deux colonnes concurrentes : version gratuite et version PRO.
    columns: [
      { fr: 'Goodloading gratuit', en: 'Goodloading free' },
      { fr: 'Goodloading PRO', en: 'Goodloading PRO' },
    ],
    cells: {
      price: [Y('Gratuit (version démo)', 'Free (demo version)'), P('Payant : environ 28 € par mois pour 1 utilisateur [3]', 'Paid: about €28 a month for 1 user [3]')],
      signup: [N('Oui [1]', 'Yes [1]'), N('Oui [1]', 'Yes [1]')],
      custom: [N('Non : dimensions par défaut [2]', 'No: default dimensions only [2]'), Y('Oui [2]', 'Yes [2]')],
      pallet: [N('Non [2]', 'No [2]'), Y('Oui [2]', 'Yes [2]')],
      multistop: [U, Y('Oui : plusieurs points de chargement et de déchargement [3]', 'Yes: several loading and unloading points [3]')],
      axle: [N('Non [2]', 'No [2]'), Y('Oui, avec poids total et centre de gravité [3]', 'Yes, with gross weight and center of gravity [3]')],
      lashing: [U, U],
      fleet: [P('Suggère un véhicule plus adapté [4]', 'Suggests a better-suited vehicle [4]'), P('Suggère un véhicule plus adapté [4]', 'Suggests a better-suited vehicle [4]')],
      dock: [N('Pas de partage de projet [2]', 'No project sharing [2]'), Y('Lien ou PDF avec animation de chargement [3]', 'Link or PDF with loading animation [3]')],
      cost: [U, U],
      import: [U, U],
      lang: [U, U],
    },
    sources: [
      { n: 1, label: 'Goodloading : « Why use container loading software? » (inscription requise pour les deux versions)', href: 'https://www.goodloading.com/en/blog/containers/why-use-container-loading-software/' },
      { n: 2, label: 'Goodloading : FAQ, différences entre freemium et PRO', href: 'https://www.goodloading.com/en/faq/' },
      { n: 3, label: 'Truck Packer : « Best Truck Load Planning Software in 2026 » (prix et fonctions PRO, source tierce)', href: 'https://www.truckpacker.com/newsletter/best-load-planning-software-in-2026-6-tools-picked-by-what-you-re-loading' },
      { n: 4, label: 'Goodloading : page d’accueil', href: 'https://www.goodloading.com/en/' },
    ],
    faq: {
      fr: [
        { q: 'Existe-t-il une alternative gratuite à Goodloading ?', a: 'Oui. Avec Atelier Logistique, le chargement 3D et la palettisation 3D sont gratuits, sans compte, avec vos propres dimensions. Dans la version gratuite de Goodloading, les dimensions personnalisées et la palettisation sont réservées à la version PRO (FAQ Goodloading, vérifiée le 29 novembre 2026).' },
        { q: 'Faut-il créer un compte ?', a: 'Non pour les outils en ligne. Un espace gratuit (pendant la phase pilote) permet en plus d’enregistrer les chargements, les transporteurs et de travailler en équipe.' },
        { q: 'Puis-je charger un camion pour plusieurs livraisons ?', a: 'Oui. Donnez un numéro d’arrêt à chaque ligne : le dernier arrêt est chargé au fond, le premier près des portes, sans qu’une livraison n’en bloque une autre.' },
        { q: 'Atelier Logistique calcule-t-il le coût du transport ?', a: 'Oui, dans l’espace : mètres plancher, poids taxable, grilles de vos transporteurs par zones et tranches, transporteur le moins cher et contrôle des factures.' },
      ],
      en: [
        { q: 'Is there a free alternative to Goodloading?', a: 'Yes. With Atelier Logistique, 3D load planning and 3D palletizing are free, with no account and your own dimensions. In Goodloading’s free version, custom dimensions and palletizing are PRO-only (Goodloading FAQ, checked on November 29, 2026).' },
        { q: 'Do I need an account?', a: 'Not for the online tools. A free workspace (during the pilot phase) also lets you save loads and carriers and work as a team.' },
        { q: 'Can I load a truck for several drops?', a: 'Yes. Give each line a stop number: the last stop is loaded at the front, the first by the doors, and no drop blocks another.' },
        { q: 'Does Atelier Logistique compute freight costs?', a: 'Yes, in the workspace: loading meters, chargeable weight, your carriers’ zone and bracket rate tables, cheapest carrier and invoice audit.' },
      ],
    },
  },
  {
    id: 'easycargo',
    name: 'EasyCargo',
    slug: { fr: 'alternative-easycargo', en: 'easycargo-alternative' },
    title: {
      fr: 'Alternative gratuite à EasyCargo : plan de chargement 3D sans compte | Atelier Logistique',
      en: 'Free EasyCargo Alternative: 3D Load Planner, No Account | Atelier Logistique',
    },
    description: {
      fr: 'EasyCargo ou Atelier Logistique ? Comparatif daté et sourcé : prix, essai, groupes de priorité, charge à l’essieu, palettisation, coûts transport. Atelier Logistique est gratuit et sans compte.',
      en: 'EasyCargo or Atelier Logistique? Dated, sourced comparison: price, trial, priority groups, axle loads, palletizing, freight costs. Atelier Logistique is free with no account.',
    },
    h1: { fr: 'Alternative gratuite à EasyCargo', en: 'A free alternative to EasyCargo' },
    intro: {
      fr: 'EasyCargo est un planificateur de chargement complet, payant après un essai de 10 jours. Si vous préférez un outil gratuit, qui palettise aussi vos cartons et calcule le coût du transport, voici les différences avec Atelier Logistique.',
      en: 'EasyCargo is a full-featured load planner, paid after a 10-day trial. If you prefer a free tool that also palletizes your cartons and computes freight costs, here are the differences with Atelier Logistique.',
    },
    columns: [{ fr: 'EasyCargo', en: 'EasyCargo' }],
    cells: {
      price: [P('Essai de 10 jours, puis 9,70 $ le ticket de 24 h, 79 $ par mois ou 799 $ par an (HT) [1]', '10-day trial, then $9.70 per 24-hour ticket, $79 a month or $799 a year (excl. VAT) [1]')],
      signup: [U],
      custom: [Y('Oui [1]', 'Yes [1]')],
      pallet: [U],
      multistop: [Y('Oui : groupes de priorité par destination [1]', 'Yes: priority groups by destination [1]')],
      axle: [Y('Oui : répartition du poids sur les essieux [2]', 'Yes: weight distribution on axles [2]')],
      lashing: [U],
      fleet: [U],
      dock: [Y('Rapport de chargement pas à pas, partage en ligne [1]', 'Step-by-step load report, online sharing [1]')],
      cost: [U],
      import: [Y('Import Excel, transfert depuis SAP [3]', 'Excel import, transfer from SAP [3]')],
      lang: [Y('14 langues ; unités métriques et impériales [4]', '14 languages; metric and imperial units [4]')],
    },
    sources: [
      { n: 1, label: 'EasyCargo : page d’accueil (tarifs et fonctions)', href: 'https://www.easycargo3d.com/en/' },
      { n: 2, label: 'Capterra : fiche EasyCargo', href: 'https://www.capterra.com/p/198288/EasyCargo/' },
      { n: 3, label: 'Solevant : fiche EasyCargo', href: 'https://solevant.com/software/easycargo' },
      { n: 4, label: 'ContainerMath : « Best Container Loading Software » (source tierce)', href: 'https://containermath.com/blog/best-container-loading-software' },
    ],
    faq: {
      fr: [
        { q: 'Existe-t-il une alternative gratuite à EasyCargo ?', a: 'Oui. Atelier Logistique calcule gratuitement le plan de chargement 3D d’un camion ou d’un conteneur, sans compte et sans limite de durée. EasyCargo propose un essai de 10 jours, puis une licence payante (tarifs relevés le 29 novembre 2026).' },
        { q: 'Les tournées à plusieurs livraisons sont-elles gérées ?', a: 'Oui. Chaque ligne reçoit un numéro d’arrêt ; le plan respecte l’ordre de livraison, avec le contrôle des charges à l’essieu.' },
        { q: 'Peut-on palettiser avant de charger ?', a: 'Oui : la palettisation 3D construit les palettes (complètes et mixtes), puis les envoie en un clic vers l’optimiseur de chargement.' },
        { q: 'Mes données sont-elles envoyées sur un serveur ?', a: 'Pas avec les outils en ligne : le calcul se fait dans votre navigateur. L’espace (facultatif) enregistre vos chargements pour votre équipe.' },
      ],
      en: [
        { q: 'Is there a free alternative to EasyCargo?', a: 'Yes. Atelier Logistique computes 3D truck and container load plans for free, with no account and no time limit. EasyCargo offers a 10-day trial, then a paid licence (prices checked on November 29, 2026).' },
        { q: 'Are multi-drop routes supported?', a: 'Yes. Each line gets a stop number; the plan follows the delivery order and checks axle loads.' },
        { q: 'Can I palletize before loading?', a: 'Yes: the 3D pallet calculator builds full and mixed pallets, then sends them to the load planner in one click.' },
        { q: 'Is my data sent to a server?', a: 'Not with the online tools: the calculation runs in your browser. The optional workspace saves your loads for your team.' },
      ],
    },
  },
];

export const COMPARE_HUB = {
  fr: {
    path: '/comparatifs',
    title: 'Meilleurs logiciels de plan de chargement 2026 : gratuits et payants comparés | Atelier Logistique',
    description: 'Goodloading, EasyCargo, CargoWiz, packVol, SeaRates : prix, essai gratuit, web ou Windows, palettisation. Comparatif daté et sourcé des logiciels de chargement camion et conteneur.',
    h1: 'Meilleurs logiciels de plan de chargement en 2026',
    intro: 'Logiciel de chargement camion ou conteneur gratuit ou payant, en ligne ou à installer : voici les principaux outils du marché, relevés sur les sources publiques des éditeurs, datés et sourcés. Les comparatifs détaillés suivent le tableau.',
    tableH: 'Les logiciels de plan de chargement en un coup d’œil',
    detailH: 'Comparatifs détaillés',
  },
  en: {
    path: '/en/compare',
    title: 'Best Load Planning Software in 2026: Free and Paid Tools Compared | Atelier Logistique',
    description: 'Goodloading, EasyCargo, CargoWiz, packVol, SeaRates: price, free trial, web or Windows, palletizing. Dated, sourced comparison of truck and container load planning software.',
    h1: 'Best load planning software in 2026',
    intro: 'Free or paid, online or installed truck and container load planners: the main tools on the market, taken from the vendors’ public sources, dated and referenced. Detailed comparisons follow the table.',
    tableH: 'Load planning software at a glance',
    detailH: 'Detailed comparisons',
  },
};

/** Tableau du hub « meilleurs logiciels » : une ligne par outil, chaque valeur sourcée (n° = ROUNDUP_SOURCES). */
export const ROUNDUP_COLS = [
  { k: 'type', fr: 'Type', en: 'Type' },
  { k: 'price', fr: 'Prix', en: 'Price' },
  { k: 'trial', fr: 'Gratuit / essai', en: 'Free / trial' },
  { k: 'pallet', fr: 'Palettisation', en: 'Palletizing' },
];
export const ROUNDUP = [
  { name: 'Atelier Logistique', self: true,
    type: { fr: 'En ligne (navigateur)', en: 'Online (browser)' },
    price: { fr: 'Gratuit', en: 'Free' },
    trial: { fr: 'Gratuit, sans compte ni limite de durée', en: 'Free, no account, no time limit' },
    pallet: { fr: 'Oui : palettes complètes et mixtes en 3D', en: 'Yes: full and mixed pallets in 3D' } },
  { name: 'Goodloading', compare: 'goodloading',
    type: { fr: 'En ligne', en: 'Online' },
    price: { fr: 'PRO : environ 28 € par mois pour 1 utilisateur [1]', en: 'PRO: about €28 a month for 1 user [1]' },
    trial: { fr: 'Version gratuite limitée (dimensions par défaut) [2]', en: 'Limited free version (default dimensions) [2]' },
    pallet: { fr: 'Version PRO [2]', en: 'PRO version [2]' } },
  { name: 'EasyCargo', compare: 'easycargo',
    type: { fr: 'En ligne', en: 'Online' },
    price: { fr: '9,70 $ le ticket de 24 h, 79 $ par mois ou 799 $ par an (HT) [3]', en: '$9.70 per 24-hour ticket, $79 a month or $799 a year (excl. VAT) [3]' },
    trial: { fr: 'Essai de 10 jours [3]', en: '10-day trial [3]' },
    pallet: { fr: 'Non annoncé', en: 'Not stated' } },
  { name: 'CargoWiz',
    type: { fr: 'Logiciel à télécharger [5]', en: 'Downloadable software [5]' },
    price: { fr: 'Licence à partir de 747 $ (paiement unique) [4]', en: 'Licence from $747 (one-time payment) [4]' },
    trial: { fr: 'Essai complet de 30 jours [5]', en: 'Full 30-day trial [5]' },
    pallet: { fr: 'Oui : conteneurs, camions et palettes [5]', en: 'Yes: containers, trucks and pallets [5]' } },
  { name: 'packVol',
    type: { fr: 'Logiciel Windows [6]', en: 'Windows software [6]' },
    price: { fr: 'Environ 1 008 $ (source tierce) [7]', en: 'About $1,008 (third-party source) [7]' },
    trial: { fr: 'Essai gratuit de 30 jours [7]', en: '30-day free trial [7]' },
    pallet: { fr: 'Oui : palettes, camions, conteneurs, wagons [6]', en: 'Yes: pallets, trucks, containers, rail cars [6]' } },
  { name: 'SeaRates Load Calculator',
    type: { fr: 'En ligne, API et marque blanche [8]', en: 'Online, API and white label [8]' },
    price: { fr: 'Fonctions premium et intégration sur devis [9]', en: 'Premium features and integration on quote [9]' },
    trial: { fr: 'Premium offert pendant une expédition réservée chez SeaRates [10]', en: 'Premium free while a shipment booked with SeaRates is in transit [10]' },
    pallet: { fr: 'Option palettisation [10]', en: 'Palletizing option [10]' } },
];
export const ROUNDUP_SOURCES = [
  { n: 1, label: 'Truck Packer : « Best Truck Load Planning Software in 2026 » (source tierce)', href: 'https://www.truckpacker.com/newsletter/best-load-planning-software-in-2026-6-tools-picked-by-what-you-re-loading' },
  { n: 2, label: 'Goodloading : FAQ, différences entre freemium et PRO', href: 'https://www.goodloading.com/en/faq/' },
  { n: 3, label: 'EasyCargo : page d’accueil (tarifs)', href: 'https://www.easycargo3d.com/en/' },
  { n: 4, label: 'Capterra : fiche CargoWiz (prix de départ)', href: 'https://www.capterra.com/p/67409/CargoWiz/' },
  { n: 5, label: 'TrustRadius : fiche CargoWiz (essai de 30 jours, d’après l’éditeur)', href: 'https://www.trustradius.com/products/cargowiz/details' },
  { n: 6, label: 'Slashdot : fiche packVol', href: 'https://slashdot.org/software/p/packVol' },
  { n: 7, label: 'EasyCargo (concurrent) : comparatif des prix et des essais, mis à jour en janvier 2026', href: 'https://www.easycargo3d.com/fr/blog/which-is-the-best-load-planning-application-part-3-4-pricing-and-trial-version/' },
  { n: 8, label: 'SeaRates : à propos du Load Calculator', href: 'https://searates.com/reference/load-calc-about' },
  { n: 9, label: 'SeaRates : blog, capacités du Load Calculator', href: 'https://www.searates.com/blog/post/discover-load-calculator-capabilities-for-your-logistics' },
  { n: 10, label: 'SeaRates : présentation du Load Calculator', href: 'https://www.searates.com/services/load-calc-about/' },
];
export const ROUNDUP_VERIFIED = { fr: '17 décembre 2026', en: 'December 17, 2026', iso: '2026-12-17' };

export const comparePath = (c, lang) => (lang === 'en' ? `/en/compare/${c.slug.en}` : `/comparatifs/${c.slug.fr}`);
export const competitorBySlug = (slug) => COMPETITORS.find((c) => c.slug.fr === slug || c.slug.en === slug) ?? null;
export const ROW_AL = AL;
