// Chargement › Liste de colisage et avis d'expédition (DESADV).
// Palettes des palettisations reliées (SSCC, articles, lots, dates, poids) + colis saisis directement,
// groupés par destination, limités à ce qui est chargé dans le plan. Sorties : liste de colisage A4 imprimable (une page par destination, à signer),
// tableur CSV (WMS / ERP / Excel) et fichier EDI DESADV EANCOM D96A (plateforme EDI de la centrale).

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, FileSpreadsheet, FileCode2, Loader2, AlertTriangle, Settings, Tag } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { shipmentDispatchData } from '../data';
import { Btn, fmtDate } from '../ui';
import { ssccRefs, addressBlock } from '../../outils/etiquette-sscc/workspace';
import { buildDispatch, dispatchCsv, desadvEdifact, latin1Bytes } from '../../outils/etiquette-sscc/dispatch';
import { loadingOf } from '../../outils/optimiseur-chargement/loaded';
import { formatSscc } from '../../outils/etiquette-sscc/gs1';
import { kgToW, weightUnit, imperial } from '../../shared/units/units';
import { t as tr, getCurrentLang } from '../../shared/i18n/core';
import { printOnly, printCss } from '../../shared/print/printOnly';
import ScrollX from '../../shared/ui/ScrollX';

