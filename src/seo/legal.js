// Pages légales : Politique de confidentialité (RGPD) et Mentions légales, en français et en anglais.
// Source unique pour la page React (src/App.jsx) et le HTML pré-rendu (scripts/prerender.mjs).
// Identité de l'éditeur : à renseigner dans LEGAL (obligatoire, loi pour la confiance dans l'économie numérique).

export const LEGAL_UPDATED = '2026-12-29';

// Champs bilingues : { fr, en }. Seules ces pages nomment la société éditrice (obligation légale).
export const LEGAL = {
  publisher: 'WALYCONSEIL',
  legalForm: { fr: 'SASU (société par actions simplifiée unipersonnelle)', en: 'SASU (French single-shareholder simplified joint-stock company)' },
  address: { fr: '49 rue de Ponthieu, 75008 Paris, France', en: '49 rue de Ponthieu, 75008 Paris, France' },
  registration: { fr: 'RCS Paris 912 209 806 — SIRET 912 209 806 00013', en: 'Paris Trade and Companies Register (RCS) 912 209 806 — SIRET 912 209 806 00013' },
  vat: null,
  director: 'Saïd Barkam',
  dbRegion: { fr: 'Union européenne', en: 'European Union' },
  email: 'contact@atelierlogistique.com',
};

const TODO = { fr: '[à compléter]', en: '[to be completed]' };
const v = (x, lang) => (x && typeof x === 'object' ? x[lang] : x) || TODO[lang];
export const legalComplete = () => ['publisher', 'legalForm', 'address', 'registration', 'director', 'dbRegion'].every((k) => LEGAL[k]);

const HOST = 'Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis — vercel.com';
const HOST_EN = 'Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA — vercel.com';

export const LEGAL_PATHS = {
  privacy: { fr: '/confidentialite', en: '/en/privacy' },
  notice: { fr: '/mentions-legales', en: '/en/legal-notice' },
};

