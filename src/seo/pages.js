// Données SEO du site : une seule source pour
//  - le pré-rendu HTML au build (scripts/prerender.mjs) : titre, description, contenu lisible par Google ;
//  - les pages React (titre de l'onglet, FAQ affichée) ;
//  - le sitemap.
// Fichier sans JSX ni dépendance : importable depuis Node.
// Règle : tout texte pré-rendu doit aussi être visible dans la page React (pas de contenu caché).

export const SITE = 'https://atelierlogistique.com';
export const SITE_NAME = 'Atelier Logistique';

export const OPTIMIZER_FAQ = [
  { q: 'L’outil est-il gratuit et sans compte ?', a: 'Oui. L’optimiseur fonctionne entièrement dans votre navigateur, sans inscription. Vos données ne sont ni enregistrées ni transmises à un service externe.' },
  { q: 'Quelles marchandises puis-je charger ?', a: 'Des cartons, colis ou palettes de forme rectangulaire. Vous indiquez pour chaque référence ses dimensions, son poids, sa quantité, si la rotation est autorisée et son empilage : libre, dessus uniquement (rien par-dessus), au sol, ou au sol sans rien dessus. Le camion est chargé par murs, de la cabine vers les portes, pour que chaque colis reste accessible.' },
  { q: 'Quels véhicules et conteneurs sont pris en charge ?', a: 'Une semi-remorque standard, les conteneurs maritimes 20 pieds, 40 pieds et 40 pieds High Cube, ainsi que des dimensions personnalisées.' },
  { q: 'Comment est calculé le plan de chargement ?', a: 'Un moteur de bin packing 3D place les unités une à une en respectant les parois, le poids maximal, les rotations autorisées, l’empilabilité et la stabilité (chaque objet est supporté). Plusieurs ordres de placement sont testés et le meilleur résultat est conservé.' },
  { q: 'Puis-je préparer un camion pour plusieurs livraisons (tournée) ?', a: 'Oui. Indiquez pour chaque référence son numéro d’arrêt (1 = livré en premier) et, si vous le souhaitez, la destination. Le dernier arrêt est chargé au fond, le premier côté portes, et aucun colis d’un arrêt ultérieur ne bloque l’accès à un arrêt précédent. Si tout ne rentre pas, vous choisissez de retirer un arrêt entier ou seulement les colis en excès.' },
  { q: 'Le taux de remplissage de 100 % est-il atteignable ?', a: 'Rarement. Un taux volumétrique ne signifie pas que l’espace restant est exploitable d’un seul tenant. L’objectif est un chargement dense, stable et réaliste à préparer.' },
];

export const PALLET_FAQ = [
  { q: 'Combien de cartons tiennent sur une palette EUR ?', a: 'On multiplie le nombre de cartons par couche par le nombre de couches. Exemple : des cartons de 40 × 30 × 25 cm sur une palette EUR 120 × 80 cm donnent 8 cartons par couche ; avec une hauteur totale de 1,80 m (plateau de 14,4 cm compris), on pose 6 couches, soit 48 cartons. L’outil teste aussi les motifs croisés qui mélangent les deux orientations pour gagner des cartons par couche.' },
  { q: 'Quelle hauteur maximale pour une palette ?', a: 'Elle dépend du transport et du client : souvent 1,80 m en messagerie, jusqu’à la hauteur utile du véhicule en lot complet. La charge maximale dépend du support (souvent 1 000 kg pour une palette EUR en usage courant). Ces valeurs sont modifiables pour chaque support dans l’outil.' },
  { q: 'Palette EUR ou EUR3 : laquelle choisir ?', a: 'Cochez les supports dont vous disposez : l’outil choisit automatiquement celui qui donne le moins de palettes, puis le moins de place au sol, puis le coût le plus bas, et explique son choix. Vous pouvez aussi imposer un support par ligne ou par destination, par exemple quand un client exige de l’EUR.' },
  { q: 'Qu’est-ce qu’une palette mixte ?', a: 'Une palette qui regroupe plusieurs références. L’outil prépare d’abord des palettes complètes mono-référence (plus simples à préparer et à contrôler), puis place les reliquats sur des palettes mixtes calculées en 3D, avec les colis lourds en bas et rien sur un colis non gerbable.' },
  { q: 'Puis-je importer mes articles depuis mon ERP ou mon WMS ?', a: 'Oui. Importez un fichier Excel ou CSV, ou collez des lignes copiées depuis un tableur. L’assistant reconnaît les colonnes, les unités (mm, cm, g, kg) et mémorise la correspondance pour vos prochains imports.' },
  { q: 'Comment charger ensuite les palettes dans un camion ?', a: 'Un clic sur « Charger le camion » envoie les palettes (dimensions, poids, gerbage, arrêt) dans l’optimiseur de chargement 3D, qui calcule le plan de chargement de la semi-remorque ou du conteneur.' },
  { q: 'L’outil est-il gratuit ?', a: 'Oui, gratuit et sans inscription. Le calcul se fait dans votre navigateur : vos données ne sont envoyées à aucun serveur.' },
];

