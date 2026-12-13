// Pagination des listes de l'espace : « 51–100 sur 1 234 », précédent / suivant.
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { t as tr, numLocale } from '../shared/i18n/core';

export default function Pager({ page, pageSize, total, onPage }) {
  if (!total || total <= pageSize) return null;
  const last = Math.ceil(total / pageSize) - 1;
  const fmt = (n) => n.toLocaleString(numLocale());
  const btn = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white';
  return (
    <nav className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 text-sm" aria-label={tr('Pagination')} data-testid="pager">
      <span className="text-slate-500">{tr('{a}–{b} sur {n}', { a: fmt(page * pageSize + 1), b: fmt(Math.min(total, (page + 1) * pageSize)), n: fmt(total) })}</span>
      <span className="flex gap-1.5">
        <button type="button" className={btn} disabled={page <= 0} onClick={() => onPage(page - 1)}><ChevronLeft size={15} /><span className="hidden sm:inline">{tr('Précédents')}</span></button>
        <button type="button" className={btn} disabled={page >= last} onClick={() => onPage(page + 1)} data-testid="pager-next"><span className="hidden sm:inline">{tr('Suivants')}</span><ChevronRight size={15} /></button>
      </span>
    </nav>
  );
}
