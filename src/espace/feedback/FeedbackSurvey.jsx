// Questionnaire utilisateurs : fenêtre proposée sur le tableau de bord 3 jours après l'inscription
// (ou ouverte par le lien ?questionnaire=1 d'un e-mail). Fermable à tout moment : « Plus tard »
// (reproposé 3 jours après, 3 fois au plus) ou « Ne plus me demander ».
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X, Loader2, Check, MessageSquareHeart } from 'lucide-react';
import { useEspace } from '../useEspace';
import { useT, useLang } from '../../shared/i18n/I18nProvider.jsx';
import { QUESTIONS, EMPTY_ANSWERS, hasAnswer, shouldPrompt } from './questions';
import { mySurvey, saveSurvey } from './feedbackData';

const BLUE = '#2563EB';

function Choice({ on, onClick, children, multi }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`text-left px-3 py-2 rounded-lg border text-sm transition flex items-start gap-2 ${on ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}`}>
      <span className={`mt-0.5 shrink-0 w-4 h-4 flex items-center justify-center border ${multi ? 'rounded' : 'rounded-full'} ${on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300'}`}>
        {on && <Check size={11} strokeWidth={3} />}
      </span>
      <span>{children}</span>
    </button>
  );
}

function Question({ q, value, onChange, answers, setField }) {
  const t = useT();
  const toggle = (code) => {
    const cur = value ?? [];
    if (cur.includes(code)) return onChange(cur.filter((c) => c !== code));
    if (q.max && cur.length >= q.max) return onChange([...cur.slice(1), code]);
    return onChange([...cur, code]);
  };
  return (
    <fieldset className="space-y-2">
      <legend className="font-medium text-slate-900 text-[15px]">
        {t(q.label)} {q.hint && <span className="font-normal text-xs text-slate-500">· {t(q.hint)}</span>}
      </legend>
      {q.type === 'scale' ? (
        <div>
          <div className="grid grid-cols-11 gap-1">
            {Array.from({ length: q.max - q.min + 1 }, (_, i) => q.min + i).map((n) => (
              <button key={n} type="button" onClick={() => onChange(value === n ? null : n)} aria-pressed={value === n}
                className={`h-9 rounded-md border text-sm font-jetbrains ${value === n ? 'text-white border-blue-600' : 'border-slate-200 text-slate-700 hover:border-slate-300'}`}
                style={value === n ? { background: BLUE } : undefined}>{n}</button>
            ))}
          </div>
          <div className="flex justify-between text-[11px] text-slate-500 mt-1"><span>{t(q.ends[0])}</span><span>{t(q.ends[1])}</span></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {q.options.map(([code, label]) => (
            <Choice key={code} multi={q.type === 'multi'} on={q.type === 'multi' ? (value ?? []).includes(code) : value === code}
              onClick={() => (q.type === 'multi' ? toggle(code) : onChange(value === code ? null : code))}>{t(label)}</Choice>
          ))}
        </div>
      )}
      {q.detail && q.detail.when.includes(value) && (
        <input value={answers[q.detail.id]} onChange={(e) => setField(q.detail.id, e.target.value.slice(0, 120))} placeholder={t(q.detail.label)}
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-base sm:text-sm outline-none focus:border-blue-400" aria-label={t(q.detail.label)} />
      )}
    </fieldset>
  );
}

