// Erreurs de l'application (administrateurs du site) : regroupées par message, les plus récentes d'abord.
// Données : public.client_errors (script 20261212000024), envoyées par src/shared/errors/report.ts.
import { useEffect, useMemo, useState } from 'react';
import { Bug, ChevronDown, ChevronRight } from 'lucide-react';
import { useT } from '../../shared/i18n/I18nProvider.jsx';
import { fmtDate } from '../ui';
import { adminClientErrors } from './feedbackData';

/** Regroupe les erreurs identiques (même message) : nombre, dernière occurrence, pages, versions. */
export function groupErrors(rows) {
  const map = new Map();
  for (const r of rows) {
    const g = map.get(r.message) ?? { message: r.message, count: 0, last: r.created_at, first: r.created_at, urls: new Set(), releases: new Set(), users: new Set(), stack: r.stack };
    g.count += 1;
    if (r.created_at > g.last) { g.last = r.created_at; g.stack = r.stack ?? g.stack; }
    if (r.created_at < g.first) g.first = r.created_at;
    if (r.url) g.urls.add(r.url);
    if (r.release) g.releases.add(r.release);
    if (r.user_id) g.users.add(r.user_id);
    map.set(r.message, g);
  }
  return [...map.values()].sort((a, b) => (a.last < b.last ? 1 : -1));
}

export default function ClientErrors() {
  const t = useT();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => { adminClientErrors().then(setRows).catch((e) => setError(e.message)); }, []);
  const groups = useMemo(() => groupErrors(rows ?? []), [rows]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden" data-testid="client-errors">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
        <Bug size={15} className="text-slate-500" />
        <h2 className="font-medium text-sm text-slate-900">{t('Erreurs de l’application')}</h2>
        <span className="text-xs text-slate-500">{t('30 derniers jours · conservées 90 jours')}</span>
      </div>
      {error && <div className="px-4 py-3 text-sm text-amber-700 bg-amber-50">{/client_errors/.test(error) ? t('Suivi des erreurs indisponible : exécutez le script SQL {n} dans Supabase.', { n: '20261212000024' }) : error}</div>}
      {rows && groups.length === 0 && <div className="px-4 py-6 text-center text-sm text-slate-400">{t('Aucune erreur sur la période.')}</div>}
      {groups.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {groups.map((g) => {
            const isOpen = open === g.message;
            return (
              <li key={g.message} className="text-xs">
                <button type="button" onClick={() => setOpen(isOpen ? null : g.message)} className="w-full flex items-start gap-2 px-4 py-2.5 text-left hover:bg-slate-50" aria-expanded={isOpen}>
                  {isOpen ? <ChevronDown size={14} className="mt-0.5 shrink-0 text-slate-400" /> : <ChevronRight size={14} className="mt-0.5 shrink-0 text-slate-400" />}
                  <span className="flex-1 min-w-0 font-jetbrains text-slate-800 break-words">{g.message}</span>
                  <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 font-jetbrains text-red-700">×{g.count}</span>
                  <span className="shrink-0 w-24 text-right text-slate-500">{fmtDate(g.last)}</span>
                </button>
                {isOpen && (
                  <div className="px-10 pb-3 space-y-1.5 text-slate-600">
                    <div>{t('Pages')} : {[...g.urls].slice(0, 5).join(' · ') || '—'}</div>
                    <div>{t('Versions')} : {[...g.releases].join(', ') || '—'} · {t('Utilisateurs connectés : {n}', { n: g.users.size })} · {t('depuis le {d}', { d: fmtDate(g.first) })}</div>
                    {g.stack && <pre className="mt-1 max-h-56 overflow-auto rounded bg-slate-50 p-2 font-jetbrains text-[11px] whitespace-pre-wrap">{g.stack}</pre>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