export const LDM_FAQ = [
  { q: 'Qu’est-ce qu’un mètre plancher ?', a: 'Le mètre plancher (MPL, ou LDM pour loading meter) est un mètre de longueur de remorque, sur toute sa largeur (2,40 m). Les transporteurs l’utilisent pour facturer les marchandises qui prennent de la place au sol sans être lourdes.' },
  { q: 'Comment calculer le mètre plancher ?', a: 'Longueur (m) × largeur (m) ÷ 2,40 pour chaque unité au sol. Exemple : une palette EUR de 1,20 × 0,80 m = 0,96 m² ÷ 2,40 = 0,4 mètre plancher. Avec 20 palettes EUR non gerbées : 8 mètres plancher.' },
  { q: 'Combien de mètres plancher pour une palette EUR, EUR3 ou une demi-palette ?', a: 'Palette EUR 120 × 80 : 0,4 m. Palette EUR3 / ISO 120 × 100 : 0,5 m. Demi-palette 80 × 60 : 0,2 m. Une semi-remorque de 13,6 m reçoit 33 palettes EUR ou 26 palettes EUR3 au sol.' },
  { q: 'Le gerbage réduit-il les mètres plancher ?', a: 'Oui. Deux palettes gerbées occupent la place au sol d’une seule : 0,2 m chacune au lieu de 0,4 m pour des palettes EUR. Le calcul 3D de l’outil tient compte du gerbage autorisé, de la hauteur et du poids.' },
  { q: 'Comment les transporteurs facturent-ils au mètre plancher ?', a: 'Souvent au plus élevé entre le poids réel et un poids taxable calculé à partir des mètres plancher (par exemple 1 750 kg par mètre plancher). C’est pourquoi un chargement léger mais encombrant peut coûter cher.' },
  { q: 'L’outil est-il gratuit ?', a: 'Oui, gratuit et sans inscription. Le calcul se fait dans votre navigateur.' },
];

/** Contenu explicatif d'une page outil (affiché dans la page React et pré-rendu). */
export const LDM_SECTIONS = [
  { h: 'Formule du mètre plancher', p: 'Mètres plancher = longueur × largeur ÷ 2,40, additionnés pour toutes les unités posées au sol. La largeur utile d’une semi-remorque est de 2,40 m : un mètre plancher correspond donc à 2,40 m² de surface au sol. Les unités gerbées sur une autre ne comptent pas.' },
  { h: 'Repères à connaître', p: 'Palette EUR 120 × 80 : 0,4 m · Palette EUR3 / ISO 120 × 100 : 0,5 m · Demi-palette 80 × 60 : 0,2 m · Semi-remorque complète : 13,6 m (33 palettes EUR ou 26 EUR3) · Porteur 7,3 m : 18 palettes EUR.' },
  { h: 'Estimation ou calcul réel ?', p: 'L’estimation instantanée suppose que rien n’est gerbé. Le calcul 3D place réellement les unités dans le véhicule : gerbage, rotation, poids maxi et hauteur. C’est ce résultat qui sert à vérifier une facture transport ou à choisir le bon véhicule.' },
];

export const CONTAINER_FAQ = [
  { q: 'Combien de palettes dans un conteneur 20 ou 40 pieds ?', a: 'Au sol, sur un seul niveau : 11 palettes Europe (120 × 80) ou 9 palettes ISO 120 × 100 dans un 20 pieds ; 25 palettes Europe ou 22 ISO dans un 40 pieds ou un 40 pieds High Cube. Le High Cube a la même surface au sol, mais 30 cm de hauteur en plus.' },
  { q: 'Peut-on gerber (doubler) les palettes dans un conteneur 40 pieds ?', a: 'Oui si les palettes sont gerbables et que deux palettes superposées tiennent dans la hauteur intérieure : 2,39 m dans un 40 pieds standard (environ 1,19 m par palette, plateau compris), 2,69 m dans un 40 pieds High Cube (environ 1,34 m). On double alors le nombre de palettes, dans la limite de la charge utile.' },
  { q: 'Quel poids maximum dans un conteneur ?', a: 'Environ 28 t de charge utile pour un 20 pieds et 26,5 t pour un 40 pieds ou un 40 pieds HC (valeurs types, voir la plaque CSC du conteneur). En pratique, la limite routière du pays de pré ou post-acheminement est souvent plus basse : vérifiez-la avec votre transitaire.' },
  { q: '20 pieds ou 40 pieds : lequel choisir ?', a: 'Le 40 pieds offre deux fois plus de volume (67 m³ contre 33 m³) pour une charge utile proche. Marchandise lourde et dense (métal, carrelage, liquides) : souvent un 20 pieds, plein en poids avant d’être plein en volume. Marchandise légère ou volumineuse : un 40 pieds ou un 40 pieds High Cube.' },
  { q: 'Palettes ou cartons en vrac dans un conteneur ?', a: 'Charger les cartons en vrac, sans palette, remplit mieux le conteneur (souvent 15 à 25 % de colis en plus) mais rallonge l’empotage et le dépotage. Les palettes accélèrent la manutention et protègent mieux la marchandise. L’outil calcule les deux : saisissez des palettes, des cartons, ou un mélange.' },
  { q: 'L’outil est-il gratuit ?', a: 'Oui, gratuit et sans inscription. Le calcul se fait dans votre navigateur.' },
];

