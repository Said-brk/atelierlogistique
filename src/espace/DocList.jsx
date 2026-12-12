// Liste générique de documents de l'espace (chargements, palettisations) : onglets par statut,
// recherche, tableau cliquable aux colonnes redimensionnables. Les colonnes sont fournies par la page.
// Filtre, recherche et pagination faits par la base : tout l'historique est accessible (statut, ?q= et ?page= dans l'URL).

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, Loader2, Inbox } from 'lucide-react';
import { STATUS, PAGE_SIZE } from './data';
import { t as tr, N_ } from '../shared/i18n/core';
import { PageHeader, StatusBadge, Btn, fmtDateTime } from './ui';
import ResizableTable from './ResizableTable';
import Pager from './Pager';

const TABS = [['', N_('Tous')], ['new', N_('Nouveaux')], ['in_progress', N_('En cours')], ['validated', N_('Validés')], ['sent', N_('Envoyés')], ['partially_loaded', N_('En partie')], ['loaded', N_('Chargés')]];

/**
 * fetchPage({ status, q, page }) → { rows, total } ; fetchCounts() → { '': total, new: n, … } (onglets).
 */
export default function DocList({ title, subtitle, newLabel, newPath, basePath, fetchPage, fetchCounts, columns, docTitle, searchHint, headerExtra = null }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('statut') ?? '';
  const q = params.get('q') ?? '';
  const page = Math.max(0, Number(params.get('page')) || 0);
  const [text, setText] = useState(q);
  const [res, setRes] = useState(null);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { document.title = `${docTitle} | Atelier Logistique`; }, [docTitle]);
  useEffect(() => { fetchCounts?.().then(setCounts).catch(() => setCounts(null)); }, [fetchCounts]);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchPage({ status, q, page }).then((r) => { if (alive) { setRes(r); setError(''); } })
      .catch((e) => { if (alive) { setError(e.message); setRes({ rows: [], total: 0 }); } })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [fetchPage, status, q, page]);
  // Recherche : envoyée à la base 300 ms après la frappe, retour à la 1re page.
  useEffect(() => { setText(q); }, [q]);
  useEffect(() => {
    if (text.trim() === q) return undefined;
    const id = setTimeout(() => go({ q: text.trim(), page: 0 }), 300);
    return () => clearTimeout(id);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (next) => {
    const v = { statut: status, q, page, ...next };
    setParams(Object.fromEntries(Object.entries({ statut: v.statut, q: v.q, page: v.page ? String(v.page) : '' }).filter(([, x]) => x)));
  };
  const rows = res?.rows ?? null;

  const cols = [
    { h: N_('N°'), cell: (r) => <span className="font-jetbrains text-xs text-blue-700 whitespace-nowrap">{r.code}</span> },
    { h: N_('Libellé'), cell: (r) => <span className="font-medium text-slate-900 block truncate">{r.label || '—'}</span> },
    { h: N_('Réf. WMS / ERP'), cell: (r) => r.external_id || '—' },
    ...columns,
    { h: N_('Mis à jour'), cell: (r) => <span className="text-xs text-slate-500 whitespace-nowrap">{fmtDateTime(r.updated_at)}</span> },
    { h: N_('Statut'), cell: (r) => <StatusBadge status={r.status} /> },
  ].map((c) => ({ key: c.key ?? c.h, ...c, h: tr(c.h) })); // clé = libellé français : largeurs mémorisées quelle que soit la langue

  return (
    <>
      <PageHeader title={title} subtitle={subtitle} actions={<>{headerExtra}<Btn onClick={() => navigate(newPath)}><Plus size={15} /> {newLabel}</Btn></>}>
        <div className="px-5 sm:px-8 flex gap-1 overflow-x-auto">
          {TABS.map(([v, l]) => {
            const n = counts?.[v];
            return (
              <button key={v} onClick={() => go({ statut: v, page: 0 })}
                className={`px-3 py-2.5 text-sm border-b-2 whitespace-nowrap ${status === v ? 'border-blue-600 text-blue-700 font-semibold' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                {tr(l)} {n != null && <span className="text-xs text-slate-400 ml-0.5">{n.toLocaleString()}</span>}
              </button>
            );
          })}
        </div>
      </PageHeader>
      <div className="px-5 sm:px-8 py-5 space-y-4">
        <div className="relative max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={searchHint ?? tr('Rechercher n°, libellé, réf. WMS…')} type="search"
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200" data-testid="doclist-search" />
          {loading && rows && <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400" />}
        </div>
        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          {rows === null ? <div className="p-10 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
            : rows.length === 0 ? (
              <div className="p-10 text-center text-slate-500"><Inbox className="mx-auto text-slate-300" size={32} />
                <div className="mt-2 text-sm">{q ? tr('Aucun résultat pour « {q} »', { q }) : status ? tr('Rien en « {s} »', { s: STATUS[status].label }) : tr('Rien pour l’instant')}</div></div>
            ) : (
              <div className={loading ? 'opacity-60 transition-opacity' : ''}>
                <ResizableTable id={basePath} columns={cols} rows={rows} onRowClick={(r) => navigate(`${basePath}/${r.code}`)} />
              </div>
            )}
          <Pager page={page} pageSize={PAGE_SIZE} total={res?.total ?? 0} onPage={(p) => { go({ page: p }); window.scrollTo({ top: 0 }); }} />
          {error && <div className="px-5 py-3 text-sm text-red-700">{error}</div>}
        </div>
      </div>
    </>
  );
}
