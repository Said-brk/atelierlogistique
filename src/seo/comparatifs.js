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
      fr: 'Alternative gratuite à Goodloading : chargement et palettisation 3D | Atelier Logistique',
      en: 'Free Goodloading alternative: 3D load planning and palletizing | Atelier Logistique',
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
      fr: 'Alternative gratuite à EasyCargo : plan de chargement 3D | Atelier Logistique',
      en: 'Free EasyCargo alternative: 3D load planner | Atelier Logistique',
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
    title: 'Comparatifs : logiciels de plan de chargement et de palettisation | Atelier Logistique',
    description: 'Goodloading, EasyCargo… Comparatifs datés et sourcés des logiciels de chargement camion et de palettisation 3D, face à Atelier Logistique, gratuit et sans compte.',
    h1: 'Comparatifs des logiciels de chargement',
    intro: 'Vous utilisez déjà un logiciel de plan de chargement, ou vous hésitez entre plusieurs ? Chaque comparatif est relevé sur les sources publiques des éditeurs, daté et sourcé.',
  },
  en: {
    path: '/en/compare',
    title: 'Comparisons: load planning and palletizing software | Atelier Logistique',
    description: 'Goodloading, EasyCargo… Dated, sourced comparisons of truck load planning and 3D palletizing software against Atelier Logistique, free with no account.',
    h1: 'Load planning software comparisons',
    intro: 'Already using a load planner, or choosing between several? Each comparison is taken from the vendors’ public sources, dated and referenced.',
  },
};

export const comparePath = (c, lang) => (lang === 'en' ? `/en/compare/${c.slug.en}` : `/comparatifs/${c.slug.fr}`);
export const competitorBySlug = (slug) => COMPETITORS.find((c) => c.slug.fr === slug || c.slug.en === slug) ?? null;
export const ROW_AL = AL;