export const CONTAINER_SECTIONS = [
  { h: 'Dimensions intérieures des conteneurs maritimes', p: 'Conteneur 20 pieds : 5,90 × 2,35 × 2,39 m, environ 33 m³, charge utile 28 t. Conteneur 40 pieds : 12,03 × 2,35 × 2,39 m, environ 67 m³, 26,5 t. Conteneur 40 pieds High Cube : 12,03 × 2,35 × 2,69 m, environ 76 m³, 26,5 t. Ouverture des portes : environ 2,34 m de large et 2,28 m de haut (2,58 m en High Cube). Valeurs types : elles varient légèrement selon l’armateur.' },
  { h: 'Comment faire un plan d’empotage', p: 'Listez vos palettes et cartons (dimensions, poids, quantité), indiquez ce qui peut être gerbé ou tourné, puis choisissez le conteneur. L’outil place les unités du fond vers les portes, en respectant la hauteur, le poids maximal et l’empilage, et affiche le taux de remplissage en volume et en poids. Si tout ne rentre pas, comparez en un clic avec un conteneur plus grand.' },
  { h: 'Repères pour remplir un conteneur', p: 'Mettez les colis lourds au sol et répartis sur la longueur, les plus légers au-dessus. Calez les vides pour éviter que la charge bouge en mer (sacs de calage, bois). Gardez un peu de marge en hauteur pour la manutention au chariot. Pour un même nombre de palettes au sol, le High Cube permet souvent de gerber des palettes qui ne passent pas dans un 40 pieds standard.' },
];

export const FREIGHT_FAQ = [
  { q: 'Qu’est-ce que la classe de fret NMFC ?', a: 'Aux États-Unis, le transport en groupage (LTL) est tarifé selon une classe de fret de 50 à 400 définie par la NMFC (National Motor Freight Classification). Plus la classe est élevée, plus le prix aux 100 lb est cher. Pour la plupart des marchandises, la classe dépend de la densité de l’envoi.' },
  { q: 'Comment calcule-t-on la densité ?', a: 'Densité (lb/ft³) = poids total en livres ÷ volume total en pieds cubes. Volume d’une unité = longueur × largeur × hauteur en pouces ÷ 1 728, palette comprise. Exemple : palette 48 × 40 × 48 in de 500 lb = 53,3 ft³, soit 9,4 lb/ft³ et la classe 100.' },
  { q: 'Qu’est-ce qui a changé en juillet 2025 ?', a: 'Depuis le 19 juillet 2025 (Docket NMFC 2025-1), l’échelle de densité compte 13 tranches au lieu de 11, avec les nouvelles classes 55 (35 à 50 lb/ft³) et 50 (50 lb/ft³ et plus), et environ 2 000 articles sont classés uniquement à la densité.' },
  { q: 'Qu’est-ce qu’un pied linéaire ?', a: 'Un pied (30,5 cm) de longueur de remorque, sur toute la largeur. Des palettes 48 × 40 chargées droites, deux de front, occupent 4 pieds par rangée : 26 palettes remplissent une semi de 53 ft.' },
  { q: 'Qu’est-ce que la règle de capacité cubique ?', a: 'Beaucoup de transporteurs LTL n’appliquent plus le tarif à la classe quand l’envoi dépasse 750 ft³ avec une densité inférieure à 6 lb/ft³ : ils facturent au volume ou sur un poids minimum. Les seuils varient selon les transporteurs.' },
  { q: 'L’outil est-il gratuit ?', a: 'Oui, gratuit et sans inscription. Le calcul se fait dans votre navigateur. La classe affichée est celle de l’échelle de densité : vérifiez le numéro NMFC de votre marchandise.' },
];

