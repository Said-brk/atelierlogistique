// « Retours utilisateurs » (administrateurs du site) : tous les comptes, leur activité réelle
// (hors démonstration) et leurs réponses au questionnaire, avec synthèse et export CSV.
import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Loader2, Download, Search, Users, Activity, MessageSquare, ThumbsUp, Phone } from 'lucide-react';
import { useT, useLang } from '../../shared/i18n/I18nProvider.jsx';
import { PageHeader, Btn, fmtDate } from '../ui';
import { QUESTIONS, QUESTION, optionLabel, npsScore } from './questions';
import { adminUsersOverview } from './feedbackData';
import ClientErrors from './ClientErrors';
import ToolUsage from './ToolUsage';
import ScrollX from '../../shared/ui/ScrollX';

const BLUE = '#2563EB';
const isActive = (r) => Number(r.computed) > 0 || Number(r.palletizations) > 0 || Number(r.invoices) > 0;

function Card({ icon: Icon, label, value, sub }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center gap-1.5 font-jetbrains text-[11px] uppercase tracking-wide text-slate-500"><Icon size={13} />{label}</div>
      <div className="font-bricolage font-bold text-2xl text-slate-900 mt-1">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

/** Répartition des réponses d'une question (barres horizontales). */
function Distribution({ q, answers }) {
  const t = useT();
  const counts = new Map(q.options.map(([c]) => [c, 0]));
  for (const s of answers) {
    const v = s[q.id];
    for (const c of Array.isArray(v) ? v : v ? [v] : []) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const max = Math.max(1, ...counts.values());
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-sm font-medium text-slate-900 mb-2">{t(q.label)}</div>
      <div className="space-y-1.5">
        {q.options.map(([code, label]) => (
          <div key={code} className="flex items-center gap-2 text-xs">
            <span className="w-44 shrink-0 truncate text-slate-600" title={t(label)}>{t(label)}</span>
            <span className="flex-1 h-2 rounded bg-slate-100 overflow-hidden"><span className="block h-full rounded" style={{ width: `${(counts.get(code) / max) * 100}%`, background: BLUE }} /></span>
            <span className="w-6 text-right font-jetbrains text-slate-700">{counts.get(code)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function csvOf(rows, t, lang) {
  const sep = lang === 'fr' ? ';' : ',';
  const q = (v) => { const s = v == null ? '' : String(v); return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lab = (qid, v) => (Array.isArray(v) ? v.map((c) => t(optionLabel(qid, c))).join(' | ') : v ? t(optionLabel(qid, v)) : '');
  const head = [t('E-mail'), t('Inscrit le'), t('Dernière connexion'), t('Connexion via'), t('Entreprise'), t('Chargements'), t('Chargements calculés'), t('Palettisations'), t('Factures'), t('Membres'), t('Dernière activité'),
    t('Questionnaire'), ...QUESTIONS.map((x) => t(x.label)), t('Lequel ?'), t('Commentaire'), t('Accepte un échange')];
  const lines = rows.map((r) => {
    const s = r.survey ?? {};
    return [r.email, fmtDate(r.signed_up_at), fmtDate(r.last_sign_in_at), r.provider, r.org_name, r.shipments, r.computed, r.palletizations, r.invoices, r.members, fmtDate(r.last_activity),
      s.status ?? '', ...QUESTIONS.map((x) => (x.type === 'scale' ? s[x.id] ?? '' : lab(x.id, s[x.id]))), s.previous_tool_name ?? '', s.comment ?? '', s.interview ? t('oui') : ''].map(q).join(sep);
  });
  return `﻿${[head.map(q).join(sep), ...lines].join('\r\n')}`;
}

export default function FeedbackAdmin({ allowed }) {
  const t = useT();
  const lang = useLang();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [onlyAnswered, setOnlyAnswered] = useState(false);
  useEffect(() => { if (allowed) adminUsersOverview().then(setRows).catch((e) => setError(e.message)); }, [allowed]);

  const answered = useMemo(() => (rows ?? []).filter((r) => r.survey?.status === 'answered').map((r) => r.survey), [rows]);
  const shown = useMemo(() => (rows ?? []).filter((r) => (!onlyAnswered || r.survey?.status === 'answered')
    && (!query || `${r.email} ${r.org_name ?? ''}`.toLowerCase().includes(query.toLowerCase()))), [rows, query, onlyAnswered]);

  if (allowed === false) return <Navigate to="/app" replace />;
  if (!rows && !error) return <div className="p-10 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>;

  const nps = npsScore(answered.map((s) => s.nps));
  const download = () => {
    const url = URL.createObjectURL(new Blob([csvOf(shown, t, lang)], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `retours-utilisateurs-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click(); URL.revokeObjectURL(url);
  };
  const statusLabel = { answered: t('Répondu'), later: t('Plus tard'), dismissed: t('Refusé') };

  return (
    <div className="px-4 sm:px-8 py-6 max-w-[1500px] space-y-5" data-testid="feedback-admin">
      <PageHeader title={t('Retours utilisateurs')} subtitle={t('Activité des comptes (hors démonstration) et réponses au questionnaire.')}
        actions={<Btn variant="ghost" onClick={download}><Download size={15} /> {t('Export CSV')}</Btn>} />
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card icon={Users} label={t('Comptes')} value={rows?.length ?? 0} />
        <Card icon={Activity} label={t('Actifs')} value={(rows ?? []).filter(isActive).length} sub={t('au moins un calcul enregistré')} />
        <Card icon={MessageSquare} label={t('Réponses')} value={answered.length} sub={rows?.length ? t('{p} % des comptes', { p: Math.round((answered.length / rows.length) * 100) }) : null} />
        <Card icon={ThumbsUp} label="NPS" value={nps == null ? '—' : nps} sub={t('promoteurs − détracteurs')} />
        <Card icon={Phone} label={t('Volontaires')} value={answered.filter((s) => s.interview).length} sub={t('pour un échange de 15 min')} />
      </div>

      {answered.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {QUESTIONS.filter((q) => q.type !== 'scale').map((q) => <Distribution key={q.id} q={q} answers={answered} />)}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-clip">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-slate-100">
          <label className="flex items-center gap-2 flex-1 min-w-[200px] text-sm">
            <Search size={15} className="text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Rechercher un e-mail ou une entreprise')} className="flex-1 outline-none text-base sm:text-sm" />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={onlyAnswered} onChange={(e) => setOnlyAnswered(e.target.checked)} className="accent-blue-600" /> {t('Avec réponse seulement')}</label>
        </div>
        <ScrollX>
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>{[t('E-mail'), t('Inscrit le'), t('Dernière connexion'), t('Entreprise'), t('Chargements'), t('Palettisations'), t('Factures'), t('Dernière activité'), t('Questionnaire'), t(QUESTION.activity.label), t(QUESTION.volume.label), 'NPS', t('Commentaire')].map((h) => (
                <th key={h} className="px-3 py-2 text-left font-medium whitespace-nowrap max-w-[180px] truncate" title={h}>{h}</th>))}</tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const s = r.survey;
                return (
                  <tr key={r.user_id} className="border-t border-slate-100 align-top">
                    <td className="px-3 py-2 font-medium text-slate-800 whitespace-nowrap">{r.email}{s?.interview && <Phone size={11} className="inline ml-1 text-green-600" aria-label={t('Volontaire')} />}<div className="text-[10px] text-slate-400">{r.provider}</div></td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(r.signed_up_at)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(r.last_sign_in_at)}</td>
                    <td className="px-3 py-2">{r.org_name ?? '—'}{Number(r.members) > 1 && <span className="text-slate-400"> · {r.members}</span>}</td>
                    <td className="px-3 py-2 font-jetbrains">{r.shipments}{Number(r.shipments) > 0 && <span className="text-slate-400"> ({r.computed})</span>}</td>
                    <td className="px-3 py-2 font-jetbrains">{r.palletizations}</td>
                    <td className="px-3 py-2 font-jetbrains">{r.invoices}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(r.last_activity)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{s ? statusLabel[s.status] : '—'}</td>
                    <td className="px-3 py-2">{s?.activity ? t(optionLabel('activity', s.activity)) : ''}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{s?.volume ? t(optionLabel('volume', s.volume)) : ''}</td>
                    <td className="px-3 py-2 font-jetbrains font-semibold" style={{ color: s?.nps >= 9 ? '#16A34A' : s?.nps <= 6 && s?.nps != null ? '#DC2626' : undefined }}>{s?.nps ?? ''}</td>
                    <td className="px-3 py-2 max-w-[320px] text-slate-600" title={s?.comment ?? ''}>
                      {[...(s?.uses ?? []).map((c) => t(optionLabel('uses', c))), ...(s?.wishes ?? []).map((c) => `★ ${t(optionLabel('wishes', c))}`)].join(' · ')}
                      {s?.previous_tool && <div className="text-slate-400">{t(optionLabel('previous_tool', s.previous_tool))}{s.previous_tool_name ? ` : ${s.previous_tool_name}` : ''}</div>}
                      {s?.comment && <div className="mt-1 italic line-clamp-3">« {s.comment} »</div>}
                    </td>
                  </tr>
                );
              })}
              {shown.length === 0 && <tr><td colSpan={13} className="px-3 py-8 text-center text-slate-400">{t('Aucun compte')}</td></tr>}
            </tbody>
          </table>
        </ScrollX>
      </div>

      <ToolUsage />
      <ClientErrors />
    </div>
  );
}
