// Ligne de colis › lots : répartition de la quantité de la ligne en lots (quantité, n° de lot, DLC / DDM).
// Ex. 5 colis = 2 du lot A + 1 du lot B + 2 du lot C. Ordinateur : fenêtre centrée ; téléphone : panneau du bas.
// Avec la règle « Une palette = un seul lot », chaque lot est palettisé séparément (sinon : étiquettes seules).

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, CalendarClock, Plus, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { lineLots, lotTotals } from '../../palettisation/lots';
import { t, numLocale } from '../../../shared/i18n/core';

const cell = 'w-full px-2.5 py-2 bg-white border border-slate-200 rounded-md text-base sm:text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const fmtDate = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(numLocale(), { day: '2-digit', month: '2-digit', year: '2-digit' }) : '');

/** État de la ligne : 'missing' (exigé par la fiche article et absent, ou colis sans lot), 'filled', ou ''. */
export function lineInfoState(row, article) {
  const lots = lineLots(row);
  const { rest } = lotTotals(row);
  const needBatch = !!article?.batch && (!lots.some((l) => l.batch) || rest > 0);
  const needDate = !!article?.dateKind && (!lots.some((l) => l.bestBefore) || rest > 0);
  if (needBatch || needDate) return 'missing';
  return lots.length ? 'filled' : '';
}

/** Résumé court sous la référence : « E1204 · DDM 30/09/27 » ou « 3 lots · 5 / 5 colis ». */
export function lineInfoText(row) {
  const lots = lineLots(row);
  if (!lots.length) return '';
  if (lots.length > 1) { const { qty, assigned } = lotTotals(row); return t('{n} lots · {a} / {q} colis', { n: lots.length, a: assigned, q: qty }); }
  const l = lots[0];
  const kind = l.dateKind === '15' ? t('DDM') : t('DLC');
  return [l.batch, l.bestBefore && `${kind} ${fmtDate(l.bestBefore)}`].filter(Boolean).join(' · ');
}