function privacy(lang) {
  const en = lang === 'en';
  const P = `${v(LEGAL.publisher, lang)}, ${v(LEGAL.address, lang)}`;
  if (en) return {
    path: LEGAL_PATHS.privacy.en, alt: LEGAL_PATHS.privacy.fr,
    title: 'Privacy policy | Atelier Logistique', kicker: 'PRIVACY',
    description: 'How Atelier Logistique handles personal data: free tools run in your browser, account data, company data, retention, processors and your GDPR rights.',
    h1: 'Privacy policy',
    intro: 'Atelier Logistique collects as little personal data as possible. The free tools run in your browser and send nothing to our servers; only the account area (workspace) stores data.',
    sections: [
      { h: 'Data controller', text: `${P} (“Atelier Logistique”). Contact for anything about your data: ${LEGAL.email}.` },
      { h: 'Free tools, no account', text: 'Calculations run entirely in your browser. Imported files never leave your device. Drafts and preferences are kept in your browser’s local storage, which you can clear at any time.' },
      { h: 'Audience measurement', text: 'We use Vercel Web Analytics, without cookies: anonymous, aggregated statistics (pages viewed, country, device type) to improve the site. No advertising tracking.' },
      { h: 'Account (workspace)', items: [
        'Data: email address, first and last name if you enter them or sign in with Google or Microsoft, password (stored hashed by our authentication provider), sign-in dates, interface language.',
        'Purpose: create and secure your account and provide the service. Legal basis: performance of the contract (GDPR art. 6.1.b).',
        'Kept until you delete your account (Settings › My account › Delete my account).',
      ] },
      { h: 'Your company’s data', items: [
        'Loads, palletizations, reference tables, carrier rates, loading confirmations (photos and names typed at the dock), API keys (stored as a fingerprint only) and API call logs.',
        'We process them on behalf of your company, which is the controller; Atelier Logistique acts as a processor (GDPR art. 28) and uses them only to provide the service.',
        'Loads are deleted automatically after the retention period set by your company (90 days by default, from 1 to 3,650 days). API call logs: 400 days. Dock links expire.',
      ] },
      { h: 'Processors and transfers', items: [
        'Vercel Inc. (United States): website hosting and audience measurement.',
        `Supabase: database, authentication and storage of loading photos — hosting region: ${v(LEGAL.dbRegion, lang)}.`,
        'Google or Microsoft, only if you choose to sign in with their account.',
        'Transfers outside the European Union are covered by the European Commission’s standard contractual clauses. We never sell or rent your data.',
      ] },
      { h: 'Your rights', text: `You can access, correct, delete or export your data, restrict or object to its processing. Export and deletion are available directly in Settings › My account; for anything else write to ${LEGAL.email}. We reply within one month. You can also lodge a complaint with your data protection authority (in France: CNIL, cnil.fr).` },
      { h: 'Cookies and local storage', text: 'No advertising or tracking cookies. The browser stores only what the site needs to work: your sign-in session, language and tool preferences. These are strictly necessary and require no consent.' },
      { h: 'Security', text: 'HTTPS everywhere, each company’s data isolated from the others at database level, API keys never stored in clear text, access to photos limited to the company.' },
      { h: 'US residents (California and other state privacy laws)', items: [
        'We do not sell your personal information and do not share it for cross-context behavioral advertising. We have not done so in the past 12 months.',
        'Categories collected: identifiers (name, email address) and account details when you create a workspace; the business data you enter (vehicles, loads, carriers, invoices); aggregated, anonymous usage statistics. No sensitive personal information, no precise geolocation.',
        'Purposes: providing the service and your workspace, security, support and improving the tools. Kept while your account is active, then deleted when you delete your account.',
        `Your rights: to know what we collect, to access, correct and delete it, and to export it, with no discrimination for exercising them. Use Settings › My account or write to ${LEGAL.email}; an authorized agent may act on your behalf. We verify requests by the email address of the account.`,
        'Global Privacy Control and Do Not Track signals are honored by default: we have no sale or sharing to opt out of.',
        'The service is not directed to children under 13 and we do not knowingly collect their data.',
      ] },
    ],
  };
  return {
    path: LEGAL_PATHS.privacy.fr, alt: LEGAL_PATHS.privacy.en,
    title: 'Politique de confidentialité | Atelier Logistique', kicker: 'CONFIDENTIALITÉ',
    description: 'Comment Atelier Logistique traite les données personnelles : outils gratuits dans le navigateur, compte, données d’entreprise, durées de conservation, sous-traitants et droits RGPD.',
    h1: 'Politique de confidentialité',
    intro: 'Atelier Logistique collecte le moins de données personnelles possible. Les outils gratuits fonctionnent dans votre navigateur et n’envoient rien à nos serveurs ; seul l’espace connecté conserve des données.',
    sections: [
      { h: 'Responsable du traitement', text: `${P} (« Atelier Logistique »). Pour toute question sur vos données : ${LEGAL.email}.` },
      { h: 'Outils gratuits, sans compte', text: 'Les calculs s’exécutent entièrement dans votre navigateur. Les fichiers importés ne quittent pas votre appareil. Les brouillons et préférences sont conservés dans le stockage local de votre navigateur, que vous pouvez effacer à tout moment.' },
      { h: 'Mesure d’audience', text: 'Nous utilisons Vercel Web Analytics, sans cookie : des statistiques anonymes et agrégées (pages vues, pays, type d’appareil) pour améliorer le site. Aucun suivi publicitaire.' },
      { h: 'Compte (espace connecté)', items: [
        'Données : adresse e-mail, prénom et nom si vous les renseignez ou si vous vous connectez avec Google ou Microsoft, mot de passe (conservé sous forme hachée, illisible, par notre prestataire d’authentification), dates de connexion, langue de l’interface.',
        'Finalité : créer et sécuriser votre compte, fournir le service. Base légale : exécution du contrat (RGPD art. 6.1.b).',
        'Conservées jusqu’à la suppression de votre compte (Paramètres › Mon compte › Supprimer mon compte).',
      ] },
      { h: 'Données de votre entreprise', items: [
        'Chargements, palettisations, tables de référence, tarifs transporteurs, confirmations de chargement (photos et noms saisis au quai), clés d’API (conservées sous forme d’empreinte uniquement) et journal des appels d’API.',
        'Nous les traitons pour le compte de votre entreprise, responsable du traitement ; Atelier Logistique agit comme sous-traitant (RGPD art. 28) et ne les utilise que pour fournir le service.',
        'Les chargements sont supprimés automatiquement après la durée de conservation réglée par votre entreprise (90 jours par défaut, de 1 à 3 650 jours). Journal des appels d’API : 400 jours. Les liens de quai expirent.',
      ] },
      { h: 'Sous-traitants et transferts', items: [
        'Vercel Inc. (États-Unis) : hébergement du site et mesure d’audience.',
        `Supabase : base de données, authentification et stockage des photos de chargement — région d’hébergement : ${v(LEGAL.dbRegion, lang)}.`,
        'Google ou Microsoft, uniquement si vous choisissez de vous connecter avec leur compte.',
        'Les transferts hors de l’Union européenne sont encadrés par les clauses contractuelles types de la Commission européenne. Vos données ne sont jamais vendues ni louées.',
      ] },
      { h: 'Vos droits', text: `Vous pouvez accéder à vos données, les rectifier, les effacer, les exporter, limiter leur traitement ou vous y opposer. L’export et la suppression sont disponibles directement dans Paramètres › Mon compte ; pour le reste, écrivez à ${LEGAL.email}. Nous répondons sous un mois. Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).` },
      { h: 'Cookies et stockage local', text: 'Aucun cookie publicitaire ni de traçage. Le navigateur conserve seulement ce dont le site a besoin pour fonctionner : votre session de connexion, la langue et les préférences des outils. Ces éléments sont strictement nécessaires et ne demandent pas de consentement.' },
      { h: 'Sécurité', text: 'HTTPS partout, données de chaque entreprise cloisonnées au niveau de la base, clés d’API jamais conservées en clair, accès aux photos réservé à l’entreprise.' },
      { h: 'Résidents des États-Unis (Californie et autres États)', text: `Nous ne vendons pas vos données personnelles et ne les partageons pas à des fins de publicité ciblée. Vous pouvez savoir quelles données nous détenons, y accéder, les corriger, les supprimer et les exporter, sans discrimination, depuis Paramètres › Mon compte ou en écrivant à ${LEGAL.email}. Les signaux Global Privacy Control sont respectés. Le service ne s’adresse pas aux enfants de moins de 13 ans.` },
    ],
  };
}