export const SSCC_FAQ = [
  { q: 'Qu’est-ce qu’un SSCC ?', a: 'Le SSCC (Serial Shipping Container Code) est le numéro unique à 18 chiffres qui identifie une unité logistique : une palette, un colis, un conteneur. Il se compose d’un chiffre d’extension, du préfixe entreprise GS1, d’un numéro de série et d’une clé de contrôle. Il est codé en GS1-128 derrière l’identifiant d’application (00).' },
  { q: 'Faut-il un préfixe GS1 pour créer des SSCC ?', a: 'Oui. Un SSCC est unique au monde parce qu’il commence par le préfixe entreprise attribué par GS1 (GS1 France en France). Sans préfixe, l’outil produit une étiquette avec un identifiant interne en Code 128, utile en interne, mais qui n’est pas un SSCC.' },
  { q: 'Comment calcule-t-on la clé de contrôle d’un SSCC ?', a: 'On multiplie les 17 premiers chiffres alternativement par 3 et par 1 en partant de la droite, on additionne, et la clé est ce qu’il manque pour atteindre la dizaine supérieure. Exemple : 3 7612345 000001234 donne la clé 7, soit le SSCC 376123450000012347. Le calculateur de la page le fait pour vous.' },
  { q: 'Quelles informations mettre sur l’étiquette palette ?', a: 'Le SSCC est obligatoire, toujours dans le code-barres du bas. Pour une palette homogène, on ajoute le GTIN du colis (AI 02) et le nombre de colis (AI 37), puis selon les besoins le lot (AI 10), la date (AI 15 ou 17), le poids brut (AI 3301), le n° de commande (AI 400) et le lieu de livraison (AI 410 ou 420). Une palette mixte porte seulement le SSCC.' },
  { q: 'Quel format et où coller l’étiquette ?', a: 'A6 (105 × 148 mm) ou A5 (148 × 210 mm), en deux exemplaires sur deux côtés adjacents de la palette, codes-barres entre 400 et 800 mm du sol et à 50 mm au moins du bord. Les barres doivent mesurer au moins 32 mm de haut.' },
  { q: 'Puis-je imprimer sur une imprimante Zebra ?', a: 'Oui : téléchargez le fichier ZPL (203 ou 300 dpi) et envoyez-le à l’imprimante, ou vérifiez-le d’abord dans le ZPL Viewer. Sur une imprimante de bureau, utilisez « Imprimer / PDF » au format A6 ou A5, à l’échelle 100 %.' },
];

export const SSCC_SECTIONS = [
  { h: 'Structure d’un SSCC', p: 'Un SSCC compte 18 chiffres : le chiffre d’extension (0 à 9, libre, pour étendre la capacité de numérotation), le préfixe entreprise GS1 (6 à 12 chiffres), le numéro de série choisi par l’entreprise et la clé de contrôle calculée. Le numéro ne doit jamais être réutilisé pour une autre palette pendant au moins un an : l’outil retient le dernier numéro imprimé avec votre préfixe.' },
  { h: 'L’étiquette logistique GS1', p: 'L’étiquette se lit de haut en bas : le transport (expéditeur, destinataire), le contenu en clair (SSCC, article, nombre de colis, lot, dates, poids), puis les codes-barres GS1-128, le SSCC toujours en dernier. Chaque code-barres contient au plus 48 caractères ; l’outil répartit les données sur plusieurs codes-barres quand il le faut et vérifie chaque valeur (clés de contrôle, longueurs, caractères autorisés).' },
];

