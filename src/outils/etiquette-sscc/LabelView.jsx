// Rendu d'une étiquette logistique GS1 à taille réelle (mm) et feuille d'impression (une page par étiquette).
// Partagé par l'outil public et les étiquettes de palettisation de l'espace.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FORMATS, X_MM } from './label';
import { t } from '../../shared/i18n/core';
import { printCss } from '../../shared/print/printOnly';

// Encodeur de codes-barres (bwip-js), chargé à la demande : il ne pèse que sur cette page.
let bwipPromise = null;
const loadBwip = () => (bwipPromise ??= import('bwip-js/browser').then((m) => m.default ?? m));

/** Code-barres SVG à l'échelle réelle : largeur = modules × dimension X, hauteur 32 mm. */
export function Barcode({ bcid, text }) {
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
export function LabelView({ label, input, onOverflow }) {
  const { w, h } = FORMATS[input.format];
  const k = input.format === 'A5' ? 1.15 : 1;
  const pt = (v) => `${v * k}pt`;
  // Resserrement (niveaux 3 et 4, voir label.ts) : adresses sur une ligne, données sur 3 colonnes, expéditeur retiré.
  const c = input.compact ?? 0;
  const tight = c >= 3;
  const from = c >= 4 ? '' : input.from;
  const to = tight ? (input.to ?? '').split('\n').filter(Boolean).join(' · ') : input.to;
  // Contenu plus haut que l'étiquette : le code-barres SSCC (en bas) serait coupé à l'impression.
  // Mesuré quand le contenu change (pas à chaque rendu), et signalé seulement quand le résultat change :
  // un rendu ne peut pas relancer la mesure en boucle (erreur React #185).
  const ref = useRef(null);
  const report = useRef(onOverflow);
  report.current = onOverflow;
  const hasReport = !!onOverflow;
  useLayoutEffect(() => {
    if (!hasReport || !ref.current) return undefined;
    const el = ref.current;
    let last = null;
    const check = () => {
      const over = el.scrollHeight > el.clientHeight + 1;
      if (over === last) return;
      last = over;
      report.current?.(over);
    };
    check();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    ro?.observe(el); [...el.children].forEach((c) => ro?.observe(c));
    return () => ro?.disconnect();
  }, [hasReport, label, input]);
  return (
    <div ref={ref} className="sscc-label bg-white text-black flex flex-col" style={{ width: `${w}mm`, height: `${h}mm`, padding: '4mm 5mm', fontFamily: 'Arial, Helvetica, sans-serif', boxSizing: 'border-box', overflow: 'hidden' }}>
      {(from || to) && (
        <div style={{ borderBottom: '0.4mm solid #000', paddingBottom: tight ? '1mm' : '2mm', marginBottom: tight ? '1mm' : '2mm' }}>
          {from && <div style={{ fontSize: pt(tight ? 6 : 7), lineHeight: 1.15 }}><b>FROM</b> · {from.split('\n').join(' · ')}</div>}
          {to && <div style={{ fontSize: pt(tight ? 8 : 9), marginTop: from ? '1mm' : 0, whiteSpace: 'pre-line', lineHeight: 1.1 }}><b style={{ fontSize: pt(7) }}>TO </b>{to}</div>}
        </div>
      )}
      <div style={{ fontSize: pt(7) }}>{label.gs1 ? 'SSCC' : t('ID INTERNE (non GS1)')}</div>
      <div style={{ fontSize: pt(tight ? 12 : 14), fontWeight: 700, letterSpacing: '0.3pt' }}>{label.idText}</div>
      {label.fields.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tight ? 3 : 2}, minmax(0, 1fr))`, columnGap: '3mm', rowGap: tight ? '0.5mm' : '1mm', marginTop: tight ? '1mm' : '2mm' }}>
          {label.fields.map((f) => (
            <div key={f.title} style={{ minWidth: 0 }}><div style={{ fontSize: pt(6) }}>{f.title}</div><div style={{ fontSize: pt(tight ? 9 : 10), fontWeight: 700, overflowWrap: 'anywhere' }}>{f.value}</div></div>
          ))}
        </div>
      )}
      {input.description && c < 4 && <div style={{ fontSize: pt(8), marginTop: '1.5mm' }}>{input.description}</div>}
      <div className="flex-1" />
      {label.bars.map((b) => (
        <div key={b.encode} style={{ marginTop: tight ? '1mm' : '2mm', textAlign: 'center' }}>
          <Barcode bcid={b.bcid} text={b.encode} />
          <div style={{ fontSize: pt(8), fontFamily: '"OCR-B", "Courier New", monospace', marginTop: '0.8mm' }}>{b.hri}</div>
        </div>
      ))}
    </div>
  );
}

/** Feuille d'impression : pages = [{ key, label, input }] au format donné (une page par étiquette et exemplaire). */
export function PrintSheet({ format, pages }) {
  if (typeof document === 'undefined') return null;
  const { w, h } = FORMATS[format];
  return createPortal(
    <div className="sscc-print" aria-hidden="true">
      <style>{`@media screen{.sscc-print{display:none}}${printCss('sscc', 'sscc-print')}@media print{@page{size:${w}mm ${h}mm;margin:0}.sscc-print .sscc-page{break-after:page;page-break-after:always}}`}</style>
      {pages.map((p) => <div key={p.key} className="sscc-page"><LabelView label={p.label} input={{ ...p.input, format }} /></div>)}
    </div>, document.body);
}