/** Fenêtre du questionnaire. onDone(status) : 'answered' | 'later' | 'dismissed'. */
export function FeedbackSurveyDialog({ row, onClose }) {
  const t = useT();
  const lang = useLang();
  const { user, org } = useEspace();
  const [a, setA] = useState(EMPTY_ANSWERS);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);
  const setField = (k, v) => setA((x) => ({ ...x, [k]: v }));

  const save = async (status) => {
    setBusy(status); setError(null);
    try {
      const base = { org_id: org?.id ?? null, lang, shown_count: (row?.shown_count ?? 0) + 1, status };
      const patch = status === 'answered'
        ? { ...base, ...a, previous_tool_name: ['erp', 'software'].includes(a.previous_tool) ? a.previous_tool_name.trim() || null : null, comment: a.comment.trim() || null }
        : base;
      await saveSurvey(user.id, patch);
      if (status === 'answered') setSent(true); else onClose(status);
    } catch (e) {
      // « Plus tard » ou refus impossibles à enregistrer : on ferme quand même (reproposé à la prochaine visite).
      if (status === 'answered') setError(e.message); else onClose(status);
    } finally { setBusy(null); }
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) save('later'); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="survey-title" data-testid="feedback-survey">
      <div className="w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[88vh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl">
        <div className="flex items-start gap-3 px-5 sm:px-6 pt-5 pb-3 border-b border-slate-100">
          <div className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center" style={{ background: '#EFF6FF', color: BLUE }}><MessageSquareHeart size={20} /></div>
          <div className="flex-1 min-w-0">
            <h2 id="survey-title" className="font-bricolage font-bold text-lg text-slate-900">{t('Bienvenue dans Atelier Logistique !')}</h2>
            <p className="text-sm text-slate-600 mt-0.5">{t('Atelier Logistique est 100 % gratuit. Aidez-nous à l’améliorer : 6 questions, 1 minute.')}</p>
          </div>
          <button onClick={() => save('later')} disabled={!!busy} className="p-1.5 -mr-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100" aria-label={t('Fermer')}><X size={18} /></button>
        </div>

        {sent ? (
          <div className="px-6 py-10 text-center" data-testid="survey-thanks">
            <div className="mx-auto w-12 h-12 rounded-full flex items-center justify-center bg-green-50 text-green-600"><Check size={24} /></div>
            <div className="font-bricolage font-bold text-xl text-slate-900 mt-3">{t('Merci pour vos réponses !')}</div>
            <p className="text-sm text-slate-600 mt-1">{t('Elles orientent directement les prochaines fonctionnalités.')}</p>
            <button onClick={() => onClose('answered')} className="mt-5 px-4 py-2 rounded-lg text-white text-sm font-semibold" style={{ background: BLUE }}>{t('Fermer')}</button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-5">
              {QUESTIONS.map((q) => (
                <Question key={q.id} q={q} value={a[q.id]} onChange={(v) => setField(q.id, v)} answers={a} setField={setField} />
              ))}
              <label className="block space-y-2">
                <span className="font-medium text-slate-900 text-[15px]">{t('Une fonctionnalité qui vous manque, ou un problème rencontré ?')} <span className="font-normal text-xs text-slate-500">· {t('facultatif')}</span></span>
                <textarea value={a.comment} onChange={(e) => setField('comment', e.target.value.slice(0, 2000))} rows={3}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-base sm:text-sm outline-none focus:border-blue-400" />
              </label>
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={a.interview} onChange={(e) => setField('interview', e.target.checked)} className="mt-0.5 w-4 h-4 accent-blue-600" />
                <span>{t('J’accepte un échange de 15 minutes pour aider à améliorer l’outil.')} <span className="text-slate-500">({user?.email})</span></span>
              </label>
              {error && <div className="text-sm text-red-600">{error}</div>}
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 px-5 sm:px-6 py-3 border-t border-slate-100">
              <button onClick={() => save('dismissed')} disabled={!!busy} className="text-xs text-slate-500 hover:text-slate-800 py-2 sm:mr-auto">{t('Ne plus me demander')}</button>
              <button onClick={() => save('later')} disabled={!!busy} className="px-4 py-2.5 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50">{t('Plus tard')}</button>
              <button onClick={() => save('answered')} disabled={!!busy || !hasAnswer(a)} data-testid="survey-submit"
                className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-40 flex items-center justify-center gap-2" style={{ background: BLUE }}>
                {busy === 'answered' && <Loader2 size={15} className="animate-spin" />}{t('Envoyer')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Proposition automatique : sur le tableau de bord, quelques secondes après l'ouverture, si le compte a
 * 3 jours ou plus et que l'utilisateur n'a ni répondu ni refusé. ?questionnaire=1 l'ouvre directement.
 */
export default function FeedbackPrompt() {
  const { user } = useEspace();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [row, setRow] = useState(undefined);
  const [open, setOpen] = useState(false);
  const forced = new URLSearchParams(search).get('questionnaire') === '1';

  useEffect(() => {
    if (!user?.id) return undefined;
    let alive = true;
    mySurvey(user.id).then((r) => { if (alive) setRow(r); }).catch(() => { if (alive) setRow(null); });
    return () => { alive = false; };
  }, [user?.id]);

  useEffect(() => {
    if (row === undefined || open) return undefined;
    if (forced && row?.status !== 'answered') { setOpen(true); return undefined; }
    if (pathname !== '/app' || !shouldPrompt(user, row)) return undefined;
    const id = setTimeout(() => setOpen(true), 4000);
    return () => clearTimeout(id);
  }, [row, pathname, forced]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;
  const close = (status) => {
    setOpen(false);
    setRow((r) => ({ ...(r ?? {}), status, shown_count: (r?.shown_count ?? 0) + 1, updated_at: new Date().toISOString() }));
    if (forced) navigate(pathname, { replace: true });
  };
  return <FeedbackSurveyDialog row={row} onClose={close} />;
}
