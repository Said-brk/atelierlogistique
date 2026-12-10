// Générateur d'étiquettes palettes GS1 (SSCC, GS1-128) : saisie, aperçu, impression A6 / A5 (PDF via
// l'impression du navigateur), ZPL pour imprimantes Zebra, liste CSV des SSCC. Gratuit, sans compte.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Download, Copy, Check, AlertTriangle, Info, ListOrdered, Calculator } from 'lucide-react';
import SeoFold from '../../shared/ui/SeoFold';
import useLocalDraft from '../../shared/draft/useLocalDraft';
import { t, getCurrentLang } from '../../shared/i18n/core';
import { imperial } from '../../shared/units/units';
import { toolHref } from '../../shared/i18n/paths';
import { toolSeo } from '../../seo/pages';
import { toolSeoEn } from '../../seo/pages-en';
import { buildLabels, DEFAULT_INPUT, exampleInput, FORMATS, X_MM, toZpl, idsCsv } from './label';
import { gs1CheckDigit, maxSerial, validKey } from './gs1';
import { ssccRefs, workspaceInput, applyDestination, applyArticle, addressBlock, missingForDestination } from './workspace';
import WorkspacePicker from './WorkspacePicker';

const BLUE = '#2563EB';
const NEXT_KEY = 'al.sscc.next.';

// Encodeur de codes-barres (bwip-js), chargé à la demande : il ne pèse que sur cette page.
let bwipPromise = null;
const loadBwip = () => (bwipPromise ??= import('bwip-js/browser').then((m) => m.default ?? m));

/** Code-barres SVG à l'échelle réelle : largeur = modules × dimension X, hauteur 32 mm. */
function Barcode({ bcid, text }) {
  const [svg, setSvg] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    loadBwip().then((b) => {
      try {
        const s = b.toSVG({ bcid, text, scale: 1, height: 10, includetext: false, paddingwidth: 0, paddingheight: 0 });
        const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(s);
        if (alive) { setSvg({ s: s.replace('<svg ', '<svg preserveAspectRatio="none" style="width:100%;height:100%" '), modules: vb ? Number(vb[1]) : 0 }); setError(null); }
      } catch (e) { if (alive) setError(String(e.message ?? e).replace(/^bwipp\.\w+#\d+:\s*/, '')); }
    }).catch(() => { if (alive) setError(t('Encodeur indisponible : vérifiez la connexion.')); });
    return () => { alive = false; };
  }, [bcid, text]);
  if (error) return <div className="text-[8pt] text-red-600">{error}</div>;
  if (!svg) return <div style={{ height: '32mm' }} />;
  return <div style={{ width: `${svg.modules * X_MM}mm`, height: '32mm', margin: '0 auto' }} dangerouslySetInnerHTML={{ __html: svg.s }} />;
}

/** Une étiquette à taille réelle (mm). */
function LabelView({ label, input, onOverflow }) {
  const { w, h } = FORMATS[input.format];
  const k = input.format === 'A5' ? 1.15 : 1;
  const pt = (v) => `${v * k}pt`;
  // Contenu plus haut que l'étiquette : le code-barres SSCC (en bas) serait coupé à l'impression.
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!onOverflow || !ref.current) return undefined;
    const el = ref.current;
    const check = () => onOverflow(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    ro?.observe(el); [...el.children].forEach((c) => ro?.observe(c));
    return () => ro?.disconnect();
  });
  return (
    <div ref={ref} className="sscc-label bg-white text-black flex flex-col" style={{ width: `${w}mm`, height: `${h}mm`, padding: '4mm 5mm', fontFamily: 'Arial, Helvetica, sans-serif', boxSizing: 'border-box', overflow: 'hidden' }}>
      {(input.from || input.to) && (
        <div style={{ borderBottom: '0.4mm solid #000', paddingBottom: '2mm', marginBottom: '2mm' }}>
          {input.from && <div style={{ fontSize: pt(7), lineHeight: 1.15 }}><b>FROM</b> · {input.from.split('\n').join(' · ')}</div>}
          {input.to && <div style={{ fontSize: pt(9), marginTop: '1mm', whiteSpace: 'pre-line', lineHeight: 1.1 }}><b style={{ fontSize: pt(7) }}>TO </b>{input.to}</div>}
        </div>
      )}
      <div style={{ fontSize: pt(7) }}>{label.gs1 ? 'SSCC' : t('ID INTERNE (non GS1)')}</div>
      <div style={{ fontSize: pt(14), fontWeight: 700, letterSpacing: '0.3pt' }}>{label.idText}</div>
      {label.fields.length > 0 && (
        <div className="grid grid-cols-2" style={{ columnGap: '3mm', rowGap: '1mm', marginTop: '2mm' }}>
          {label.fields.map((f) => (
            <div key={f.title}><div style={{ fontSize: pt(6) }}>{f.title}</div><div style={{ fontSize: pt(10), fontWeight: 700 }}>{f.value}</div></div>
          ))}
        </div>
      )}
      {input.description && <div style={{ fontSize: pt(8), marginTop: '1.5mm' }}>{input.description}</div>}
      <div className="flex-1" />
      {label.bars.map((b) => (
        <div key={b.encode} style={{ marginTop: '2mm', textAlign: 'center' }}>
          <Barcode bcid={b.bcid} text={b.encode} />
          <div style={{ fontSize: pt(8), fontFamily: '"OCR-B", "Courier New", monospace', marginTop: '0.8mm' }}>{b.hri}</div>
        </div>
      ))}
    </div>
  );
}