/** Pages outils. `path` = URL ; `related` = outils liés ; `articles` = guides liés (slugs). */
export const TOOL_PAGES = [
  {
    id: 'optimiseur-chargement',
    ownH1: true, // la page React affiche déjà son <h1>
    name: 'Optimiseur de chargement 3D',
    title: 'Optimiseur de chargement camion et conteneur 3D gratuit | Atelier Logistique',
    description: 'Calculez gratuitement le plan de chargement d’une semi-remorque ou d’un conteneur 20’/40’ : palettes et colis, tournées multi-arrêts, empilage, essieux, vue 3D.',
    h1: 'Optimiseur de chargement 3D',
    intro: 'Optimisez le remplissage de vos camions et conteneurs en quelques secondes.',
    features: [
      'Plan de chargement 3D d’une semi-remorque, d’un conteneur 20’, 40’ ou 40’ High Cube, ou de dimensions personnalisées.',
      'Tournées multi-arrêts : le premier livré est chargé côté portes, aucun colis ne bloque un arrêt précédent.',
      'Empilage, rotation, poids maxi, répartition des charges sur les essieux et nombre de sangles d’arrimage.',
      'Import Excel / CSV depuis votre ERP ou WMS et export de la séquence de chargement.',
    ],
    faq: OPTIMIZER_FAQ,
    // « En bref » : réponse directe, reprise telle quelle par les moteurs et assistants IA (bouton i discret).
    summary: 'Atelier Logistique calcule gratuitement, sans inscription, le plan de chargement 3D d’une semi-remorque (13,6 × 2,45 × 2,70 m, 24 t) ou d’un conteneur 20’, 40’ et 40’ High Cube. Il gère les tournées multi-arrêts (premier livré côté portes), le gerbage, la charge par essieu, le nombre de sangles et les mètres plancher occupés. Repère : une semi-remorque reçoit 33 palettes EUR ou 26 palettes 120 × 100 au sol.',
    updated: '2026-11-30',
    related: ['pallet', 'metre-plancher', 'units', 'cmr'],
    articles: ['plan-de-chargement-camion', 'repartition-des-charges-camion', 'arrimage-des-charges', 'controle-factures-transport'],
  },
  {
    id: 'plan-chargement-conteneur',
    ownH1: true, // la page React affiche déjà son <h1>
    name: 'Plan de chargement conteneur',
    title: 'Plan de chargement conteneur 3D gratuit : 20, 40 et 40 pieds HC | Atelier Logistique',
    description: 'Calculez gratuitement le plan de chargement de votre conteneur 20, 40 ou 40 pieds High Cube : palettes et cartons en 3D, gerbage, poids maximum, taux de remplissage. Sans inscription.',
    h1: 'Plan de chargement conteneur 3D',
    intro: 'Combien de palettes et de cartons dans votre conteneur ? Choisissez 20, 40 ou 40 pieds HC : le plan d’empotage se calcule en 3D.',
    features: [
      'Plan d’empotage 3D d’un conteneur 20 pieds, 40 pieds ou 40 pieds High Cube, ou de dimensions personnalisées.',
      'Palettes et cartons mélangés, gerbage, rotation, poids maximum et charge utile.',
      'Taux de remplissage en volume et en poids, comparaison 20 / 40 / 40 HC en un clic.',
      'Import Excel / CSV de la liste de colisage, fiche imprimable pour l’empotage.',
    ],
    sections: CONTAINER_SECTIONS,
    faq: CONTAINER_FAQ,
    summary: 'Conteneur 20 pieds : 5,90 × 2,35 × 2,39 m, 33 m³, 11 palettes Europe ou 9 palettes 120 × 100 au sol. Conteneur 40 pieds : 12,03 × 2,35 × 2,39 m, 67 m³, 25 palettes Europe ou 22 palettes 120 × 100. 40 pieds High Cube : même sol, 2,69 m de haut, 76 m³. Gerber double le nombre de palettes si la hauteur et la charge utile (26,5 à 28 t) le permettent. Calcul 3D gratuit sur Atelier Logistique.',
    updated: '2026-12-08',
    related: ['optimiseur-chargement', 'pallet', 'metre-plancher'],
    articles: ['plan-de-chargement-camion', 'arrimage-des-charges'],
  },
  {
    id: 'metre-plancher',
    ownH1: true, // la page React affiche déjà son <h1>
    name: 'Calcul du mètre plancher',
    title: 'Calcul mètre plancher (MPL) en ligne : calculateur gratuit et formule | Atelier Logistique',
    description: 'Calcul MPL gratuit, sans inscription : métrage plancher de vos palettes et colis, palette Europe = 0,4 m, gerbage, part d’une semi de 13,6 m et plan de chargement 3D. Formule expliquée.',
    h1: 'Calcul du mètre plancher',
    intro: 'Mètres plancher = longueur × largeur ÷ 2,40 (palette Europe = 0,4 MPL, semi-remorque = 13,6 MPL). Estimation immédiate, puis calcul réel en 3D avec le gerbage.',
    features: [
      'Mètres plancher, part d’une semi-remorque de 13,6 m et nombre de camions.',
      'Estimation instantanée sans gerbage, puis calcul 3D réel avec gerbage, rotation et poids.',
      'Palettes EUR, EUR3, demi-palettes, colis et dimensions sur mesure, import Excel / CSV.',
      'Plan de chargement 3D et fiche imprimable avec les mètres plancher par camion.',
    ],
    sections: LDM_SECTIONS,
    faq: LDM_FAQ,
    summary: 'Mètre plancher = longueur × largeur ÷ 2,40 m. Une palette EUR (120 × 80) occupe 0,4 m, une palette EUR3 (120 × 100) 0,5 m, une demi-palette (80 × 60) 0,2 m ; une semi-remorque complète fait 13,6 m, soit 33 palettes EUR. Le gerbage divise les mètres plancher : deux palettes EUR gerbées occupent 0,4 m au total. Calcul gratuit et sans inscription sur Atelier Logistique.',
    updated: '2026-11-30',
    related: ['optimiseur-chargement', 'pallet', 'units'],
    articles: ['plan-de-chargement-camion', 'controle-factures-transport'],
  },
  {
    id: 'classe-fret',
    ownH1: true, // la page React affiche déjà son <h1>
    name: 'Classe de fret NMFC et pieds linéaires',
    title: 'Calcul de la classe de fret NMFC et des pieds linéaires (LTL US) | Atelier Logistique',
    description: 'Calculez la densité, la classe de fret NMFC (échelle à 13 tranches de 2025) et les pieds linéaires de remorque de vos envois de groupage aux États-Unis. Gratuit, sans inscription.',
    h1: 'Classe de fret (NMFC) et pieds linéaires',
    intro: 'Densité, classe de fret et longueur de remorque de votre envoi LTL, selon l’échelle NMFC à 13 tranches en vigueur depuis juillet 2025.',
    features: [
      'Densité en lb/ft³ et classe de fret selon l’échelle NMFC à 13 tranches (classes 50 à 400).',
      'Pieds linéaires dans une semi de 53 ft, palettes gerbables ou non, chargées droites ou tournées.',
      'Alertes : règle de capacité cubique (750 ft³ et 6 lb/ft³), règle du pied linéaire, cotation volume LTL.',
      'Saisie en pouces et livres ou en centimètres et kilos.',
    ],
    faq: FREIGHT_FAQ,
    summary: 'Classe de fret NMFC : densité = poids (lb) ÷ volume (ft³), volume = L × l × H en pouces ÷ 1 728. Depuis juillet 2025, l’échelle compte 13 tranches : moins de 1 lb/ft³ = classe 400, 6 à 8 = classe 125, 8 à 10 = classe 100, 15 à 22,5 = classe 70, 50 et plus = classe 50. Des palettes 48 × 40 occupent 4 pieds linéaires par paire ; 26 palettes remplissent une semi de 53 ft. Calcul gratuit sur Atelier Logistique.',
    updated: '2026-12-03',
    related: ['optimiseur-chargement', 'metre-plancher', 'pallet'],
    articles: ['controle-factures-transport'],
  },
  {
    id: 'etiquette-palette-sscc',
    ownH1: true, // la page React affiche déjà son <h1>
    name: 'Étiquette palette SSCC (GS1-128)',
    title: 'Étiquette palette SSCC GS1-128 gratuite : générateur A6 / A5 et ZPL | Atelier Logistique',
    description: 'Créez gratuitement vos étiquettes logistiques GS1 : SSCC avec clé de contrôle, GTIN, nombre de colis, lot, DDM, poids, destinataire. PDF A6 / A5 et ZPL pour imprimante Zebra. Sans inscription.',
    h1: 'Étiquette palette SSCC (GS1-128)',
    intro: 'Étiquettes logistiques GS1 prêtes à imprimer : SSCC, contenu, lot, poids, destinataire. PDF A6 ou A5, ZPL pour imprimante Zebra.',
    features: [
      'SSCC créés à partir de votre préfixe GS1, clé de contrôle calculée, numérotation suivie d’une impression à l’autre.',
      'Contenu codé en GS1-128 : GTIN (AI 02), nombre de colis (37), lot (10), DDM / DLC (15 / 17), poids brut (3301), commande (400), livraison (410 / 420).',
      'PDF A6 ou A5 en plusieurs exemplaires, fichier ZPL 203 / 300 dpi pour imprimante Zebra, liste CSV des SSCC.',
      'Calculateur de clé de contrôle SSCC et contrôle de chaque valeur selon les règles GS1.',
    ],
    sections: SSCC_SECTIONS,
    faq: SSCC_FAQ,
    summary: 'Le SSCC est le numéro GS1 à 18 chiffres qui identifie une palette : chiffre d’extension + préfixe entreprise GS1 + numéro de série + clé de contrôle (modulo 10). Il est codé en GS1-128 derrière l’AI (00), toujours dans le code-barres du bas de l’étiquette logistique, au format A6 ou A5, posée sur deux côtés adjacents entre 400 et 800 mm du sol. Générateur gratuit (PDF et ZPL) sur Atelier Logistique.',
    updated: '2026-12-10',
    related: ['pallet', 'barcode', 'zpl'],
    articles: ['etiquette-sscc', 'sscc-erp', 'palette-multi-lots'],
  },
  {
    id: 'pallet',
    ownH1: true, // la page React affiche déjà son <h1>
    name: 'Palettisation 3D',
    title: 'Logiciel de palettisation gratuit en ligne : plan de palettisation 3D | Atelier Logistique',
    description: 'Combien de cartons par palette ? Calculez votre plan de palettisation EUR, EUR3 ou sur mesure : palettes complètes et mixtes en 3D, puis chargement du camion en un clic.',
    h1: 'Palettisation 3D',
    intro: 'Préparez vos palettes complètes et mixtes, puis chargez-les dans le camion en un clic.',
    features: [
      'Palettes complètes mono-référence : plan de couche optimisé, couches alternées, charge centrée.',
      'Reliquats en palettes mixtes calculées en 3D, sans jamais mélanger deux destinations.',
      'Choix automatique du support (EUR, EUR3, demi-palette, US, sur mesure) avec son explication.',
      'Fiche PDF, export CSV et envoi des palettes dans l’optimiseur de chargement.',
    ],
    faq: PALLET_FAQ,
    summary: 'Atelier Logistique calcule gratuitement, sans inscription, un plan de palettisation 3D : colis par couche, nombre de couches, palettes complètes puis palettes mixtes par destination, et choix du support (EUR 120 × 80, EUR3 120 × 100, demi-palette, US 48 × 40). Exemple : des cartons de 40 × 30 × 25 cm donnent 8 cartons par couche sur une palette EUR. Les palettes partent ensuite en un clic dans le plan de chargement camion.',
    updated: '2026-11-30',
    related: ['optimiseur-chargement', 'units', 'barcode'],
    articles: ['plan-de-chargement-camion'],
  },
  {
    id: 'audit',
    ownH1: true, // la page React affiche déjà son <h1>
    name: 'Audit Supply Chain',
    title: 'Audit supply chain gratuit : ABC XYZ, stock dormant, OTIF | Atelier Logistique',
    description: 'Diagnostic supply chain en 5 minutes à partir de vos fichiers : classification ABC × XYZ, stock dormant chiffré, OTIF, couverture et Health Score, avec rapport PDF.',
    h1: 'Audit Supply Chain',
    intro: 'Diagnostic de vos stocks et de votre performance en 5 minutes, à partir de vos propres fichiers.',
    features: [
      'Classification ABC × XYZ de vos articles.',
      'Stock dormant chiffré, couverture et OTIF.',
      'Health Score de 0 à 100 et rapport PDF.',
    ],
    related: ['safety', 'ddmrp', 'sla'],
    articles: ['audit-supply-chain'],
  },
  {
    id: 'zpl',
    name: 'ZPL Viewer',
    title: 'Visualiseur ZPL en ligne gratuit : aperçu d’étiquette Zebra | Atelier Logistique',
    description: 'Collez votre code ZPL et visualisez l’étiquette Zebra instantanément, puis exportez-la en PNG ou en PDF. Gratuit, sans installation.',
    h1: 'ZPL Viewer',
    intro: 'Visualisez et exportez vos étiquettes ZPL en PNG ou PDF.',
    features: ['Aperçu immédiat du code ZPL.', 'Export PNG ou PDF de l’étiquette.', 'Sans installation ni imprimante.'],
    related: ['barcode', 'pallet'],
    articles: [],
  },
  {
    id: 'barcode',
    name: 'Codes-barres',
    title: 'Générateur de codes-barres gratuit : EAN-13, GS1-128, QR, Data Matrix | Atelier Logistique',
    description: 'Générez gratuitement vos codes-barres : EAN-13, UPC, Code 128, GTIN-14 / ITF-14, QR Code, Data Matrix, PDF417. 10 symbologies, sans inscription.',
    h1: 'Générateur de codes-barres',
    intro: '10 symbologies : EAN, UPC, Code 128, GTIN-14, QR, Data Matrix, PDF417.',
    features: ['Codes linéaires EAN, UPC, Code 128, ITF-14.', 'Codes 2D QR, Data Matrix, PDF417.', 'Calcul de la clé de contrôle GTIN.'],
    related: ['zpl', 'pallet'],
    articles: [],
  },
  {
    id: 'safety',
    name: 'Stock de sécurité',
    title: 'Calcul du stock de sécurité en ligne : formule et point de commande | Atelier Logistique',
    description: 'Calculez votre stock de sécurité selon le taux de service, la variabilité de la demande et du délai, et le point de commande. Courbe de distribution incluse.',
    h1: 'Calcul du stock de sécurité',
    intro: 'Calcul σL, taux de service et point de commande, avec la courbe de distribution.',
    features: ['Variabilité de la demande et du délai d’approvisionnement.', 'Taux de service cible.', 'Point de commande (ROP).'],
    related: ['ddmrp', 'audit'],
    articles: ['ddmrp'],
  },
  {
    id: 'ddmrp',
    name: 'Buffers DDMRP',
    title: 'Calcul des buffers DDMRP en ligne : zones rouge, jaune, verte | Atelier Logistique',
    description: 'Dimensionnez vos buffers DDMRP à partir de la consommation moyenne (ADU), du délai découplé et de la variabilité : zones rouge, jaune et verte.',
    h1: 'Buffers DDMRP',
    intro: 'Dimensionnement des buffers stratégiques (zones rouge, jaune, verte) à partir de l’ADU, du délai et de la variabilité.',
    features: ['Calcul des zones rouge, jaune et verte.', 'Facteurs de délai et de variabilité.', 'Méthode Demand Driven MRP.'],
    related: ['safety', 'audit'],
    articles: ['ddmrp', 'ia-et-ddmrp'],
  },
  {
    id: 'incoterms',
    name: 'Incoterms 2020',
    title: 'Comparateur Incoterms 2020 : transfert des coûts et des risques | Atelier Logistique',
    description: 'Comparez visuellement les 11 Incoterms 2020 (EXW, FCA, FOB, CIF, DAP, DDP…) : qui paie quoi et où se transfère le risque sur la chaîne logistique.',
    h1: 'Comparateur Incoterms 2020',
    intro: 'Comparateur visuel des 11 Incoterms : transferts des coûts et des risques sur la chaîne logistique.',
    features: ['Les 11 règles Incoterms 2020.', 'Transfert des coûts et des risques étape par étape.', 'Comparaison côte à côte.'],
    related: ['cmr', 'optimiseur-chargement'],
    articles: ['incoterms-2020'],
  },
  {
    id: 'cmr',
    name: 'CMR / eCMR',
    title: 'Lettre de voiture CMR / eCMR en ligne : modèle à remplir | Atelier Logistique',
    description: 'Remplissez votre lettre de voiture internationale CMR aux normes de la convention de Genève, en version papier ou électronique (eCMR), et exportez-la en PDF.',
    h1: 'Lettre de voiture CMR / eCMR',
    intro: 'Lettre de voiture internationale aux normes européennes, mode papier ou électronique.',
    features: ['Cases de la convention CMR.', 'Mode papier ou eCMR.', 'Export PDF.'],
    related: ['incoterms', 'optimiseur-chargement'],
    articles: [],
  },
  {
    id: 'sla',
    name: 'OTIF / SLA',
    title: 'Calcul OTIF en ligne : taux On Time In Full et SLA | Atelier Logistique',
    description: 'Calculez votre taux OTIF (On Time In Full), analysez les écarts au SLA et décomposez la performance de livraison par client et par article.',
    h1: 'OTIF / SLA',
    intro: 'Taux On-Time In-Full, analyse des écarts au SLA, décomposition par client et article.',
    features: ['Taux OTIF, à l’heure et complet.', 'Écarts au niveau de service contractuel.', 'Analyse par client et par article.'],
    related: ['audit', 'safety'],
    articles: ['audit-supply-chain'],
  },
  {
    id: 'units',
    name: 'Convertisseur logistique',
    title: 'Convertisseur logistique : cartons par palette, palettes par camion | Atelier Logistique',
    description: 'Cascade carton → palette → conteneur → camion : combien d’unités tiennent dans chaque contenant. Gratuit, dans votre navigateur.',
    h1: 'Convertisseur logistique',
    intro: 'Cascade carton → palette → conteneur → camion : combien d’unités tiennent dans chaque contenant.',
    features: ['Cartons par palette.', 'Palettes par conteneur et par camion.', 'Unités par contenant.'],
    related: ['pallet', 'optimiseur-chargement'],
    articles: ['plan-de-chargement-camion'],
  },
];