function notice(lang) {
  const en = lang === 'en';
  const id = [LEGAL.publisher, v(LEGAL.legalForm, lang)].filter(Boolean).join(', ');
  if (en) return {
    path: LEGAL_PATHS.notice.en, alt: LEGAL_PATHS.notice.fr,
    title: 'Legal notice | Atelier Logistique', kicker: 'LEGAL NOTICE',
    description: 'Legal notice of atelierlogistique.com: publisher, publication director, hosting provider, intellectual property and liability.',
    h1: 'Legal notice',
    intro: 'Information about the publisher and hosting of atelierlogistique.com.',
    sections: [
      { h: 'Publisher', items: [id, `Registered office: ${v(LEGAL.address, lang)}`, `Registration: ${v(LEGAL.registration, lang)}`, ...(LEGAL.vat ? [`VAT: ${LEGAL.vat}`] : []), `Contact: ${LEGAL.email}`] },
      { h: 'Publication director', text: v(LEGAL.director, lang) },
      { h: 'Hosting', items: [`Website: ${HOST_EN}`, `Database and authentication: Supabase — supabase.com (region: ${v(LEGAL.dbRegion, lang)})`] },
      { h: 'Intellectual property', text: 'The site, its tools, texts, graphics and logo are protected. Any reproduction without permission is prohibited. Load plans and files you create are yours.' },
      { h: 'Liability', text: 'Results (load plans, palletizations, loading meters, freight costs) are decision aids. Check them against your vehicles, goods, carrier rules and regulations before loading or invoicing; Atelier Logistique cannot be held liable for their use.' },
      { h: 'Personal data', text: 'See our privacy policy.' },
    ],
  };
  return {
    path: LEGAL_PATHS.notice.fr, alt: LEGAL_PATHS.notice.en,
    title: 'Mentions légales | Atelier Logistique', kicker: 'MENTIONS LÉGALES',
    description: 'Mentions légales d’atelierlogistique.com : éditeur, directeur de la publication, hébergeur, propriété intellectuelle et responsabilité.',
    h1: 'Mentions légales',
    intro: 'Informations sur l’éditeur et l’hébergement d’atelierlogistique.com.',
    sections: [
      { h: 'Éditeur', items: [id, `Siège : ${v(LEGAL.address, lang)}`, `Immatriculation : ${v(LEGAL.registration, lang)}`, ...(LEGAL.vat ? [`TVA : ${LEGAL.vat}`] : []), `Contact : ${LEGAL.email}`] },
      { h: 'Directeur de la publication', text: v(LEGAL.director, lang) },
      { h: 'Hébergement', items: [`Site : ${HOST}`, `Base de données et authentification : Supabase — supabase.com (région : ${v(LEGAL.dbRegion, lang)})`] },
      { h: 'Propriété intellectuelle', text: 'Le site, ses outils, textes, graphismes et logo sont protégés. Toute reproduction sans autorisation est interdite. Les plans et fichiers que vous créez vous appartiennent.' },
      { h: 'Responsabilité', text: 'Les résultats (plans de chargement, palettisations, mètres plancher, coûts de transport) sont des aides à la décision. Vérifiez-les au regard de vos véhicules, de vos marchandises, des règles du transporteur et de la réglementation avant de charger ou de facturer ; Atelier Logistique ne peut être tenu responsable de leur utilisation.' },
      { h: 'Données personnelles', text: 'Voir notre politique de confidentialité.' },
    ],
  };
}

/** kind : 'privacy' | 'notice' */
export const legalPage = (kind, lang = 'fr') => ({ ...(kind === 'privacy' ? privacy(lang) : notice(lang)), kind, lang, updated: LEGAL_UPDATED });