export function LineInfoButton({ row, article, onClick }) {
  const st = lineInfoState(row, article);
  const title = st === 'missing' ? t('Lots / dates à renseigner (exigé par la fiche article)') : st === 'filled' ? lineInfoText(row) : t('Lots, DLC / DDM (facultatif)');
  return (
    <button type="button" onClick={onClick} title={title} aria-label={t('Lots de la ligne')} data-testid="line-info"
      className={`relative shrink-0 p-1 rounded hover:bg-slate-100 ${st === 'missing' ? 'text-amber-600' : st === 'filled' ? 'text-blue-600' : 'text-slate-300 hover:text-slate-500'}`}>
      <CalendarClock size={14} />
      {st === 'missing' && <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-500" />}
    </button>
  );
}

const blank = (qty, kind) => ({ qty: String(qty || ''), batch: '', bestBefore: '', dateKind: kind });

export default function LineInfoDialog({ row, article, onSave, onClose }) {
  const qty = Math.max(0, Math.floor(Number(row.quantity) || 0));
  const kind0 = article?.dateKind || '17';
  const [lots, setLots] = useState(() => {
    const l = lineLots(row);
    return l.length ? l.map((x) => ({ ...x, qty: String(x.qty), dateKind: x.dateKind || kind0 })) : [blank(qty, kind0)];
  });
  const firstRef = useRef(null);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    firstRef.current?.focus();
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const assigned = lots.reduce((s, l) => s + (Math.floor(Number(l.qty)) || 0), 0);
  const rest = qty - assigned;
  const over = rest < 0;
  const set = (k, patch) => setLots((ls) => ls.map((l, i) => (i === k ? { ...l, ...patch } : l)));
  const add = () => setLots((ls) => [...ls, blank(Math.max(0, qty - ls.reduce((s, l) => s + (Math.floor(Number(l.qty)) || 0), 0)), ls.at(-1)?.dateKind || kind0)]);
  const remove = (k) => setLots((ls) => (ls.length > 1 ? ls.filter((_, i) => i !== k) : [blank(qty, kind0)]));
  const save = () => {
    if (over) return;
    const clean = lots.map((l) => ({ qty: Math.floor(Number(l.qty)) || 0, batch: l.batch.trim().slice(0, 20), bestBefore: l.bestBefore, dateKind: l.bestBefore ? l.dateKind : '' }))
      .filter((l) => l.qty > 0 && (l.batch || l.bestBefore));
    onSave({ lots: clean, batch: '', bestBefore: '', dateKind: '' });
    onClose();
  };
  const onKey = (e, k) => { if (e.key === 'Enter') { e.preventDefault(); if (k === lots.length - 1 && rest > 0) add(); else save(); } };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center sm:p-6" onClick={onClose}>
      <div className="bg-white w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl shadow-2xl" onClick={(e) => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-label={t('Lots de la ligne')} data-testid="line-info-dialog">
        {/* En-tête : article */}
        <div className="flex items-start gap-3 px-5 sm:px-6 py-4 border-b border-slate-200">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"><CalendarClock size={20} /></div>
          <div className="flex-1 min-w-0">
            <div className="font-bricolage font-bold text-lg text-slate-900 truncate">{row.reference || t('Ligne de colis')}</div>
            <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
              {article && <span className="font-jetbrains">{article.code}</span>}
              {article?.gtin && <span className="font-jetbrains">GTIN {article.gtin}</span>}
              <span>{t('{n} colis sur la ligne', { n: qty })}</span>
              {article?.batch && <span className="text-amber-700">{t('lot exigé')}</span>}
              {article?.dateKind && <span className="text-amber-700">{article.dateKind === '15' ? t('DDM exigée') : t('DLC exigée')}</span>}
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 -mr-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100" aria-label={t('Fermer')}><X size={20} /></button>
        </div>

        {/* Lots */}
        <div className="overflow-y-auto px-5 sm:px-6 py-4 space-y-3">
          <div className="hidden sm:grid grid-cols-[6rem_1fr_8.5rem_10rem_2rem] gap-2 text-[11px] font-jetbrains tracking-wider text-slate-500">
            <span>{t('QTÉ')}</span><span>{t('N° DE LOT')}</span><span>{t('TYPE')}</span><span>{t('DATE')}</span><span />
          </div>
          {lots.map((l, k) => (
            <div key={k} className="grid grid-cols-2 sm:grid-cols-[6rem_1fr_8.5rem_10rem_2rem] gap-2 items-end sm:items-center rounded-xl sm:rounded-none border sm:border-0 border-slate-200 p-3 sm:p-0" data-testid="li-lot">
              <label className="block text-xs text-slate-500"><span className="sm:hidden">{t('Quantité')}</span>
                <input ref={k === 0 ? firstRef : null} value={l.qty} onChange={(e) => set(k, { qty: e.target.value.replace(/\D/g, '').slice(0, 6) })} onKeyDown={(e) => onKey(e, k)}
                  inputMode="numeric" className={`${cell} mt-1 sm:mt-0 text-right font-jetbrains`} data-testid="li-qty" aria-label={t('Quantité')} />
              </label>
              <label className="block text-xs text-slate-500"><span className="sm:hidden">{t('N° de lot')}</span>
                <input value={l.batch} onChange={(e) => set(k, { batch: e.target.value })} onKeyDown={(e) => onKey(e, k)} maxLength={20}
                  className={`${cell} mt-1 sm:mt-0 font-jetbrains`} placeholder={t('ex. L240417')} data-testid="li-batch" aria-label={t('N° de lot')} />
              </label>
              <label className="block text-xs text-slate-500"><span className="sm:hidden">{t('Type')}</span>
                <select value={l.dateKind || kind0} onChange={(e) => set(k, { dateKind: e.target.value })} className={`${cell} mt-1 sm:mt-0`} data-testid="li-kind" aria-label={t('Type de date')}>
                  <option value="17">{t('DLC')}</option><option value="15">{t('DDM')}</option>
                </select>
              </label>
              <label className="block text-xs text-slate-500"><span className="sm:hidden">{t('Date')}</span>
                <input type="date" value={l.bestBefore} onChange={(e) => set(k, { bestBefore: e.target.value })} onKeyDown={(e) => onKey(e, k)}
                  className={`${cell} mt-1 sm:mt-0`} data-testid="li-date" aria-label={t('Date')} />
              </label>
              <button type="button" onClick={() => remove(k)} className="col-span-2 sm:col-span-1 justify-self-end p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                aria-label={t('Supprimer le lot')} title={t('Supprimer le lot')}><Trash2 size={16} /></button>
            </div>
          ))}
          <button type="button" onClick={add} className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 px-1 py-1" data-testid="li-add">
            <Plus size={16} /> {t('Ajouter un lot')}
          </button>
          <p className="text-[11px] text-slate-500">{t('Avec la règle « Palettes complètes par lot », chaque lot forme ses propres palettes. Lot et date vont sur l’étiquette SSCC des palettes d’un seul lot.')}</p>
        </div>

        {/* Bilan + actions */}
        <div className="px-5 sm:px-6 py-3 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex flex-col sm:flex-row sm:items-center gap-3">
          <div className={`flex-1 flex items-center gap-2 text-sm ${over ? 'text-red-700' : rest > 0 ? 'text-amber-700' : 'text-green-700'}`} data-testid="li-total">
            {over || rest > 0 ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
            <span>
              <b className="font-jetbrains">{assigned} / {qty}</b> {t('colis répartis')}
              {over ? ` · ${t('{n} de trop', { n: -rest })}` : rest > 0 ? ` · ${t('{n} sans lot', { n: rest })}` : ''}
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => { onSave({ lots: [], batch: '', bestBefore: '', dateKind: '' }); onClose(); }} className="px-3 py-2 text-sm text-slate-500 hover:text-red-600">{t('Tout effacer')}</button>
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700">{t('Annuler')}</button>
            <button type="button" onClick={save} disabled={over} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold disabled:opacity-50" data-testid="li-save">{t('Enregistrer')}</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
