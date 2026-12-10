// Ligne de colis › informations de traçabilité (lot, DLC / DDM) : petite fenêtre ouverte depuis l'icône de la ligne.
// Ces informations ne changent pas le plan (pas de recalcul) ; elles vont sur les étiquettes SSCC des palettes.

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, CalendarClock } from 'lucide-react';
import { t, numLocale } from '../../../shared/i18n/core';

const cls = 'mt-1 w-full px-2.5 py-2 bg-white border border-slate-200 rounded-md text-base sm:text-sm outline-none focus:border-blue-400';

/** État de la ligne : 'missing' (exigé par la fiche article et absent), 'filled', ou '' (rien). */
export function lineInfoState(row, article) {
  const needBatch = !!article?.batch && !String(row.batch ?? '').trim();
  const needDate = !!article?.dateKind && !row.bestBefore;
  if (needBatch || needDate) return 'missing';
  return row.batch || row.bestBefore ? 'filled' : '';
}

/** Résumé court sous la référence : « L240417 · DLC 30/06/27 ». */
export function lineInfoText(row) {
  const kind = row.dateKind === '15' ? t('DDM') : t('DLC');
  const date = row.bestBefore ? new Date(`${row.bestBefore}T12:00:00`).toLocaleDateString(numLocale(), { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';
  return [row.batch, date && `${kind} ${date}`].filter(Boolean).join(' · ');
}

export function LineInfoButton({ row, article, onClick }) {
  const st = lineInfoState(row, article);
  const title = st === 'missing' ? t('Lot / date à renseigner (exigé par la fiche article)') : st === 'filled' ? lineInfoText(row) : t('Lot, DLC / DDM (facultatif)');
  return (
    <button type="button" onClick={onClick} title={title} aria-label={t('Lot et date de la ligne')} data-testid="line-info"
      className={`relative shrink-0 p-1 rounded hover:bg-slate-100 ${st === 'missing' ? 'text-amber-600' : st === 'filled' ? 'text-blue-600' : 'text-slate-300 hover:text-slate-500'}`}>
      <CalendarClock size={14} />
      {st === 'missing' && <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-500" />}
    </button>
  );
}

export default function LineInfoDialog({ row, article, onSave, onClose }) {
  const [f, setF] = useState({ batch: row.batch ?? '', bestBefore: row.bestBefore ?? '', dateKind: row.dateKind || article?.dateKind || '17' });
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const save = () => { onSave({ batch: f.batch.trim().slice(0, 20), bestBefore: f.bestBefore, dateKind: f.bestBefore ? f.dateKind : '' }); onClose(); };
  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl shadow-xl" onClick={(e) => e.stopPropagation()} data-testid="line-info-dialog">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200">
          <CalendarClock size={16} className="text-blue-600" />
          <div className="flex-1 min-w-0 font-semibold text-slate-900 truncate">{row.reference || t('Ligne de colis')}</div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700" aria-label={t('Fermer')}><X size={18} /></button>
        </div>
        <div className="p-4 space-y-3">
          <label className="block text-xs text-slate-600">{t('N° de lot')}{article?.batch && <span className="text-amber-700"> · {t('exigé')}</span>}
            <input value={f.batch} onChange={(e) => setF({ ...f, batch: e.target.value })} maxLength={20} autoFocus className={`${cls} font-jetbrains`} data-testid="li-batch" />
          </label>
          <div className="grid grid-cols-[7rem_1fr] gap-2">
            <label className="block text-xs text-slate-600">{t('Type')}
              <select value={f.dateKind} onChange={(e) => setF({ ...f, dateKind: e.target.value })} className={cls} data-testid="li-kind">
                <option value="17">{t('DLC')}</option><option value="15">{t('DDM')}</option>
              </select>
            </label>
            <label className="block text-xs text-slate-600">{t('Date')}{article?.dateKind && <span className="text-amber-700"> · {t('exigée')}</span>}
              <input type="date" value={f.bestBefore} onChange={(e) => setF({ ...f, bestBefore: e.target.value })} className={cls} data-testid="li-date" />
            </label>
          </div>
          <p className="text-[11px] text-slate-500">{t('Imprimés sur l’étiquette SSCC si la palette ne contient que ce lot. Ne modifie pas le plan de palettisation.')}</p>
        </div>
        <div className="flex justify-between gap-2 px-4 py-3 border-t border-slate-200">
          <button type="button" onClick={() => { onSave({ batch: '', bestBefore: '', dateKind: '' }); onClose(); }} className="text-sm text-slate-500 hover:text-red-600">{t('Effacer')}</button>
          <button type="button" onClick={save} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold" data-testid="li-save">{t('Enregistrer')}</button>
        </div>
      </div>
    </div>, document.body);
}