/** Guides statiques (public/ressources/*.html) : pour les liens et le sitemap. */
export const ARTICLE_PAGES = [
  { slug: 'audit-supply-chain', title: 'Audit Supply Chain gratuit : diagnostic en 5 minutes' },
  { slug: 'plan-de-chargement-camion', title: 'Plan de chargement camion : méthode et tournées multi-arrêts' },
  { slug: 'repartition-des-charges-camion', title: 'Répartition des charges d’un camion : charge à l’essieu et calcul' },
  { slug: 'controle-factures-transport', title: 'Contrôle des factures transport : méthode et outil' },
  { slug: 'etiquette-sscc', title: 'Étiquette SSCC : le guide complet de l’étiquette palette GS1-128' },
  { slug: 'sscc-erp', title: 'SSCC et ERP : pourquoi votre ERP gère mal les étiquettes palettes' },
  { slug: 'palette-multi-lots', title: 'Palette multi-lots : lot, DLC et étiquette SSCC sans erreur' },
  { slug: 'arrimage-des-charges', title: 'Arrimage des charges : combien de sangles et qui est responsable' },
  { slug: 'ddmrp', title: 'DDMRP : méthode complète et calcul des buffers' },
  { slug: 'incoterms-2020', title: 'Incoterms 2020 : les 11 règles expliquées' },
  { slug: 'ia-et-ddmrp', title: 'IA et DDMRP : deux réponses à la volatilité' },
];

