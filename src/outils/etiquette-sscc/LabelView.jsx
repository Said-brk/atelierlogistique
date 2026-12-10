// Rendu d'une étiquette logistique GS1 à taille réelle (mm) et feuille d'impression (une page par étiquette).
// Partagé par l'outil public et les étiquettes de palettisation de l'espace.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FORMATS, X_MM } from './label';
import { t } from '../../shared/i18n/core';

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

/** Feuille d'impression : pages = [{ key, label, input }] au format donné (une page par étiquette et exemplaire). */
export function PrintSheet({ format, pages }) {
  if (typeof document === 'undefined') return null;
  const { w, h } = FORMATS[format];
  return createPortal(
    <div className="sscc-print" aria-hidden="true">
      <style>{`@media screen{.sscc-print{display:none}}@media print{@page{size:${w}mm ${h}mm;margin:0}body>*:not(.sscc-print){display:none!important}.sscc-print .sscc-page{break-after:page;page-break-after:always}}`}</style>
      {pages.map((p) => <div key={p.key} className="sscc-page"><LabelView label={p.label} input={{ ...p.input, format }} /></div>)}
    </div>, document.body);
}
