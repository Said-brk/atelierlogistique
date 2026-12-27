// Chargement › Actions › Lettre de voiture.
// Une lettre par lieu de livraison (et par camion d'une flotte), préremplie avec le chargement, les tables de
// référence (site, agence, transporteur, articles) et le réglage « Lettre de voiture ». Tout se corrige ici ;
// ce qui manque est signalé en jaune, jamais bloquant. Aperçu fidèle, impression ou PDF par la fenêtre d'impression.
// Corrections gardées dans le navigateur (waybillStore) ; les données du chargement ne sont pas modifiées.

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Loader2, AlertTriangle, CheckCircle2, Settings, RotateCcw, Eye, Pencil } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { shipmentDispatchData } from '../data';
import { Btn } from '../ui';
import { ssccRefs } from '../../outils/etiquette-sscc/workspace';
import { applyEdits, buildWaybills, checkLetters, copiesOf, countryCode, isPlanned, issuesOf, kindOf, notLoaded, numberOf, totalsOf, waybillSettings } from '../../outils/lettre-voiture/waybill';
import { kgToW, wToKg, m3ToV, volumeUnit, weightUnit, imperial, parseNumber } from '../../shared/units/units';
import { t as tr, N_, numLocale } from '../../shared/i18n/core';
import { printOnly, printCss } from '../../shared/print/printOnly';
import ScrollX from '../../shared/ui/ScrollX';
import WaybillSheet, { sheetCss } from './WaybillSheet';
import { readWaybill, saveWaybill } from './waybillStore';

const inputCls = 'w-full rounded-lg border px-2.5 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200';
const todayIso = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const EMPTY = { site: null, kind: 'auto', copies: null, edits: {}, base: '' };

// Ce qui manque : texte, et page des paramètres où le renseigner une fois pour toutes.
const ISSUES = {
  sender: [N_('Expéditeur : aucun site d’expédition.'), 'sites'],
  senderAddress: [N_('Expéditeur : adresse ou ville manquante.'), 'sites'],
  carrier: [N_('Transporteur non choisi sur le chargement.'), null],
  carrierAddress: [N_('Transporteur : adresse ou ville manquante.'), 'transporteurs'],
  carrierId: [N_('Transporteur : SIREN ou n° de TVA manquant.'), 'transporteurs'],
  receiver: [N_('Destinataire non renseigné.'), null],
  receiverUnknown: [N_('Destinataire absent de vos destinations : adresse à saisir.'), 'agences'],
  receiverAddress: [N_('Destinataire : adresse ou ville manquante.'), 'agences'],
  pickupDate: [N_('Date de prise en charge manquante.'), null],
  nature: [N_('Nature de la marchandise manquante.'), 'lettre-voiture'],
  quantity: [N_('Marchandise : nombre, poids ou volume manquant.'), null],
  countries: [N_('CMR : pays de départ et d’arrivée à renseigner.'), 'agences'],
  cabotage: [N_('Transporteur étranger sur un trajet national : immatriculation et date de livraison à renseigner.'), null],
};
const WARNS = { // champ en jaune quand l'information manque
  sender: ['sender.name'], senderAddress: ['sender.address', 'sender.city'], carrier: ['carrier.name'], carrierAddress: ['carrier.address', 'carrier.city'],
  carrierId: ['carrier.regId'], receiver: ['receiver.name'], receiverUnknown: ['receiver.address', 'receiver.city'], receiverAddress: ['receiver.address', 'receiver.city'],
  pickupDate: ['pickupDate'], nature: ['nature'], countries: ['sender.country', 'receiver.country'], cabotage: ['plate', 'deliveryDate'],
};

function Text({ label, value, onChange, warn = false, area = false, type = 'text', className = '', ...rest }) {
  const cls = `mt-1 ${inputCls} ${warn && !value ? 'border-amber-300 bg-amber-50' : 'border-slate-300 bg-white'}`;
  return (
    <label className={`block text-xs text-slate-500 min-w-0 ${className}`}>{label}
      {area ? <textarea rows={2} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cls} {...rest} />
        : <input type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cls} {...rest} />}
    </label>
  );
}