const WARN = {
  noPlan: () => tr('Plan non calculé : toutes les lignes saisies sont reprises. Calculez le plan pour ne lister que ce qui est chargé.'),
  leftOut: (v) => { const [pz, refs] = split(v); return tr('{pz} : palettes non chargées, absentes de la liste et du DESADV : {refs}.', { pz, refs }); },
  leftOutLoose: (n) => tr('{n} colis non chargé(s) dans le plan : absents de la liste et du DESADV.', { n }),
  unsure: (v) => { const [pz, n, m] = v.split(':'); return tr('{pz} : {n} palettes chargées sur {m}, réparties entre plusieurs camions. Vérifiez lesquelles avant d’envoyer le DESADV.', { pz, n, m }); },
  unlabeled: (pz) => tr('{pz} : palettes sans SSCC — imprimez leurs étiquettes depuis la palettisation.', { pz }),
  lotsUnknown: (ref) => tr('{r} : plusieurs lots sur la ligne, répartition par palette inconnue (cochez « Palettes complètes par lot » dans la palettisation).', { r: ref }),
  noGln: (name) => tr('{d} : pas de GLN, exclue du DESADV (Paramètres › Agences).', { d: name }),
  noSiteGln: () => tr('Site expéditeur sans GLN : DESADV impossible (Paramètres › Sites).'),
};
/** « PZ-1:PAL-001, PAL-002 » → [« PZ-1 », « PAL-001, PAL-002 »] */
function split(v) { const i = v.indexOf(':'); return [v.slice(0, i), v.slice(i + 1)]; }
const warnText = (w) => { const [k, ...v] = w.split(':'); return WARN[k]?.(v.join(':')) ?? w; };
const DATE_KIND = { 15: () => tr('DDM'), 17: () => tr('DLC') };
const fmtW = (kg) => `${(Math.round(kgToW(kg) * 10) / 10).toLocaleString(getCurrentLang() === 'en' ? 'en-US' : 'fr-FR')} ${weightUnit()}`;
const dayOf = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const download = (name, data, type) => {
  const url = URL.createObjectURL(new Blob([data], { type }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};

/** Tableau des palettes et colis d'une destination (aperçu et impression). */
function GroupTable({ g, print = false }) {
  const cell = print ? 'px-1.5 py-1 border border-slate-400' : 'px-2 py-1.5';
  const rows = [
    ...g.pallets.flatMap((p) => p.lines.map((l, k) => ({ key: `${p.pzCode}-${p.ref}-${k}`, p: k === 0 ? p : null, span: p.lines.length, l }))),
    ...g.loose.map((l, k) => ({ key: `loose-${k}`, p: undefined, l })),
  ];
  return (
    <table className={`w-full ${print ? 'text-[8.5pt] border-collapse' : 'text-xs'}`}>
      <thead className={print ? '' : 'bg-slate-50 text-slate-500'}>
        <tr>{[tr('SSCC'), tr('Palette'), tr('Article'), 'GTIN', tr('Lot'), tr('Date'), tr('Colis'), tr('Poids brut')].map((h) => (
          <th key={h} className={`${cell} text-left font-medium whitespace-nowrap`}>{h}</th>))}</tr>
      </thead>
      <tbody>
        {rows.map(({ key, p, span, l }) => (
          <tr key={key} className={print ? '' : 'border-t border-slate-100 align-top'}>
            {p !== null && (
              <>
                <td rowSpan={p ? span : 1} className={`${cell} font-jetbrains whitespace-nowrap`}>{p?.sscc ? formatSscc(p.sscc) : p ? <span className="text-amber-700">{tr('à étiqueter')}</span> : '—'}</td>
                <td rowSpan={p ? span : 1} className={`${cell} whitespace-nowrap`}>{p ? <>{p.ref}<div className="text-[10px] text-slate-500">{p.pzCode}{p.support ? ` · ${p.support}` : ''}</div></> : <span className="text-slate-500">{tr('hors palettisation')}</span>}</td>
              </>
            )}
            <td className={`${cell} ${print ? '' : 'min-w-[170px]'}`}>{l.description}{l.articleCode && l.articleCode !== l.description && <span className="text-slate-500"> · {l.articleCode}</span>}</td>
            <td className={`${cell} font-jetbrains whitespace-nowrap`}>{l.gtin || '—'}</td>
            <td className={`${cell} font-jetbrains`}>{l.batch || '—'}</td>
            <td className={`${cell} whitespace-nowrap`}>{l.bestBefore ? `${DATE_KIND[l.dateKind]?.() ?? ''} ${dayOf(l.bestBefore)}` : '—'}</td>
            <td className={`${cell} text-right font-jetbrains`}>{l.qty}</td>
            {p !== null && <td rowSpan={p ? span : 1} className={`${cell} text-right font-jetbrains whitespace-nowrap`}>{p?.grossKg ? fmtW(p.grossKg) : '—'}</td>}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className={print ? 'font-bold' : 'border-t border-slate-200 font-medium text-slate-800'}>
          <td colSpan={6} className={cell}>{tr('Total : {p} palette(s)', { p: g.totals.pallets })}</td>
          <td className={`${cell} text-right font-jetbrains`}>{g.totals.units}</td>
          <td className={`${cell} text-right font-jetbrains whitespace-nowrap`}>{fmtW(g.totals.grossKg)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

/** Liste de colisage A4 : une page par destination, avec cadres de signature. */
function PackingListPrint({ d, carrierLabel, vehicle }) {
  if (typeof document === 'undefined') return null;
  const s = d.shipment;
  const country = d.site?.country ?? '';
  return createPortal(
    <div className="pl-print" aria-hidden="true">
      <style>{`${printCss('packing', 'pl-print')}@media screen{.pl-print{display:none}}@media print{@page{size:A4;margin:12mm}.pl-print .pl-page{padding-right:1.5mm;break-after:page;page-break-after:always;font-family:Arial,sans-serif;color:#000}.pl-print .pl-page:last-child{break-after:auto}}`}</style>
      {d.groups.map((g) => (
        <div key={g.key} className="pl-page">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8mm' }}>
            <div>
              <div style={{ fontSize: '16pt', fontWeight: 700 }}>{tr('Liste de colisage')}</div>
              <div style={{ fontSize: '9pt', marginTop: '1mm' }}>{tr('Chargement')} <b>{s.code}</b>{s.external_id ? ` · ${tr('Réf.')} ${s.external_id}` : ''}</div>
              {g.orders.length > 0 && <div style={{ fontSize: '9pt' }}>{tr('Commande(s)')} : <b>{g.orders.join(', ')}</b></div>}
            </div>
            <div style={{ fontSize: '9pt', textAlign: 'right' }}>
              <div>{tr('Départ')} : <b>{s.departure_at ? fmtDate(s.departure_at) : '—'}</b></div>
              {carrierLabel && <div>{tr('Transporteur')} : <b>{carrierLabel}</b></div>}
              {vehicle && <div>{tr('Véhicule')} : {vehicle}</div>}
              <div>{tr('Imprimé le {d}', { d: fmtDate(new Date()) })}</div>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6mm', margin: '5mm 0', fontSize: '9pt' }}>
            <div style={{ border: '1px solid #000', padding: '2.5mm' }}>
              <div style={{ fontSize: '7pt', textTransform: 'uppercase' }}>{tr('Expéditeur')}</div>
              <div style={{ whiteSpace: 'pre-line', fontWeight: 700 }}>{addressBlock(d.site, country) || '—'}</div>
              {d.site?.gln && <div>GLN {d.site.gln}</div>}
            </div>
            <div style={{ border: '1px solid #000', padding: '2.5mm' }}>
              <div style={{ fontSize: '7pt', textTransform: 'uppercase' }}>{tr('Destinataire')}</div>
              <div style={{ whiteSpace: 'pre-line', fontWeight: 700 }}>{addressBlock(g.dest, country) || g.name}</div>
              {g.dest?.gln && <div>GLN {g.dest.gln}</div>}
            </div>
          </div>
          <GroupTable g={g} print />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4mm', marginTop: '8mm', fontSize: '8pt' }}>
            {[tr('Expéditeur'), tr('Transporteur'), tr('Destinataire : reçu conforme / réserves')].map((h) => (
              <div key={h} style={{ border: '1px solid #000', height: '26mm', padding: '2mm' }}>{h}<div style={{ marginTop: '1mm' }}>{tr('Nom, date, signature')}</div></div>
            ))}
          </div>
        </div>
      ))}
    </div>, document.body);
}

export default function DispatchDialog({ doc, items, carrierLabel, onClose }) {
  const navigate = useNavigate();
  const refs = useMemo(() => ssccRefs(items), [items]);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [siteCode, setSiteCode] = useState(() => (refs.sites.find((s) => s.isDefault) ?? refs.sites[0])?.code ?? '');
  const [printing, setPrinting] = useState(false);
  useEffect(() => { shipmentDispatchData(doc).then(setData).catch((e) => { setError(e.message); setData({ palletizations: [], labels: [] }); }); }, [doc]);

  const site = refs.sites.find((s) => s.code === siteCode) ?? null;
  const d = useMemo(() => (data ? buildDispatch({
    shipment: { code: doc.code, label: doc.label, external_id: doc.external_id, departure_at: doc.departure_at, carrier: carrierLabel || doc.carrier, vehicle: doc.result?.summary?.vehicle, rows: doc.input?.rows ?? [] },
    palletizations: data.palletizations, labels: data.labels, refs, site, loaded: loadingOf(doc),
  }) : null), [data, doc, refs, site, carrierLabel]);
  const edi = useMemo(() => (d ? desadvEdifact(d) : null), [d]);
  const vehicle = doc.result?.summary?.vehicle ?? '';

  const print = async () => { setPrinting(true); await new Promise((r) => setTimeout(r, 150)); printOnly('packing'); setPrinting(false); };
  const csv = () => download(`colisage-${doc.code}.csv`, dispatchCsv(d, getCurrentLang() === 'en' ? 'en' : 'fr'), 'text/csv;charset=utf-8');
  const desadv = () => {
    // Palettes supposées : le nombre est juste, pas forcément les SSCC ; l'utilisateur décide.
    if (d.unsure && !window.confirm(tr('On ne sait pas exactement quelles palettes sont chargées (voir l’alerte en jaune). Créer quand même le DESADV ?'))) return; // eslint-disable-line no-alert
    edi.files.forEach((f, i) => download(`desadv-${doc.code}${edi.files.length > 1 ? `-${i + 1}` : ''}.edi`, latin1Bytes(f.edi), 'application/edifact'));
  };
  const goSettings = (page) => { onClose(); navigate(`/app/parametres/references/${page}`); };
  const empty = d && !d.groups.length;
  const ediHint = !edi?.files.length ? tr('Il faut un GLN pour le site expéditeur et pour au moins une destination.') : tr('{n} destination(s) : {d}', { n: edi.files.reduce((n, f) => n + f.names.length, 0), d: edi.files.flatMap((f) => f.names).join(', ') });

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-start sm:items-center justify-center p-2 sm:p-4 print:hidden" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[95vh] flex flex-col" onClick={(e) => e.stopPropagation()} data-testid="dispatch-dialog" role="dialog" aria-modal="true" aria-labelledby="dispatch-title">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200">
          <div className="flex-1 min-w-0">
            <div id="dispatch-title" className="font-bricolage font-bold text-lg text-slate-900">{tr('Liste de colisage et DESADV')} · {doc.code}</div>
            {d && <div className="text-xs text-slate-500">{tr('{g} destination(s) · {p} palette(s) · {u} colis · {w}', { g: d.groups.length, p: d.totals.pallets, u: d.totals.units, w: fmtW(d.totals.grossKg) })}</div>}
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700" aria-label={tr('Fermer')}><X size={20} /></button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {!d && <div className="py-10 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>}
          {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          {d && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label className="flex items-center gap-2 text-slate-600">{tr('Expéditeur')}
                <select value={siteCode} onChange={(e) => setSiteCode(e.target.value)} className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-sm">
                  {!refs.sites.length && <option value="">{tr('— aucun site')}</option>}
                  {refs.sites.map((s) => <option key={s.code} value={s.code}>{s.label}{s.gln ? '' : ` (${tr('sans GLN')})`}</option>)}
                </select>
              </label>
              <button onClick={() => goSettings('sites')} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-blue-700"><Settings size={13} />{tr('Sites et destinations')}</button>
            </div>
          )}
          {d && d.warnings.length > 0 && (
            <ul className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 space-y-1" data-testid="dispatch-warnings">
              {d.warnings.map((w) => (
                <li key={w} className="flex gap-1.5"><AlertTriangle size={13} className="mt-0.5 shrink-0" />
                  <span>{warnText(w)}{w.startsWith('unlabeled:') && <> <Link to={`/app/palettisations/${w.slice(10)}`} onClick={onClose} className="inline-flex items-center gap-0.5 font-medium underline"><Tag size={11} />{tr('Ouvrir')}</Link></>}</span>
                </li>
              ))}
            </ul>
          )}
          {empty && <div className="py-8 text-center text-sm text-slate-500" data-testid="dispatch-empty">{d.warnings.some((w) => w.startsWith('leftOut'))
            ? tr('Rien n’est chargé dans le plan : ni liste de colisage, ni DESADV.') : tr('Aucune palette ni aucun colis dans ce chargement.')}</div>}
          {d?.groups.map((g) => (
            <section key={g.key} className="rounded-xl border border-slate-200 overflow-clip">
              <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <h3 className="font-medium text-slate-900">{g.name}</h3>
                <span className="text-xs text-slate-500">{[g.dest?.city, g.dest?.gln && `GLN ${g.dest.gln}`, g.orders.length && `${tr('Commande(s)')} ${g.orders.join(', ')}`].filter(Boolean).join(' · ')}</span>
              </header>
              <ScrollX><GroupTable g={g} /></ScrollX>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-t border-slate-200">
          <span className="flex-1 min-w-[200px] text-xs text-slate-500">{d && !empty && (imperial() ? tr('Poids affichés en livres ; DESADV et CSV en kilogrammes.') : ediHint)}</span>
          <Btn variant="ghost" disabled={!d || empty} onClick={csv} data-testid="dispatch-csv"><FileSpreadsheet size={15} /> {tr('Tableur (CSV)')}</Btn>
          <Btn variant="ghost" disabled={!edi?.files.length} onClick={desadv} title={ediHint} data-testid="dispatch-edi"><FileCode2 size={15} /> {tr('DESADV (EDI)')}</Btn>
          <Btn disabled={!d || empty || printing} onClick={print} data-testid="dispatch-print"><Printer size={15} /> {tr('Imprimer la liste de colisage')}</Btn>
        </div>
      </div>
      {d && !empty && <PackingListPrint d={d} carrierLabel={carrierLabel || doc.carrier} vehicle={vehicle} />}
    </div>, document.body);
}