const ERRORS = {
  prefix: () => t('Préfixe entreprise GS1 : 6 à 12 chiffres.'),
  extension: () => t('Chiffre d’extension : 0 à 9.'),
  serial: () => t('Numéro de série trop grand pour ce préfixe.'),
  sscc: () => t('Collez au moins un SSCC.'),
  ssccCheck: () => t('Un SSCC collé est invalide (18 chiffres, clé de contrôle).'),
  gtin: () => t('GTIN invalide : 8, 12, 13 ou 14 chiffres avec une clé de contrôle correcte.'),
  units: () => t('Nombre de colis : 1 à 8 chiffres.'),
  batch: () => t('Lot : 20 caractères maximum, sans espace ni accent.'),
  date: () => t('Date invalide.'),
  weight: () => t('Poids invalide.'),
  order: () => t('N° de commande : 30 caractères maximum, sans espace ni accent.'),
  gln: () => t('GLN invalide : 13 chiffres avec une clé de contrôle correcte.'),
  post: () => t('Code postal : 20 caractères maximum, sans espace.'),
  orderRequired: () => t('Ce client exige son n° de commande sur l’étiquette.'),
  tooTall: () => t('Trop d’informations pour ce format : le code-barres SSCC serait coupé. Passez en A5 ou retirez des informations.'),
};

