// Questionnaire utilisateurs : questions et réponses possibles (codes enregistrés en base,
// libellés traduits à l'affichage). Les codes doivent rester alignés sur les contraintes SQL
// de public.feedback_surveys (migration 20261209000021).
import { N_ } from '../../shared/i18n/core';

export const SURVEY_DELAY_DAYS = 3;   // délai après l'inscription avant de proposer le questionnaire
export const SURVEY_RETRY_DAYS = 3;   // « Plus tard » : nouvelle proposition après ce délai
export const SURVEY_MAX_SHOWN = 3;    // au-delà, on ne le repropose plus

export const QUESTIONS = [
  { id: 'activity', type: 'single', label: N_('Quelle est votre activité ?'), options: [
    ['shipper', N_('Chargeur ou industriel')],
    ['distributor', N_('Distributeur ou e-commerce')],
    ['logistics', N_('Logisticien ou entrepôt')],
    ['carrier', N_('Transporteur')],
    ['forwarder', N_('Transitaire ou commissionnaire')],
    ['other', N_('Autre')],
  ] },
  { id: 'uses', type: 'multi', label: N_('Pour quoi utilisez-vous Atelier Logistique ?'), hint: N_('Plusieurs choix possibles'), options: [
    ['truck', N_('Plan de chargement camion')],
    ['container', N_('Chargement conteneur')],
    ['pallet', N_('Palettisation')],
    ['ldm', N_('Mètre plancher')],
    ['invoices', N_('Contrôle des factures transport')],
    ['other', N_('Autre')],
  ] },
  { id: 'volume', type: 'single', label: N_('Combien d’expéditions ou de chargements faites-vous par semaine ?'), options: [
    ['lt5', N_('Moins de 5')],
    ['5to20', N_('5 à 20')],
    ['20to100', N_('20 à 100')],
    ['gt100', N_('Plus de 100')],
  ] },
  { id: 'previous_tool', type: 'single', label: N_('Comment faisiez-vous avant ?'), options: [
    ['excel', N_('Excel ou papier')],
    ['experience', N_('Expérience du cariste ou du chef de quai')],
    ['erp', N_('ERP, WMS ou TMS')],
    ['software', N_('Un autre logiciel en ligne')],
  ], detail: { id: 'previous_tool_name', when: ['erp', 'software'], label: N_('Lequel ?') } },
  { id: 'wishes', type: 'multi', max: 2, label: N_('Qu’est-ce qui vous ferait gagner le plus de temps ?'), hint: N_('2 choix maximum'), options: [
    ['erp_import', N_('Import automatique depuis mon ERP ou WMS')],
    ['team', N_('Travail en équipe, multi-sites')],
    ['labels', N_('Étiquettes et documents de transport')],
    ['carriers', N_('Tarifs et suivi des transporteurs')],
    ['mobile', N_('Application mobile pour le quai')],
    ['api', N_('API')],
  ] },
  { id: 'nps', type: 'scale', label: N_('Recommanderiez-vous Atelier Logistique à un collègue ?'), min: 0, max: 10,
    ends: [N_('Pas du tout'), N_('Tout à fait')] },
];

export const QUESTION = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
/** Libellé (non traduit) d'un code de réponse. */
export const optionLabel = (qid, code) => QUESTION[qid]?.options?.find(([c]) => c === code)?.[1] ?? code;

export const EMPTY_ANSWERS = { activity: null, uses: [], volume: null, previous_tool: null, previous_tool_name: '', wishes: [], nps: null, comment: '', interview: false };

/** Au moins une réponse saisie (sinon le bouton « Envoyer » reste inactif). */
export const hasAnswer = (a) => !!(a.activity || a.uses.length || a.volume || a.previous_tool || a.wishes.length || a.nps != null || a.comment.trim());

/** Faut-il proposer le questionnaire ? (inscription il y a 3 jours et plus, pas déjà répondu ou refusé). */
export function shouldPrompt(user, row, now = Date.now()) {
  const day = 86400000;
  if (!user?.created_at || now - new Date(user.created_at).getTime() < SURVEY_DELAY_DAYS * day) return false;
  if (!row) return true;
  if (row.status !== 'later') return false;
  return (row.shown_count ?? 0) < SURVEY_MAX_SHOWN && now - new Date(row.updated_at).getTime() >= SURVEY_RETRY_DAYS * day;
}

/** Indicateur NPS : % de promoteurs (9-10) moins % de détracteurs (0-6). */
export function npsScore(values) {
  const v = values.filter((x) => Number.isInteger(x));
  if (!v.length) return null;
  return Math.round(((v.filter((x) => x >= 9).length - v.filter((x) => x <= 6).length) / v.length) * 100);
}