function PartyFields({ p, set, warns, scope, id = false }) {
  const f = (k) => ({ value: p[k], onChange: (v) => set({ [k]: v }), warn: warns.has(`${scope}.${k}`) });
  return (
    <div className="grid grid-cols-6 gap-2">
      <Text label={tr('Nom ou raison sociale')} className="col-span-6" {...f('name')} />
      <Text label={tr('Adresse')} className="col-span-6" area {...f('address')} />
      <Text label={tr('Code postal')} className="col-span-2" {...f('postalCode')} />
      <Text label={tr('Ville')} className="col-span-4" {...f('city')} />
      <Text label={tr('Pays')} className="col-span-2" {...f('country')} />
      {id && <Text label={tr('SIREN ou n° de TVA')} className="col-span-4" {...f('regId')} />}
      <Text label={tr('Contact (nom, téléphone)')} className={id ? 'col-span-6' : 'col-span-4'} {...f('contact')} />
    </div>
  );
}

/** Nombre dans l'unité de l'utilisateur ; enregistré en kg ou m³ à la sortie du champ. */
function Num({ value, show, back, digits, onChange, label }) {
  const text = value ? (Math.round(show(value) * 10 ** digits) / 10 ** digits).toLocaleString(numLocale(), { useGrouping: false }) : '';
  const [draft, setDraft] = useState(null);
  const commit = () => { if (draft != null && draft !== text) { const v = parseNumber(draft); if (v != null && v >= 0) onChange(back(v)); } setDraft(null); };
  return <input aria-label={label} inputMode="decimal" value={draft ?? text} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className={`${inputCls} text-right font-jetbrains min-w-[5rem] ${value ? 'border-slate-300 bg-white' : 'border-amber-300 bg-amber-50'}`} />;
}
const same = (v) => v;

