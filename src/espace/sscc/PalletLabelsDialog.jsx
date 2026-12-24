// Palettisation › Étiquettes SSCC : une étiquette GS1 par palette du plan, remplie depuis les paramètres
// (site, destination, article). Les SSCC sont réservés au compteur partagé à la première impression, puis
// réutilisés tant que la palette ne change pas ; une palette modifiée par un nouveau calcul reçoit un
// nouveau SSCC (l'ancien est annulé, jamais réutilisé).

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Download, Loader2, AlertTriangle, CheckCircle2, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useEspace } from '../useEspace';
import { palletLabelsOf, assignPalletLabels, markPalletLabelsPrinted, getSsccCounter } from '../data';
import { Btn } from '../ui';
import { ssccRefs, workspaceInput, addressBlock } from '../../outils/etiquette-sscc/workspace';
import { palletInput, planAssignments, palletSignature } from '../../outils/etiquette-sscc/pallets';
import { buildLabels, toZpl, MAX_COMPACT } from '../../outils/etiquette-sscc/label';
import { printOnly } from '../../shared/print/printOnly';
import { makeSscc, formatSscc } from '../../outils/etiquette-sscc/gs1';
import { LabelView, PrintSheet } from '../../outils/etiquette-sscc/LabelView';
import { imperial } from '../../shared/units/units';
import { t as tr } from '../../shared/i18n/core';
import ScrollX from '../../shared/ui/ScrollX';

const WARN = {
  destUnknown: () => tr('destination absente des paramètres : adresse et GLN non repris'),
  batchMissing: (ref) => tr('n° de lot manquant : {r}', { r: ref }),
  dateMissing: (ref) => tr('DLC / DDM manquante : {r}', { r: ref }),
  compact: () => tr('mise en page resserrée pour tenir sur l’étiquette (SSCC et contenu toujours en code-barres)'),
  severalLots: () => tr('plusieurs lots ou dates sur la palette : non imprimés en code-barres'),
  orderMissing: () => tr('n° de commande exigé par ce client : renseignez-le dans l’en-tête (Réf. WMS / ERP)'),
};
const StateBadge = ({ stored }) => (
  <span className={`ml-1.5 text-[10px] rounded px-1 py-0.5 font-sans ${stored ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'}`}>{stored ? tr('attribué') : tr('nouveau')}</span>
);
const RowContent = ({ r }) => (r.input.gtin
  ? <span className="font-jetbrains break-words">{r.input.gtin} × {r.input.units}{r.input.batch ? ` · ${tr('lot')} ${r.input.batch}` : ''}{r.input.date ? ` · ${r.input.dateKind === '15' ? tr('DDM') : tr('DLC')} ${r.input.date}` : ''}</span>
  : <span>{r.input.description}</span>);
/** Alertes d'une palette : bloquantes en rouge, mises en page dégradées en orange. */
function RowNotes({ r, tooTall, format }) {
  const list = [...r.warnings, ...r.errors.map((e) => `err:${e}`), ...(tooTall ? ['tooTall'] : [])];
  return list.map((w) => {
    const red = w === 'orderMissing' || w.startsWith('err:') || w === 'tooTall';
    const text = w === 'tooTall' ? (format === 'A6' ? tr('trop d’informations pour ce format : choisissez A5') : tr('trop d’informations même en A5 : raccourcissez l’adresse du client ou la désignation'))
      : w.startsWith('err:') ? tr('donnée invalide : {f}', { f: w.slice(4) }) : WARN[w.split(':')[0]]?.(w.split(':').slice(1).join(':')) ?? w;
    return <div key={w} className={`flex items-start gap-1 mt-0.5 ${red ? 'text-red-700' : 'text-amber-700'}`}><AlertTriangle size={11} className="mt-0.5 shrink-0" /><span>{text}</span></div>;
  });
}
const inputCls = 'w-full px-2.5 py-2 bg-white border border-slate-200 rounded-md text-sm outline-none focus:border-blue-400';