function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block text-xs text-slate-600 ${className}`}>
      <span className="font-medium text-slate-700">{label}</span>{hint && <span className="text-slate-400"> · {hint}</span>}
      <div className="mt-1">{children}</div>
    </label>
  );
}
const inputCls = 'w-full px-2.5 py-2 bg-white border border-slate-200 rounded-md text-base sm:text-sm outline-none focus:border-blue-400';

/** Calculateur de clé de contrôle SSCC (17 chiffres → SSCC ; 18 chiffres → contrôle). */
function CheckDigitCalc() {
  const [v, setV] = useState('');
  const d = v.replace(/\D/g, '');
  let out = null;
  if (d.length === 17) out = <span>{t('SSCC complet :')} <b className="font-jetbrains">{d}{gs1CheckDigit(d)}</b></span>;
  else if (d.length === 18) out = validKey(d, 18) ? <span className="text-green-700">{t('SSCC valide ✓')}</span> : <span className="text-red-600">{t('Clé incorrecte : la bonne est {c}.', { c: gs1CheckDigit(d.slice(0, 17)) })}</span>;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4" data-testid="check-calc">
      <div className="flex items-center gap-2 font-jetbrains text-xs tracking-wide text-slate-600 mb-2"><Calculator size={14} />{t('CLÉ DE CONTRÔLE SSCC')}</div>
      <input value={v} onChange={(e) => setV(e.target.value)} inputMode="numeric" placeholder={t('17 chiffres (calcul) ou 18 (vérification)')} className={inputCls} />
      <div className="text-sm mt-2 min-h-[1.25rem]">{out ?? <span className="text-slate-400">{d.length ? t('{n} chiffres saisis', { n: d.length }) : ''}</span>}</div>
    </div>
  );
}

/**
 * workspace (espace connecté, facultatif) : { items, reserveSscc(prefix, n, min), ssccNext(prefix), openSettings(page) }.
 * Avec lui : site, destination et article remplissent le formulaire, et les SSCC viennent du compteur partagé.
 */
export default function SsccLabel({ onBack, workspace = null }) {
  const en = getCurrentLang() === 'en';
  const ws = workspace;
  const draft = useLocalDraft(ws ? 'al.draft.sscc.ws' : 'al.draft.sscc');
  const refs = useMemo(() => (ws && Array.isArray(ws.items) ? ssccRefs(ws.items) : null), [ws?.items]); // eslint-disable-line react-hooks/exhaustive-deps
  // Première visite : l'exemple est préchargé (site public) ; dans l'espace, les paramètres de l'entreprise.
  const [input, setInput] = useState(() => (draft?.initial?.input ? { ...DEFAULT_INPUT, ...draft.initial.input }
    : ws ? { ...DEFAULT_INPUT, weightUnit: imperial() ? 'lb' : 'kg' } : exampleInput(imperial())));
  const [sel, setSel] = useState(() => ({ site: '', dest: '', article: '', ...(draft?.initial?.sel ?? {}) }));
  const [nextSerial, setNextSerial] = useState(null); // compteur partagé (espace)
  const [committed, setCommitted] = useState(false);  // SSCC affichés = réservés (réimpression sans nouveau numéro)
  const [wsError, setWsError] = useState('');
  const [tooTall, setTooTall] = useState(false);
  const seeded = useRef(!!draft?.initial?.input);
  const wsGs1 = !!(ws && refs?.settings.prefix && input.mode === 'gs1');
  const [dpi, setDpi] = useState(203);
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState(null);
  const set = (patch) => { setInput((x) => ({ ...x, ...patch })); setDone(null); setCommitted(false); };
  // Format et exemplaires : ne changent pas les SSCC (réimpression du même lot).
  const setLayout = (patch) => setInput((x) => ({ ...x, ...patch }));
  useEffect(() => { draft?.onChange({ input, sel }); }, [input, sel]); // eslint-disable-line react-hooks/exhaustive-deps

  // Espace : paramètres de l'entreprise au premier affichage, puis préfixe et extension toujours ceux des paramètres.
  useEffect(() => {
    if (!refs) return;
    if (!seeded.current) {
      seeded.current = true;
      const site = refs.sites.find((x) => x.isDefault) ?? refs.sites[0];
      setInput(workspaceInput(refs, imperial() ? 'lb' : 'kg'));
      setSel((x) => ({ ...x, site: site?.code ?? '' }));
      return;
    }
    if (refs.settings.prefix && (input.prefix !== refs.settings.prefix || input.extension !== refs.settings.extension)) {
      setInput((x) => ({ ...x, prefix: refs.settings.prefix, extension: refs.settings.extension }));
    }
  }, [refs]); // eslint-disable-line react-hooks/exhaustive-deps

  // Compteur partagé : prochain numéro de série (le formulaire le suit tant que rien n'est réservé).
  useEffect(() => {
    if (!wsGs1 || !ws.ssccNext) return undefined;
    let alive = true;
    ws.ssccNext(refs.settings.prefix).then((n) => { if (alive) setNextSerial(n ?? 1); }).catch((e) => alive && setWsError(e.message));
    return () => { alive = false; };
  }, [wsGs1, refs?.settings.prefix]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (wsGs1 && nextSerial != null && !committed && input.serial !== String(nextSerial)) setInput((x) => ({ ...x, serial: String(nextSerial) }));
  }, [wsGs1, nextSerial, committed, input.serial]);

  const pickSite = (code) => { const s = refs.sites.find((x) => x.code === code); setSel((x) => ({ ...x, site: code })); set({ from: addressBlock(s, s?.country) }); };
  const siteCountry = () => refs.sites.find((x) => x.code === sel.site)?.country ?? '';
  const pickDest = (code) => {
    const d = refs.destinations.find((x) => x.code === code) ?? null;
    setSel((x) => ({ ...x, dest: code }));
    setInput((x) => applyDestination(x, d, refs, siteCountry()));
    setDone(null); setCommitted(false);
  };
  const pickArticle = (code) => {
    const a = refs.articles.find((x) => x.code === code) ?? null;
    const d = refs.destinations.find((x) => x.code === sel.dest) ?? null;
    setSel((x) => ({ ...x, article: code }));
    setInput((x) => applyArticle(x, a, refs, d));
    setDone(null); setCommitted(false);
  };
  const dest = refs?.destinations.find((x) => x.code === sel.dest) ?? null;

  useEffect(() => {
    const seo = en ? toolSeoEn('etiquette-palette-sscc') : toolSeo('etiquette-palette-sscc');
    if (!seo) return undefined;
    const prev = document.title; document.title = seo.title;
    return () => { document.title = prev; };
  }, [en]);

  // Numéro suivant mémorisé pour ce préfixe (évite de réutiliser un SSCC déjà imprimé).
  const nextKey = NEXT_KEY + input.prefix.trim();
  const storedNext = useMemo(() => { try { return Number(localStorage.getItem(nextKey)) || null; } catch { return null; } }, [nextKey, done]); // eslint-disable-line react-hooks/exhaustive-deps

  const built = useMemo(() => buildLabels(input), [input]);
  const { labels } = built;
  const blocking = ws ? missingForDestination(input, dest).map((k) => (k === 'order' ? 'orderRequired' : k)) : [];
  if (tooTall && labels.length) blocking.push('tooTall');
  const errors = [...built.errors, ...blocking];
  const ready = labels.length > 0 && (input.mode !== 'gs1' || input.prefix.trim());
  const canOutput = ready && !blocking.length && !(wsGs1 && nextSerial == null);

  /** SSCC définitifs avant une sortie : dans l'espace, réservés au compteur partagé (une seule fois par lot). */
  const ensure = async () => {
    if (!wsGs1) { used(); return labels; }
    if (committed) return labels;
    setWsError('');
    try {
      const first = await ws.reserveSscc(refs.settings.prefix, labels.length, Number(input.serial) || 1);
      const next = { ...input, serial: String(first) };
      setInput(next); setCommitted(true); setNextSerial(first + labels.length);
      setDone({ next: first + labels.length });
      return buildLabels(next).labels;
    } catch (e) { setWsError(e.message); return null; }
  };
  const used = () => {
    if (ws || input.mode !== 'gs1' || !labels.length) return;
    const next = Number(input.serial) + labels.length;
    try { localStorage.setItem(nextKey, String(next)); } catch { /* stockage indisponible */ }
    setDone({ next });
  };

  const printLabels = async () => { if (await ensure()) setTimeout(() => window.print(), 150); };
  const zpl = (ls = labels) => toZpl(ls, input, dpi);
  const zplFile = async () => { const ls = await ensure(); if (ls) download(zpl(ls), `etiquettes-sscc-${stamp}.zpl`, 'text/plain'); };
  const zplCopy = async () => { const ls = await ensure(); if (!ls) return; navigator.clipboard?.writeText(zpl(ls)); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const csvFile = async () => { const ls = await ensure(); if (ls) download(idsCsv(ls), `sscc-${stamp}.csv`, 'text/csv;charset=utf-8'); };
  const download = (content, name, type) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    URL.revokeObjectURL(url);
  };
  const stamp = new Date().toISOString().slice(0, 10);
  const { w, h } = FORMATS[input.format];

  // Impression : une page par étiquette et par exemplaire, au format choisi.
  const printRoot = typeof document !== 'undefined' ? document.body : null;
  const printable = ready && printRoot && createPortal(
    <div className="sscc-print" aria-hidden="true">
      <style>{`@media screen{.sscc-print{display:none}}@media print{@page{size:${w}mm ${h}mm;margin:0}body>*:not(.sscc-print){display:none!important}.sscc-print .sscc-page{break-after:page;page-break-after:always}}`}</style>
      {labels.flatMap((l) => Array.from({ length: Math.max(1, input.copies) }, (_, c) => <div key={`${l.id}-${c}`} className="sscc-page"><LabelView label={l} input={input} /></div>))}
    </div>, printRoot);

  return (
    <div className="min-h-screen text-slate-900" style={{ background: '#F8FAFC', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <nav className="tool-nav border-b border-slate-200 bg-white px-4 py-3 print:hidden"><button onClick={onBack} className="font-jetbrains text-xs text-slate-500">{t('RETOUR')}</button></nav>
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-2">
        <h1 className="font-bricolage font-bold text-2xl md:text-3xl text-slate-900">{t('Étiquette palette SSCC (GS1-128)')}</h1>
        <p className="text-slate-600 mt-1 text-sm sm:text-base">{t('Étiquettes logistiques GS1 prêtes à imprimer : SSCC, contenu, lot, poids, destinataire. PDF A6 ou A5, ZPL pour imprimante Zebra.')}</p>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          {refs && <WorkspacePicker refs={refs} sel={sel} onSite={pickSite} onDest={pickDest} onArticle={pickArticle} onSettings={ws.openSettings} />}
          {/* 1. Identification */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-jetbrains text-xs tracking-wide text-slate-600">{t('1 · IDENTIFICATION DES PALETTES')}</div>
              {!ws && <div className="flex gap-1.5">
                <button type="button" data-testid="example" onClick={() => { setInput(exampleInput(imperial())); setDone(null); }} className="font-jetbrains text-[11px] px-2.5 py-1.5 rounded-md bg-blue-50 text-blue-700">{t('Exemple')}</button>
                <button type="button" data-testid="clear" onClick={() => { setInput({ ...DEFAULT_INPUT, weightUnit: imperial() ? 'lb' : 'kg' }); setDone(null); }} className="font-jetbrains text-[11px] px-2.5 py-1.5 rounded-md border border-slate-200 text-slate-600">{t('Vider')}</button>
              </div>}
            </div>
            {!ws && input.prefix === exampleInput(imperial()).prefix && input.mode === 'gs1' && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2">{t('Exemple avec un préfixe de démonstration GS1 : remplacez-le par le vôtre avant d’imprimer.')}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5" role="radiogroup">
              {[['gs1', t('Créer des SSCC'), t('avec mon préfixe GS1')], ['existing', t('SSCC existants'), t('déjà attribués (ERP, WMS)')], ['internal', t('Sans préfixe GS1'), t('identifiant interne')]].map(([m, l, d]) => (
                <button key={m} type="button" role="radio" aria-checked={input.mode === m} onClick={() => set({ mode: m })}
                  className={`text-left px-3 py-2 rounded-lg border text-sm ${input.mode === m ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                  <span className="block font-medium">{l}</span><span className="block text-xs text-slate-500">{d}</span>
                </button>
              ))}
            </div>
            {wsGs1 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" data-testid="ws-serials">
                <Field label={t('Préfixe entreprise GS1')} className="col-span-2"><input value={`${input.extension} · ${input.prefix}`} readOnly className={`${inputCls} bg-slate-50 font-jetbrains`} data-testid="prefix" /></Field>
                <Field label={t('Nb de palettes')}><input value={input.count} onChange={(e) => set({ count: e.target.value.replace(/\D/g, '').slice(0, 3) })} inputMode="numeric" className={inputCls} data-testid="count" /></Field>
                <div className="col-span-2 sm:col-span-4 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                  {nextSerial == null ? t('Lecture du compteur…') : committed
                    ? t('SSCC réservés : n° {a} à {b}. Réimprimer ce lot ne consomme pas de nouveau numéro.', { a: Number(input.serial).toLocaleString(), b: (Number(input.serial) + labels.length - 1).toLocaleString() })
                    : t('Numéros attribués à l’impression par le compteur partagé de l’équipe (à partir du n° {n}) : jamais deux palettes avec le même SSCC.', { n: nextSerial.toLocaleString() })}
                </div>
              </div>
            )}
            {input.mode === 'gs1' && !wsGs1 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Field label={t('Préfixe entreprise GS1')} className="col-span-2"><input value={input.prefix} onChange={(e) => set({ prefix: e.target.value.replace(/\D/g, '').slice(0, 12) })} inputMode="numeric" placeholder="3012345" className={inputCls} data-testid="prefix" /></Field>
                <Field label={t('Extension')} hint="0-9"><input value={input.extension} onChange={(e) => set({ extension: e.target.value.replace(/\D/g, '').slice(0, 1) })} inputMode="numeric" className={inputCls} /></Field>
                <Field label={t('Nb de palettes')}><input value={input.count} onChange={(e) => set({ count: e.target.value.replace(/\D/g, '').slice(0, 3) })} inputMode="numeric" className={inputCls} /></Field>
                <Field label={t('Premier n° de série')} hint={input.prefix ? t('max {n}', { n: maxSerial(input.prefix).toLocaleString() }) : null} className="col-span-2">
                  <input value={input.serial} onChange={(e) => set({ serial: e.target.value.replace(/\D/g, '').slice(0, 11) })} inputMode="numeric" className={inputCls} data-testid="serial" />
                </Field>
                {storedNext && storedNext !== Number(input.serial) && (
                  <div className="col-span-2 self-end text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2">
                    {t('Déjà imprimés jusqu’au n° {n} avec ce préfixe.', { n: storedNext - 1 })}{' '}
                    <button type="button" onClick={() => set({ serial: String(storedNext) })} className="underline font-medium">{t('Reprendre à {n}', { n: storedNext })}</button>
                  </div>
                )}
              </div>
            )}
            {input.mode === 'existing' && (
              <Field label={t('SSCC (un par ligne)')} hint={t('18 chiffres, (00) facultatif')}>
                <textarea value={input.ssccList} onChange={(e) => set({ ssccList: e.target.value })} rows={3} className={`${inputCls} font-jetbrains`} placeholder="376123450000012347" />
              </Field>
            )}
            {input.mode === 'internal' && (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <Field label={t('Préfixe')}><input value={input.internalPrefix} onChange={(e) => set({ internalPrefix: e.target.value.slice(0, 12) })} className={inputCls} /></Field>
                  <Field label={t('Premier n°')}><input value={input.serial} onChange={(e) => set({ serial: e.target.value.replace(/\D/g, '').slice(0, 9) })} inputMode="numeric" className={inputCls} /></Field>
                  <Field label={t('Nb de palettes')}><input value={input.count} onChange={(e) => set({ count: e.target.value.replace(/\D/g, '').slice(0, 3) })} inputMode="numeric" className={inputCls} /></Field>
                </div>
                <p className="flex gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                  <Info size={14} className="shrink-0 mt-0.5 text-slate-400" />
                  <span>{t('Sans préfixe GS1, l’étiquette porte un identifiant interne en Code 128 : ce n’est pas un SSCC. La grande distribution et beaucoup de clients exigent un vrai SSCC : le préfixe s’obtient en adhérant à GS1 France.')}{' '}
                    <a href="https://www.gs1.fr" target="_blank" rel="noopener noreferrer" className="underline" style={{ color: BLUE }}>gs1.fr</a></span>
                </p>
              </>
            )}
          </section>

          {/* 2. Expéditeur / destinataire */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="font-jetbrains text-xs tracking-wide text-slate-600">{t('2 · EXPÉDITEUR ET DESTINATAIRE')}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t('Expéditeur')}><textarea value={input.from} onChange={(e) => set({ from: e.target.value })} rows={3} className={inputCls} placeholder={t('Nom\nAdresse\nCode postal Ville')} /></Field>
              <Field label={t('Destinataire')}><textarea value={input.to} onChange={(e) => set({ to: e.target.value })} rows={3} className={inputCls} placeholder={t('Nom\nAdresse\nCode postal Ville')} /></Field>
              <Field label={t('Code postal de livraison')} hint="AI 420"><input value={input.shipToPost} onChange={(e) => set({ shipToPost: e.target.value.replace(/\s/g, '').slice(0, 20) })} className={inputCls} /></Field>
              <Field label={t('GLN du lieu de livraison')} hint={t('AI 410, facultatif')}><input value={input.shipToGln} onChange={(e) => set({ shipToGln: e.target.value.replace(/\D/g, '').slice(0, 13) })} inputMode="numeric" className={inputCls} /></Field>
            </div>
            <label className="flex items-start gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={!!input.shipBarcodes} onChange={(e) => set({ shipBarcodes: e.target.checked })} className="mt-0.5" data-testid="ship-barcodes" />
              <span>{t('Coder aussi commande, GLN et code postal en codes-barres (AI 400, 410, 420)')} <span className="text-slate-400">· {t('si le client l’exige : prévoir une étiquette A5')}</span></span>
            </label>
          </section>

          {/* 3. Contenu */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-jetbrains text-xs tracking-wide text-slate-600">{t('3 · CONTENU DE LA PALETTE')}</div>
              <div className="inline-flex rounded-md border border-slate-200 p-0.5 text-xs">
                {[[true, t('Homogène')], [false, t('Mixte')]].map(([v, l]) => (
                  <button key={String(v)} type="button" onClick={() => set({ homogeneous: v })} className={`px-2.5 py-1 rounded ${input.homogeneous === v ? 'bg-blue-600 text-white' : 'text-slate-600'}`}>{l}</button>
                ))}
              </div>
            </div>
            <p className="text-xs text-slate-500">{input.homogeneous ? t('Un seul article : son GTIN (AI 02) et le nombre de colis (AI 37) sont codés.') : t('Plusieurs articles : seul le SSCC identifie la palette ; le détail suit sur la liste de colisage.')}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {input.homogeneous && <Field label={t('GTIN du colis')} hint="AI 02" className="col-span-2"><input value={input.gtin} onChange={(e) => set({ gtin: e.target.value.replace(/\D/g, '').slice(0, 14) })} inputMode="numeric" className={inputCls} placeholder="03012345678902" /></Field>}
              <Field label={t('Nombre de colis')} hint={input.homogeneous ? 'AI 37' : null}><input value={input.units} onChange={(e) => set({ units: e.target.value.replace(/\D/g, '').slice(0, 8) })} inputMode="numeric" className={inputCls} /></Field>
              <Field label={t('Lot')} hint="AI 10"><input value={input.batch} onChange={(e) => set({ batch: e.target.value.replace(/\s/g, '').slice(0, 20) })} className={inputCls} /></Field>
              <Field label={t('Date')} className="col-span-2">
                <div className="flex gap-1.5">
                  <select value={input.dateKind} onChange={(e) => set({ dateKind: e.target.value })} className={`${inputCls} w-auto`}>
                    <option value="15">{t('DDM (AI 15)')}</option><option value="17">{t('DLC (AI 17)')}</option>
                  </select>
                  <input type="date" value={input.date} onChange={(e) => set({ date: e.target.value })} className={inputCls} />
                </div>
              </Field>
              <Field label={t('Poids brut')} hint={input.weightUnit === 'lb' ? 'AI 3401' : 'AI 3301'}>
                <div className="flex gap-1.5">
                  <input value={input.weight} onChange={(e) => set({ weight: e.target.value.replace(/[^\d.,]/g, '').slice(0, 8) })} inputMode="decimal" className={inputCls} />
                  <select value={input.weightUnit} onChange={(e) => set({ weightUnit: e.target.value })} className={`${inputCls} w-auto`}><option value="kg">kg</option><option value="lb">lb</option></select>
                </div>
              </Field>
              <Field label={t('N° de commande client')} hint="AI 400"><input value={input.order} onChange={(e) => set({ order: e.target.value.replace(/\s/g, '').slice(0, 30) })} className={inputCls} /></Field>
              <Field label={t('Désignation')} hint={t('texte libre')} className="col-span-2 sm:col-span-4"><input value={input.description} onChange={(e) => set({ description: e.target.value.slice(0, 80) })} className={inputCls} /></Field>
            </div>
          </section>

          <CheckDigitCalc />
        </div>

        {/* Aperçu et sorties */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 lg:sticky lg:top-20">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <div className="font-jetbrains text-xs tracking-wide text-slate-600">{t('4 · APERÇU ET IMPRESSION')}</div>
              <div className="flex items-center gap-1.5 text-xs">
                <select value={input.format} onChange={(e) => setLayout({ format: e.target.value })} className="px-2 py-1 border border-slate-200 rounded-md bg-white" aria-label={t('Format')}>
                  <option value="A6">A6 · 105 × 148 mm</option><option value="A5">A5 · 148 × 210 mm</option>
                </select>
                <select value={input.copies} onChange={(e) => setLayout({ copies: Number(e.target.value) })} className="px-2 py-1 border border-slate-200 rounded-md bg-white" aria-label={t('Exemplaires')}>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{t('{n} ex. / palette', { n })}</option>)}
                </select>
              </div>
            </div>

            {errors.length > 0 && (
              <ul className="space-y-1" data-testid="sscc-errors">
                {errors.map((e) => <li key={e} className="flex gap-1.5 text-xs text-red-700"><AlertTriangle size={13} className="shrink-0 mt-0.5" />{ERRORS[e]?.() ?? e}</li>)}
                {tooTall && input.format === 'A6' && <li><button type="button" onClick={() => setLayout({ format: 'A5' })} className="text-xs font-medium underline" style={{ color: BLUE }} data-testid="to-a5">{t('Passer en A5')}</button></li>}
              </ul>
            )}
            {input.mode === 'gs1' && !input.prefix && <p className="text-xs text-slate-500">{t('Saisissez votre préfixe entreprise GS1 pour créer les SSCC.')}</p>}

            {ready && (
              <>
                <div className="overflow-auto rounded-lg bg-slate-100 p-3 flex justify-center" data-testid="sscc-preview">
                  <div className="shadow-md origin-top" style={{ zoom: input.format === 'A5' ? 0.7 : 0.9 }}><LabelView label={labels[0]} input={input} onOverflow={setTooTall} /></div>
                </div>
                <div className="text-xs text-slate-500">{t('{n} étiquette(s) × {c} exemplaire(s). Aperçu de la première.', { n: labels.length, c: input.copies })}</div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={printLabels} disabled={!canOutput} className="disabled:opacity-50 col-span-2 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-white text-sm" style={{ background: BLUE }} data-testid="sscc-print">
                    <Printer size={16} />{t('Imprimer / PDF')}
                  </button>
                  <div className="col-span-2 flex items-center gap-2 text-xs text-slate-600">
                    <span>ZPL</span>
                    <select value={dpi} onChange={(e) => setDpi(Number(e.target.value))} className="px-2 py-1 border border-slate-200 rounded-md bg-white" aria-label="dpi"><option value={203}>203 dpi</option><option value={300}>300 dpi</option></select>
                  </div>
                  <button onClick={zplFile} disabled={!canOutput} className="disabled:opacity-50 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50"><Download size={15} />{t('Fichier ZPL')}</button>
                  <button onClick={zplCopy} disabled={!canOutput} className="disabled:opacity-50 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50">{copied ? <Check size={15} /> : <Copy size={15} />}{t('Copier le ZPL')}</button>
                  <button onClick={csvFile} disabled={!canOutput} className="disabled:opacity-50 col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50"><ListOrdered size={15} />{t('Liste des {n} identifiants (CSV)', { n: labels.length })}</button>
                </div>
                {wsError && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2" data-testid="ws-error">{wsError}</p>}
                {done && !ws && <p className="text-xs text-green-700 bg-green-50 border border-green-200 rounded-md px-3 py-2" data-testid="sscc-next">{t('Prochain n° de série pour ce préfixe : {n}. Ne réutilisez jamais un SSCC déjà imprimé.', { n: done.next })}</p>}
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {t('Pose : deux étiquettes identiques sur deux côtés adjacents, codes-barres entre 400 et 800 mm du sol, à 50 mm au moins du bord. Imprimez à 100 % (sans « ajuster à la page ») pour garder la taille des codes-barres.')}{' '}
                  <a href={toolHref('zpl', getCurrentLang())} className="underline" style={{ color: BLUE }}>{t('Vérifier le ZPL')}</a>
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      <SeoFold>
        {(() => { const seo = en ? toolSeoEn('etiquette-palette-sscc') : toolSeo('etiquette-palette-sscc'); return (
          <>
            {(seo?.sections ?? []).map((x) => (
              <section key={x.h}><h2 className="font-bricolage font-bold text-xl text-slate-900 mb-2">{x.h}</h2><p className="text-slate-600 leading-relaxed">{x.p}</p></section>
            ))}
            <section>
              <h2 className="font-bricolage font-bold text-xl text-slate-900 mb-3">{t('Questions fréquentes')}</h2>
              <div className="space-y-3">
                {(seo?.faq ?? []).map((f) => (
                  <details key={f.q} className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                    <summary className="font-jetbrains text-sm text-slate-800 cursor-pointer">{f.q}</summary>
                    <p className="text-slate-600 text-sm mt-2 leading-relaxed">{f.a}</p>
                  </details>
                ))}
              </div>
            </section>
          </>
        ); })()}
      </SeoFold>
      {printable}
    </div>
  );
}