function GoodsTable({ w, onLine }) {
  const th = 'px-2 py-1.5 text-left font-medium whitespace-nowrap';
  return (
    <ScrollX>
      <table className="w-full text-xs">
        <thead className="bg-slate-50 text-slate-500"><tr>
          <th className={th}>{tr('Marques et numéros')}</th><th className={th}>{tr('Nombre')}</th><th className={th}>{tr('Emballage')}</th>
          <th className={th}>{tr('Nature de la marchandise')}</th><th className={th}>{tr('Poids brut ({u})', { u: weightUnit() })}</th><th className={th}>{tr('Volume ({u})', { u: volumeUnit() })}</th></tr></thead>
        <tbody>
          {w.lines.map((l) => {
            const text = (k, label, min) => <input aria-label={label} value={l[k]} onChange={(e) => onLine(l.id, { [k]: e.target.value })} className={`${inputCls} ${min} ${k === 'nature' && !l[k] ? 'border-amber-300 bg-amber-50' : 'border-slate-300 bg-white'}`} />;
            return (
              <tr key={l.id} className="border-t border-slate-100">
                <td className="p-1.5">{text('marks', tr('Marques et numéros'), 'min-w-[9rem]')}</td>
                <td className="p-1.5"><Num label={tr('Nombre')} value={l.packages} show={same} back={Math.round} digits={0} onChange={(v) => onLine(l.id, { packages: v })} /></td>
                <td className="p-1.5">{text('packaging', tr('Emballage'), 'min-w-[9rem]')}</td>
                <td className="p-1.5">{text('nature', tr('Nature de la marchandise'), 'min-w-[13rem]')}</td>
                <td className="p-1.5"><Num label={tr('Poids brut ({u})', { u: weightUnit() })} value={l.weightKg} show={kgToW} back={wToKg} digits={1} onChange={(v) => onLine(l.id, { weightKg: v })} /></td>
                <td className="p-1.5"><Num label={tr('Volume ({u})', { u: volumeUnit() })} value={l.volumeM3} show={m3ToV} back={(v) => v / m3ToV(1)} digits={2} onChange={(v) => onLine(l.id, { volumeM3: v })} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollX>
  );
}

const PX_PER_MM = 96 / 25.4;
/** Feuille réduite à la largeur disponible (même rendu que l'impression). */
function Preview({ children }) {
  const box = useRef(null), sheet = useRef(null);
  const [m, setM] = useState({ k: 0, h: 0 });
  useEffect(() => {
    const read = () => { if (box.current && sheet.current) setM({ k: box.current.clientWidth / (200 * PX_PER_MM), h: sheet.current.offsetHeight }); };
    const ro = new ResizeObserver(read);
    ro.observe(box.current); ro.observe(sheet.current); read();
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm" style={{ height: m.k ? m.h * m.k : undefined }} data-testid="waybill-preview">
      <div ref={sheet} style={{ width: '200mm', padding: '5mm', transform: `scale(${m.k || 1})`, transformOrigin: '0 0', visibility: m.k ? 'visible' : 'hidden' }}>{children}</div>
    </div>
  );
}

const fmtN = (v) => (Number(v) || 0).toLocaleString(numLocale(), { maximumFractionDigits: 0 });
/** Articles d'une lettre, avec leur nombre de colis, toutes lignes confondues ; à défaut d'article, la référence saisie. */
function articlesOf(w) {
  const m = new Map();
  for (const a of w.lines.flatMap((l) => (l.articles.length ? l.articles : [{ label: l.marks, qty: l.packages }]))) m.set(a.label, m.has(a.label) && (m.get(a.label) == null || a.qty == null) ? null : (m.get(a.label) ?? 0) + (a.qty ?? 0) || null);
  return [...m].map(([label, qty]) => (qty ? `${label} (${fmtN(qty)})` : label));
}

/**
 * Récapitulatif : toutes les lettres du chargement, ce que chacune transporte, et le contrôle que tout y est.
 * Une carte par lettre (on touche pour l'ouvrir) : on voit d'emblée qu'un article part sur une autre lettre.
 */
function LettersOverview({ letters, sel, check, title, onSelect }) {
  const gaps = check.gaps.slice(0, 8);
  return (
    <div className="space-y-2">
      {letters.length > 1 && (
        <>
          <p className="text-sm text-slate-700">{letters.some((l) => l.w.truck != null)
            ? tr('Ce chargement donne {n} lettres, une par lieu de livraison et par camion. Touchez une lettre pour l’ouvrir.', { n: letters.length })
            : tr('Ce chargement donne {n} lettres, une par lieu de livraison. Touchez une lettre pour l’ouvrir.', { n: letters.length })}</p>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2" role="tablist" aria-label={tr('Lettres de voiture')}>
            {letters.map((l) => {
              const t = totalsOf(l.w), on = l === sel;
              return (
                <button key={l.w.key} role="tab" aria-selected={on} onClick={() => onSelect(l)}
                  className={`text-left rounded-xl border px-3 py-2 min-w-0 ${on ? 'bg-blue-50 border-blue-300 ring-1 ring-blue-200' : 'bg-white border-slate-200 hover:border-slate-300'}`}>
                  <span className={`flex items-center gap-1.5 text-sm font-semibold ${on ? 'text-blue-800' : 'text-slate-900'}`}>
                    <span className={`inline-flex items-center justify-center w-5 h-5 shrink-0 rounded-full text-[11px] ${on ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'}`}>{l.w.index}</span>
                    <span className="truncate">{title(l)}</span>
                    {l.issues.length > 0 && <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-amber-400" title={tr('À compléter')} />}
                  </span>
                  <span className="block mt-1 text-xs text-slate-600">{tr('{p} palettes et colis · {w}', { p: fmtN(t.packages), w: `${fmtN(kgToW(t.weightKg))} ${weightUnit()}` })}</span>
                  <span className="block text-xs text-slate-500 break-words">{articlesOf(l.w).join(' · ')}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
      <div className={`flex gap-1.5 rounded-lg border px-3 py-2 text-xs ${check.complete ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`} data-testid="waybill-check">
        {check.complete ? <CheckCircle2 size={14} className="shrink-0" /> : <AlertTriangle size={14} className="shrink-0" />}
        <span>
          {check.complete
            ? tr('Tout y est : {p} palettes et colis sur {t}, {a} article(s) sur {a}.', { p: fmtN(check.packages.onLetters), t: fmtN(check.packages.entered), a: check.articles.length })
            : tr('À vérifier : {p} palettes et colis sur {t} sont sur les lettres.', { p: fmtN(check.packages.onLetters), t: fmtN(check.packages.entered) })}
          {gaps.length > 0 && <> {tr('Colis repris, par article :')} {gaps.map((g) => tr('{r} : {n} sur {m}', { r: g.label, n: fmtN(g.onLetters), m: fmtN(g.entered) })).join(' · ')}{check.gaps.length > gaps.length && ` + ${check.gaps.length - gaps.length}`}</>}
        </span>
      </div>
    </div>
  );
}

const Block = ({ title, note, children }) => (
  <section className="rounded-xl border border-slate-200 overflow-clip">
    <header className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-sm font-medium text-slate-900">{title}{note && <span className="ml-2 text-xs font-normal text-slate-500">{note}</span>}</header>
    <div className="p-3.5 space-y-3">{children}</div>
  </section>
);

export default function WaybillDialog({ doc, items, orgName, onClose }) {
  const navigate = useNavigate();
  const refs = useMemo(() => ssccRefs(items), [items]);
  const settings = useMemo(() => waybillSettings(items), [items]);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [state, setState] = useState(() => ({ ...EMPTY, ...readWaybill(doc.id) }));
  const [current, setCurrent] = useState('');
  const [view, setView] = useState('form'); // téléphone : formulaire ou aperçu
  const [copy, setCopy] = useState(0);
  const [printing, setPrinting] = useState(null); // lettres en cours d'impression
  useEffect(() => { shipmentDispatchData(doc).then(setData).catch((e) => { setError(e.message); setData({ palletizations: [] }); }); }, [doc]);

  const siteCode = refs.sites.some((s) => s.code === state.site) ? state.site : (refs.sites.find((s) => s.isDefault) ?? refs.sites[0])?.code ?? '';
  const built = useMemo(() => (data ? buildWaybills({
    shipment: doc, items: items ?? [], refs, palletizations: data.palletizations, site: refs.sites.find((s) => s.code === siteCode) ?? null, orgName,
    today: todayIso(), palletWord: tr('Palette'), caseWord: tr('Colis'), listDoc: tr('Liste de colisage'),
  }) : null), [data, doc, items, refs, siteCode, orgName]);
  // Quantités du chargement au moment des corrections : si elles changent ensuite, on prévient.
  const base = useMemo(() => JSON.stringify((built ?? []).map((w) => [w.key, w.lines.map((l) => [l.id, l.packages, l.weightKg])])), [built]);
  const letters = useMemo(() => (built ?? []).map((b) => {
    const w = applyEdits(b, state.edits);
    const kind = state.kind === 'auto' ? kindOf(w) : state.kind;
    return { w, kind, issues: issuesOf(w, kind) };
  }), [built, state.edits, state.kind]);
  const sel = letters.find((l) => l.w.key === current) ?? letters[0];

  const change = (patch) => setState((s) => { const next = { ...s, ...patch(s), base }; saveWaybill(doc.id, next); return next; });
  const edit = (fn) => change((s) => ({ edits: fn(s.edits) }));
  const setCommon = (p) => edit((e) => ({ ...e, common: { ...e.common, ...p } }));
  const setParty = (who) => (p) => edit((e) => ({ ...e, [who]: { ...e[who], ...p } }));
  const setTruck = (p) => edit((e) => { const k = String(sel.w.truck ?? 0); return { ...e, trucks: { ...e.trucks, [k]: { ...e.trucks?.[k], ...p } } }; });
  const setLetter = (p) => edit((e) => ({ ...e, letters: { ...e.letters, [sel.w.key]: { ...e.letters?.[sel.w.key], ...p } } }));
  const setReceiver = (p) => setLetter({ receiver: { ...state.edits.letters?.[sel.w.key]?.receiver, ...p } });
  const setLine = (id, p) => { const lines = state.edits.letters?.[sel.w.key]?.lines; setLetter({ lines: { ...lines, [id]: { ...lines?.[id], ...p } } }); };
  const reset = () => { if (window.confirm(tr('Effacer vos corrections et reprendre les données du chargement et des paramètres ?'))) { saveWaybill(doc.id, null); setState(EMPTY); } };

  const dirty = state !== EMPTY && (Object.keys(state.edits).length > 0 || state.kind !== 'auto' || state.copies != null || state.site != null);
  const stale = dirty && state.base && built && state.base !== base && Object.values(state.edits.letters ?? {}).some((l) => l.lines);
  const missing = useMemo(() => (built ? notLoaded(doc) : 0), [built, doc]);
  const planned = useMemo(() => isPlanned(doc), [doc]);
  // Contrôle sur les données du chargement (avant corrections) : rien ne doit se perdre entre la saisie et les lettres.
  const check = useMemo(() => (built ? checkLetters({ shipment: doc, palletizations: data.palletizations, refs }, built) : null), [built, doc, data, refs]);
  const warns = new Set((sel?.issues ?? []).flatMap((i) => WARNS[i] ?? []));
  const nCopies = (kind) => state.copies ?? copiesOf(kind, settings);
  const letterPaper = imperial();
  const natureless = sel && built.some((b) => b.lines.some((l) => !l.nature));
  const usOnly = sel && sel.kind === 'national' && countryCode(sel.w.sender.country) === 'US';
  const goSettings = (page) => { onClose(); navigate(`/app/parametres/references/${page}`); };
  const print = async (list) => {
    setPrinting(list);
    await new Promise((r) => setTimeout(r, 200));
    printOnly('waybill', list.length === 1 ? numberOf(list[0].w, list[0].kind, doc.code) : `${tr('Lettres de voiture')} ${doc.code}`);
  };
  const title = (l) => [l.w.truck != null && tr('Camion {n}', { n: l.w.truck }), l.w.receiver.name || tr('Sans destination')].filter(Boolean).join(' · ');
  const totals = letters.reduce((t, l) => { const x = totalsOf(l.w); return { n: t.n + x.packages, kg: t.kg + x.weightKg }; }, { n: 0, kg: 0 });
  const fmt = (v) => v.toLocaleString(numLocale(), { maximumFractionDigits: 0 });

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-start sm:items-center justify-center p-2 sm:p-4 print:hidden" onClick={onClose}>
      <style>{sheetCss}</style>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-7xl max-h-[95dvh] flex flex-col" onClick={(e) => e.stopPropagation()} data-testid="waybill-dialog" role="dialog" aria-modal="true" aria-labelledby="waybill-title">
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3 border-b border-slate-200">
          <div className="flex-1 min-w-0">
            <div id="waybill-title" className="font-bricolage font-bold text-lg text-slate-900">{tr('Lettre de voiture')} · {doc.code}</div>
            {built && <div className="text-xs text-slate-500">{tr('{n} lettre(s), une par lieu de livraison · {p} palettes et colis · {w}', { n: letters.length, p: fmt(totals.n), w: `${fmt(kgToW(totals.kg))} ${weightUnit()}` })}</div>}
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700" aria-label={tr('Fermer')}><X size={20} /></button>
        </div>

        <div className="overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {!built && <div className="py-10 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>}
          {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          {built && !letters.length && <div className="py-8 text-center text-sm text-slate-500" data-testid="waybill-empty">{missing > 0
            ? tr('Rien n’est chargé dans le plan ({n} palette(s) ou colis restent à charger) : aucune lettre de voiture à établir.', { n: missing })
            : tr('Aucune palette ni aucun colis dans ce chargement.')}</div>}
          {letters.length > 0 && <LettersOverview letters={letters} sel={sel} check={check} title={title} onSelect={(l) => { setCurrent(l.w.key); setCopy(0); }} />}
          {sel && (!planned || sel.issues.length > 0 || missing > 0 || stale || usOnly) && (
            <ul className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 space-y-1" data-testid="waybill-issues">
              {sel.issues.map((i) => (
                <li key={i} className="flex gap-1.5"><AlertTriangle size={13} className="mt-0.5 shrink-0" /><span>{tr(ISSUES[i][0])}
                  {ISSUES[i][1] && <> <button type="button" onClick={() => goSettings(ISSUES[i][1])} className="font-medium underline">{tr('Compléter dans les paramètres')}</button></>}</span></li>
              ))}
              {!planned && <li className="flex gap-1.5"><AlertTriangle size={13} className="mt-0.5 shrink-0" /><span>{tr('Plan non calculé : toutes les lignes saisies sont reprises. Calculez le plan pour n’imprimer que ce qui est chargé.')}</span></li>}
              {missing > 0 && <li className="flex gap-1.5"><AlertTriangle size={13} className="mt-0.5 shrink-0" /><span>{tr('{n} palette(s) ou colis non chargé(s) dans le plan : absents des lettres.', { n: missing })}</span></li>}
              {stale && <li className="flex gap-1.5"><AlertTriangle size={13} className="mt-0.5 shrink-0" /><span>{tr('Le chargement a changé depuis vos corrections : vérifiez les quantités.')}</span></li>}
              {usOnly && <li className="flex gap-1.5"><AlertTriangle size={13} className="mt-0.5 shrink-0" /><span>{tr('Trajet aux États-Unis : ce modèle européen ne remplace pas un Bill of Lading.')}</span></li>}
            </ul>
          )}

          {sel && (
            <>
              <div className="lg:hidden grid grid-cols-2 rounded-lg border border-slate-200 p-0.5 text-sm">
                {[['form', tr('Compléter'), Pencil], ['preview', tr('Aperçu'), Eye]].map(([k, label, Icon]) => (
                  <button key={k} onClick={() => setView(k)} aria-pressed={view === k} className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 ${view === k ? 'bg-slate-900 text-white' : 'text-slate-600'}`}><Icon size={14} />{label}</button>
                ))}
              </div>
              <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-4 items-start">
                <div className={`${view === 'form' ? '' : 'hidden'} lg:block space-y-4 min-w-0`}>
                  <Block title={letters.length > 1 ? tr('Pour toutes les lettres') : tr('Transport')}>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <label className="block text-xs text-slate-500 col-span-2 sm:col-span-1">{tr('Type de lettre')}
                        <select value={state.kind} onChange={(e) => change(() => ({ kind: e.target.value }))} className={`mt-1 ${inputCls} border-slate-300 bg-white`} data-testid="waybill-kind">
                          <option value="auto">{tr('Automatique ({k})', { k: sel.kind === 'cmr' && state.kind === 'auto' ? 'CMR' : kindOf(sel.w) === 'cmr' ? 'CMR' : tr('nationale') })}</option>
                          <option value="national">{tr('Nationale')}</option>
                          <option value="cmr">{tr('CMR (internationale)')}</option>
                        </select></label>
                      <Text label={tr('Date de prise en charge')} type="date" value={sel.w.pickupDate} warn={warns.has('pickupDate')} onChange={(v) => setCommon({ pickupDate: v })} />
                      <label className="block text-xs text-slate-500">{tr('Exemplaires par lettre')}
                        <select value={nCopies(sel.kind)} onChange={(e) => change(() => ({ copies: Number(e.target.value) }))} className={`mt-1 ${inputCls} border-slate-300 bg-white`}>
                          {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                        </select></label>
                      <Text label={tr('Établie à')} value={sel.w.issuedPlace} onChange={(v) => setCommon({ issuedPlace: v })} />
                      <Text label={tr('Le')} type="date" value={sel.w.issuedDate} onChange={(v) => setCommon({ issuedDate: v })} />
                      <label className="block text-xs text-slate-500 col-span-2 sm:col-span-1">{tr('Port à la charge de')}
                        <select value={sel.w.payment} onChange={(e) => setCommon({ payment: e.target.value })} className={`mt-1 ${inputCls} border-slate-300 bg-white`}>
                          <option value="sender">{tr('l’expéditeur (port payé)')}</option><option value="receiver">{tr('le destinataire (port dû)')}</option>
                        </select></label>
                      {natureless && <Text label={tr('Nature de la marchandise, pour les lignes sans article connu')} className="col-span-2 sm:col-span-3" value={state.edits.common?.nature} warn={warns.has('nature')} onChange={(v) => setCommon({ nature: v })} data-testid="waybill-nature" />}
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-800">{tr('Expéditeur')}
                          {refs.sites.length > 1 && <select aria-label={tr('Site d’expédition')} value={siteCode} onChange={(e) => change((s) => { const { sender, ...rest } = s.edits; return { site: e.target.value, edits: rest }; })}
                            className="ml-auto min-w-0 max-w-[60%] rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-normal">{refs.sites.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}</select>}</div>
                        <PartyFields p={sel.w.sender} set={setParty('sender')} warns={warns} scope="sender" />
                      </div>
                      <div className="space-y-2 min-w-0">
                        <div className="text-sm font-medium text-slate-800">{tr('Transporteur')}</div>
                        <PartyFields p={sel.w.carrier} set={setParty('carrier')} warns={warns} scope="carrier" id />
                      </div>
                    </div>
                  </Block>
                  <Block title={title(sel)} note={numberOf(sel.w, sel.kind, doc.code)}>
                    <div className="text-sm font-medium text-slate-800">{tr('Destinataire · lieu de déchargement')}</div>
                    <PartyFields p={sel.w.receiver} set={setReceiver} warns={warns} scope="receiver" />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <Text label={tr('Date de livraison prévue')} type="date" value={sel.w.deliveryDate} warn={warns.has('deliveryDate')} onChange={(v) => setLetter({ deliveryDate: v })} />
                      <Text label={tr('Immatriculation')} value={sel.w.plate} warn={warns.has('plate')} onChange={(v) => setTruck({ plate: v })} />
                      <Text label={tr('Conducteur')} value={sel.w.driver} onChange={(v) => setTruck({ driver: v })} />
                      <Text label={tr('N° de la lettre')} value={sel.w.number} placeholder={numberOf(sel.w, sel.kind, doc.code)} onChange={(v) => setLetter({ number: v })} />
                    </div>
                    <div className="rounded-lg border border-slate-200 overflow-clip"><GoodsTable w={sel.w} onLine={setLine} /></div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <Text label={tr('Instructions de l’expéditeur')} area value={sel.w.instructions} onChange={(v) => setLetter({ instructions: v })} />
                      <Text label={tr('Documents joints')} area value={sel.w.docs} onChange={(v) => setLetter({ docs: v })} />
                      <Text label={tr('Contre-remboursement')} value={sel.w.cod} onChange={(v) => setLetter({ cod: v })} />
                      {sel.kind === 'cmr' && <Text label={tr('Conventions particulières')} value={sel.w.agreements} onChange={(v) => setLetter({ agreements: v })} />}
                    </div>
                  </Block>
                </div>
                <div className={`${view === 'preview' ? '' : 'hidden'} lg:block lg:sticky lg:top-0 min-w-0 space-y-2`}>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">{tr('Exemplaire')}
                    {Array.from({ length: nCopies(sel.kind) }, (_, i) => (
                      <button key={i} onClick={() => setCopy(i)} aria-pressed={copy === i} className={`w-7 h-7 rounded-md border ${copy === i ? 'border-blue-300 bg-blue-50 text-blue-700 font-semibold' : 'border-slate-200 text-slate-600'}`}>{i + 1}</button>
                    ))}</div>
                  <Preview><WaybillSheet w={sel.w} kind={sel.kind} code={doc.code} copy={Math.min(copy, nCopies(sel.kind) - 1)} of={letters.length} letter={letterPaper} /></Preview>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 py-3 border-t border-slate-200">
          <span className="flex-1 min-w-[200px] text-xs text-slate-500">{sel && tr('PDF : choisissez « Enregistrer en PDF » dans la fenêtre d’impression. Vos corrections restent sur ce navigateur.')}</span>
          {dirty && <Btn variant="ghost" onClick={reset}><RotateCcw size={15} /> {tr('Réinitialiser')}</Btn>}
          <Btn variant="ghost" onClick={() => goSettings('lettre-voiture')} aria-label={tr('Réglages de la lettre de voiture')} title={tr('Réglages de la lettre de voiture')}><Settings size={15} /></Btn>
          {letters.length > 1 && <Btn variant="ghost" onClick={() => print([sel])} data-testid="waybill-print-one"><Printer size={15} /> {tr('Cette lettre')}</Btn>}
          <Btn disabled={!sel} onClick={() => print(letters)} data-testid="waybill-print"><Printer size={15} /> {letters.length > 1 ? tr('Imprimer les {n} lettres', { n: letters.length }) : tr('Imprimer la lettre')}</Btn>
        </div>
      </div>
      {printing && <PrintPages list={printing} of={letters.length} code={doc.code} copies={nCopies} letterPaper={letterPaper} />}
    </div>, document.body);
}

/** Toutes les pages à imprimer : chaque lettre, en autant d'exemplaires que demandé. */
function PrintPages({ list, of, code, copies, letterPaper }) {
  return createPortal(
    <div className="wb-print" aria-hidden="true">
      <style>{`${sheetCss}${printCss('waybill', 'wb-print')}@media screen{.wb-print{display:none}}@media print{@page{size:${letterPaper ? 'letter' : 'A4'} portrait;margin:10mm}.wb-print .wb-page{break-after:page}.wb-print .wb-page:last-child{break-after:auto}}`}</style>
      {list.flatMap(({ w, kind }) => Array.from({ length: copies(kind) }, (_, i) => (
        <div key={`${w.key}-${i}`} className="wb-page"><WaybillSheet w={w} kind={kind} code={code} copy={i} of={of} letter={letterPaper} /></div>
      )))}
    </div>, document.body);
}