export default function PalletLabelsDialog({ doc, items, onClose }) {
  const { org } = useEspace();
  const navigate = useNavigate();
  const refs = useMemo(() => ssccRefs(items), [items]);
  const pallets = useMemo(() => doc.result?.plan?.base?.pallets ?? [], [doc]);
  const prefix = refs.settings.prefix;
  const ext = Number(refs.settings.extension) || 0;

  const [stored, setStored] = useState(null);
  const [next, setNext] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [printed, setPrinted] = useState(false);
  const [overflow, setOverflow] = useState({});
  // Étiquette trop pleine : livraison (1), poids (2) en clair, puis texte resserré (3, 4) avant toute alerte (priorités GS1).
  const [levels, setLevels] = useState({});
  const levelsRef = useRef(levels);
  levelsRef.current = levels;
  const onOverflow = (id, over) => {
    // Niveau lu dans la dernière valeur (pas celle du rendu où la mesure a été branchée) et plafonné.
    if (over && (levelsRef.current[id] ?? 0) < MAX_COMPACT) {
      setLevels((l) => ((l[id] ?? 0) >= MAX_COMPACT ? l : { ...l, [id]: (l[id] ?? 0) + 1 }));
      return;
    }
    setOverflow((o) => (!!o[id] === over ? o : { ...o, [id]: over }));
  };
  const [opts, setOpts] = useState(() => ({
    site: (refs.sites.find((s) => s.isDefault) ?? refs.sites[0])?.code ?? '',
    format: refs.settings.format,
  }));
  const set = (p) => { setOpts((o) => ({ ...o, ...p })); setLevels({}); setOverflow({}); };

  const load = async () => {
    try {
      const [s, n] = await Promise.all([palletLabelsOf(doc.id), prefix ? getSsccCounter(org.id, prefix) : null]);
      setStored(s); setNext(n ?? 1);
    } catch (e) { setError(e.message); setStored([]); }
  };
  useEffect(() => { load(); }, [doc.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const plan = useMemo(() => planAssignments(pallets, stored ?? []), [pallets, stored]);
  const site = refs.sites.find((s) => s.code === opts.site) ?? null;
  const base = useMemo(() => ({ ...workspaceInput(refs, imperial() ? 'lb' : 'kg'), from: addressBlock(site, site?.country), format: opts.format }), [refs, site, opts.format]);

  // Une ligne par palette : SSCC (attribué ou provisoire), formulaire, étiquette, alertes.
  const rows = useMemo(() => {
    let k = 0;
    return pallets.map((p) => {
      const s = plan.reuse.get(p.id);
      const sscc = s ? s.sscc : prefix && next != null ? makeSscc(ext, prefix, next + k++) : '';
      const { input, dest, warnings } = palletInput(p, sscc, refs, { base, order: doc.external_id ?? '', lines: doc.input?.rows ?? [], siteCountry: site?.country });
      if (dest?.orderRequired && !input.order.trim()) warnings.push('orderMissing');
      input.compact = levels[p.id] ?? 0;
      // Une seule mention, quel que soit le niveau de resserrement (détail dans l'aperçu).
      if (input.compact >= 2 || (input.compact >= 1 && input.shipBarcodes)) warnings.push('compact');
      const built = sscc ? buildLabels(input) : { labels: [], errors: [] };
      const copies = dest?.copies ?? refs.settings.copies;
      return { p, stored: s ?? null, sscc, input, label: built.labels[0] ?? null, errors: built.errors, warnings, copies };
    });
  }, [pallets, plan, prefix, next, ext, refs, base, doc.external_id, doc.input, site, levels]);

  const blocking = rows.filter((r) => r.errors.length || r.warnings.includes('orderMissing') || overflow[r.p.id]);
  const canPrint = !!prefix && pallets.length > 0 && stored != null && next != null && !blocking.length;

  /** Attribue les SSCC manquants (et annule ceux des palettes modifiées) : renvoie les lignes définitives. */
  const ensure = async () => {
    if (!plan.fresh.length && !plan.cancel.length) return rows;
    const fresh = rows.filter((r) => !r.stored);
    const inserted = await assignPalletLabels(org.id, {
      cancelIds: plan.cancel.map((c) => c.id), prefix, count: fresh.length,
      makeRows: (first) => fresh.map((r, i) => ({
        status: 'active', print_count: 0, sscc: makeSscc(ext, prefix, first + i), palletization_id: doc.id, palletization_code: doc.code, pallet_ref: r.p.id,
        signature: palletSignature(r.p), destination: r.p.destination || null, gross_weight: Math.round(r.p.totalWeight * 10) / 10,
        contents: r.p.contents.map((c) => ({ reference: c.reference, quantity: c.quantity, ...(r.input.gtin ? { gtin: r.input.gtin } : {}) })),
      })),
    });
    const all = [...(stored ?? []).filter((s) => !plan.cancel.some((c) => c.id === s.id)), ...plan.cancel.map((c) => ({ ...c, status: 'cancelled' })), ...inserted];
    setStored(all);
    const n = await getSsccCounter(org.id, prefix); setNext(n ?? 1);
    const byRef = new Map(all.filter((s) => s.status === 'active').map((s) => [s.pallet_ref, s]));
    return rows.map((r) => {
      const s = byRef.get(r.p.id);
      const input = { ...r.input, ssccList: s.sscc };
      return { ...r, stored: s, sscc: s.sscc, input, label: buildLabels(input).labels[0] };
    });
  };

  const run = async (kind) => {
    setBusy(kind); setError('');
    try {
      const final = await ensure();
      if (kind === 'print') {
        setPrinted(true);
        await new Promise((res) => setTimeout(res, 500)); // codes-barres de la feuille d'impression
        printOnly('sscc');
      } else {
        const dpi = kind === 'zpl300' ? 300 : 203;
        const zpl = final.map((r) => toZpl([r.label], { ...r.input, copies: r.copies }, dpi)).join('\n');
        const url = URL.createObjectURL(new Blob([zpl], { type: 'text/plain' }));
        Object.assign(document.createElement('a'), { href: url, download: `sscc-${doc.code}.zpl` }).click();
        URL.revokeObjectURL(url);
      }
      await markPalletLabelsPrinted(final.map((r) => r.stored));
      setStored((st) => (st ?? []).map((s) => (final.some((r) => r.stored.id === s.id) ? { ...s, print_count: (s.print_count ?? 0) + 1, printed_at: new Date().toISOString() } : s)));
    } catch (e) { setError(e.message); }
    setBusy('');
  };

  const pages = printed || plan.fresh.length === 0 ? rows.filter((r) => r.label).flatMap((r) => Array.from({ length: Math.max(1, r.copies) }, (_, c) => ({ key: `${r.p.id}-${c}`, label: r.label, input: r.input }))) : [];
  const totalPages = rows.reduce((n, r) => n + Math.max(1, r.copies), 0);
  const goSettings = (page) => { onClose(); navigate(`/app/parametres/references/${page}`); };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-start sm:items-center justify-center p-2 sm:p-4 print:hidden" onClick={busy ? undefined : onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-5xl max-h-[95vh] flex flex-col" onClick={(e) => e.stopPropagation()} data-testid="pallet-labels">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200">
          <div className="flex-1 min-w-0">
            <div className="font-bricolage font-bold text-lg text-slate-900">{tr('Étiquettes SSCC')} · {doc.code}</div>
            <div className="text-xs text-slate-500">{tr('{n} palette(s) · {p} page(s) à imprimer', { n: pallets.length, p: totalPages })}</div>
          </div>
          <button onClick={onClose} disabled={!!busy} className="p-1.5 text-slate-400 hover:text-slate-700" aria-label={tr('Fermer')}><X size={20} /></button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {!prefix && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800 flex flex-wrap items-center gap-2">
              <AlertTriangle size={15} /> {tr('Renseignez d’abord votre préfixe GS1 : il faut un préfixe pour attribuer des SSCC.')}
              <button onClick={() => goSettings('sscc')} className="underline font-medium inline-flex items-center gap-1"><Settings size={13} />{tr('Paramètres › Étiquettes SSCC')}</button>
            </div>
          )}
          {!pallets.length && <div className="text-sm text-slate-600">{tr('Lancez d’abord le calcul de palettisation.')}</div>}

          {pallets.length > 0 && (
            <div className="grid grid-cols-2 gap-3 max-w-xl">
              <label className="block text-xs text-slate-600">{tr('Expéditeur')}
                <select value={opts.site} onChange={(e) => set({ site: e.target.value })} className={`mt-1 ${inputCls}`} data-testid="pl-site">
                  <option value="">{tr('— aucun —')}</option>
                  {refs.sites.map((s) => <option key={s.code} value={s.code}>{s.code} · {s.label}</option>)}
                </select>
              </label>
              <label className="block text-xs text-slate-600">{tr('Format')}
                <select value={opts.format} onChange={(e) => set({ format: e.target.value })} className={`mt-1 ${inputCls}`} data-testid="pl-format">
                  <option value="A5">A5 · 148 × 210 mm</option><option value="A6">A6 · 105 × 148 mm</option>
                </select>
              </label>
            </div>
          )}

          {stored == null && pallets.length > 0 ? <div className="flex justify-center py-6 text-slate-400"><Loader2 className="animate-spin" /></div> : pallets.length > 0 && (
            <>
              {plan.cancel.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800" data-testid="pl-changed">
                  {tr('Le plan a changé depuis la dernière impression : {n} SSCC seront annulés et remplacés. Retirez les anciennes étiquettes des palettes concernées.', { n: plan.cancel.length })}
                </div>
              )}
              {/* Écran large : tableau ; mobile : une carte par palette. */}
              <ScrollX className="hidden sm:block rounded-xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500"><tr>
                    <th className="text-left font-medium px-3 py-2">{tr('Palette')}</th><th className="text-left font-medium px-3 py-2">SSCC</th>
                    <th className="text-left font-medium px-3 py-2">{tr('Destination')}</th><th className="text-left font-medium px-3 py-2">{tr('Contenu')}</th>
                    <th className="text-right font-medium px-3 py-2">{tr('Poids brut')}</th><th className="text-right font-medium px-3 py-2">{tr('Ex.')}</th>
                  </tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.p.id} className="border-t border-slate-100 align-top" data-testid="pl-row">
                        <td className="px-3 py-2 font-jetbrains text-xs whitespace-nowrap">{r.p.id}</td>
                        <td className="px-3 py-2 font-jetbrains text-xs whitespace-nowrap">{r.sscc ? formatSscc(r.sscc, prefix.length || 7) : '—'}<StateBadge stored={r.stored} /></td>
                        <td className="px-3 py-2">{r.p.destination || '—'}</td>
                        <td className="px-3 py-2 text-xs text-slate-600"><RowContent r={r} /><RowNotes r={r} tooTall={overflow[r.p.id]} format={opts.format} /></td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">{r.input.weight} {r.input.weightUnit}</td>
                        <td className="px-3 py-2 text-right">{r.copies}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollX>
              <ul className="sm:hidden space-y-2" data-testid="pl-cards">
                {rows.map((r) => (
                  <li key={r.p.id} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-jetbrains text-xs text-slate-700">{r.p.id}</span>
                      <span className="text-xs text-slate-500">{r.p.destination || '—'} · {r.input.weight} {r.input.weightUnit} · {tr('{n} ex.', { n: r.copies })}</span>
                    </div>
                    <div className="mt-1 font-jetbrains text-xs">{r.sscc ? formatSscc(r.sscc, prefix.length || 7) : '—'}<StateBadge stored={r.stored} /></div>
                    <div className="mt-1 text-xs text-slate-600"><RowContent r={r} /><RowNotes r={r} tooTall={overflow[r.p.id]} format={opts.format} /></div>
                  </li>
                ))}
              </ul>
              {/* Aperçu de toutes les étiquettes (et contrôle : rien ne dépasse du format). */}
              <div className="flex flex-wrap gap-3">
                {rows.filter((r) => r.label).slice(0, 60).map((r) => (
                  <div key={r.p.id} className="shadow-sm border border-slate-200" style={{ zoom: opts.format === 'A5' ? 0.42 : 0.55 }} title={r.p.id}>
                    <LabelView label={r.label} input={r.input} onOverflow={(v) => onOverflow(r.p.id, v)} />
                  </div>
                ))}
              </div>
            </>
          )}
          {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2" data-testid="pl-error">{error}</div>}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-t border-slate-200">
          <span className="flex-1 text-xs text-slate-500">
            {printed ? <span className="inline-flex items-center gap-1 text-green-700"><CheckCircle2 size={13} />{tr('SSCC enregistrés : réimprimer ne consomme pas de nouveau numéro.')}</span>
              : plan.fresh.length ? tr('{n} nouveau(x) SSCC réservé(s) au compteur partagé à l’impression.', { n: plan.fresh.length }) : tr('Tous les SSCC sont déjà attribués : réimpression à l’identique.')}
          </span>
          <Btn variant="ghost" disabled={!canPrint || !!busy} onClick={() => run('zpl203')}><Download size={14} /> ZPL 203 dpi</Btn>
          <Btn variant="ghost" disabled={!canPrint || !!busy} onClick={() => run('zpl300')}><Download size={14} /> ZPL 300 dpi</Btn>
          <Btn disabled={!canPrint || !!busy} onClick={() => run('print')} data-testid="pl-print">{busy === 'print' ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} />} {tr('Imprimer ({n} pages)', { n: totalPages })}</Btn>
        </div>
      </div>
      {pages.length > 0 && <PrintSheet format={opts.format} pages={pages} />}
    </div>, document.body);
}