export const HOME_PAGE = {
  path: '/',
  title: 'Atelier Logistique : optimiseur de chargement et palettisation 3D gratuits',
  description: 'Plan de chargement 3D camion et conteneur, palettisation 3D, mètres plancher : outils logistiques gratuits, sans compte. Et aussi codes-barres GS1, ZPL, stock de sécurité, DDMRP, CMR.',
  h1: 'La boîte à outils des pros de la supply chain',
  intro: 'Des outils web gratuits, sans installation ni compte : vos données restent dans votre navigateur.',
};

/** Page « Tous les outils » : cible du lien Outils (menu, fil d'Ariane) et des liens annexes Google. */
export const ALL_TOOLS_PAGE = {
  path: '/outils',
  title: 'Tous les outils logistiques gratuits | Atelier Logistique',
  description: 'Les outils gratuits d’Atelier Logistique : optimiseur de chargement 3D, palettisation 3D, codes-barres GS1, étiquettes ZPL, stock de sécurité, DDMRP, Incoterms, CMR, OTIF.',
  h1: 'Tous les outils',
  intro: 'Des outils web gratuits pour la logistique et le transport, sans installation ni compte.',
};

/** Page dédiée palettisation + chargement camion + coûts transport (lien à partager). */
export const LOAD_LANDING_PAGE = {
  path: '/chargement-palettisation',
  title: 'Palettisation et plan de chargement camion 3D gratuits | Atelier Logistique',
  description: 'Palettisez vos cartons, chargez vos camions en 3D, calculez les mètres plancher, choisissez le transporteur le moins cher et contrôlez ses factures. Gratuit, sans installation.',
  h1: 'Palettisez. Chargez. Payez le juste prix du transport.',
  intro: 'Des cartons au camion plein, puis jusqu’à la facture du transporteur : palettes optimisées, plan de chargement 3D, mètres plancher, transporteur le moins cher et contrôle des factures.',
};

/** Outils mis en avant (accueil, liens annexes Google). */
export const FEATURED_TOOLS = ['optimiseur-chargement', 'pallet'];

export const RESSOURCES_PAGE = {
  path: '/ressources',
  title: 'Ressources supply chain : guides et méthodes | Atelier Logistique',
  description: 'Guides pratiques : étiquette SSCC, plan de chargement camion, arrimage des charges, DDMRP, Incoterms 2020, audit supply chain.',
  h1: 'Ressources',
  intro: 'Guides et méthodes pour la logistique et la supply chain.',
};

export const toolPath = (id) => `/outils/${id}`;
export const toolSeo = (id) => TOOL_PAGES.find((t) => t.id === id) ?? null;
