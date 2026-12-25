// Feuille « lettre de voiture » (nationale ou CMR), en HTML : la même pour l'aperçu à l'écran et l'impression.
// Une page par exemplaire (davantage si le contenu l'exige : rien n'est coupé). CMR : cases numérotées comme le formulaire international (et le générateur public),
// libellés français et anglais. Styles dans la feuille : rien ne dépend de Tailwind, l'impression est identique partout.

import { cityLine, countryCode, maxLines, numberOf, printedLines, totalsOf } from '../../outils/lettre-voiture/waybill';
import { t as tr, getCurrentLang, numLocale } from '../../shared/i18n/core';
import { kgToW, m3ToV, volumeUnit, weightUnit } from '../../shared/units/units';

export const sheetCss = `
.wb{box-sizing:border-box;width:190mm;min-height:275mm;display:flex;flex-direction:column;font:9.5pt/1.3 Arial,Helvetica,sans-serif;color:#000;background:#fff}
.wb *{box-sizing:border-box}
.wb.letter{min-height:257mm}
.wb.cmr{font-size:9pt}
.wb.cmr table{font-size:8.5pt}
.wb-copy{display:flex;justify-content:space-between;gap:4mm;padding:1mm 2mm;color:#fff;font-weight:700;font-size:8pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.wb-head{display:flex;justify-content:space-between;align-items:flex-end;gap:6mm;padding:2.5mm 0}
.wb-title{font-size:15pt;font-weight:700;line-height:1.1}
.wb-sub{font-size:7pt;margin-top:.8mm;max-width:118mm}
.wb-num{text-align:right;font-size:9.5pt;white-space:nowrap}
.wb-grid{display:grid;border-left:.3mm solid #000;border-top:.3mm solid #000}
.wb-box{border-right:.3mm solid #000;border-bottom:.3mm solid #000;padding:1.2mm 1.8mm;min-height:9mm;min-width:0;overflow-wrap:anywhere}
.wb-lab{font-size:7pt;color:#333;line-height:1.2;margin-bottom:.8mm}
.wb-lab b{font-size:7.5pt;color:#000;margin-right:1mm}
.wb-val{white-space:pre-line}
.wb-strong{font-weight:700}
.wb table{width:100%;table-layout:fixed;border-collapse:collapse;border-left:.3mm solid #000;font-size:9pt}
.wb th,.wb td{border-right:.3mm solid #000;border-bottom:.3mm solid #000;padding:1mm 1.4mm;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.wb th{font-size:7pt;font-weight:400;color:#333}
.wb th b{color:#000;font-size:7.5pt;margin-right:1mm}
.wb td.n,.wb th.n{text-align:right}.wb td.n{white-space:nowrap}
.wb tr{break-inside:avoid}.wb tfoot{display:table-row-group}.wb tfoot td{font-weight:700}
.wb-fill{flex:1;min-height:14mm;border-left:.3mm solid #000;border-right:.3mm solid #000;border-bottom:.3mm solid #000}
.wb-sign{break-inside:avoid;display:grid;grid-template-columns:1fr 1fr 1fr;border-left:.3mm solid #000}
.wb-sign .wb-box{height:32mm}
`;

const COPY = [
  { color: '#B91C1C', label: () => tr('Exemplaire expéditeur') },
  { color: '#1D4ED8', label: () => tr('Exemplaire destinataire') },
  { color: '#15803D', label: () => tr('Exemplaire transporteur') },
  { color: '#111827', label: () => tr('Exemplaire administration') },
];
const copyOf = (i, kind) => (i < 3 || (i === 3 && kind === 'cmr') ? COPY[i] : { color: '#475569', label: () => tr('Exemplaire {n}', { n: i + 1 }) });

/** « Libellé : » en français, « Label: » en anglais. */
const colon = (label) => `${label}${getCurrentLang() === 'en' ? ':' : ' :'} `;
const num = (v, d) => (Number(v) || 0).toLocaleString(numLocale(), { maximumFractionDigits: d });
const kg = (v) => (v ? num(kgToW(v), 1) : '');
const m3 = (v) => (v ? num(m3ToV(v), 2) : '');

/** Date AAAA-MM-JJ, sans décalage de fuseau. */
export function dayText(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString(numLocale(), { day: '2-digit', month: getCurrentLang() === 'en' ? 'short' : '2-digit', year: 'numeric' }) : '';
}

/** Pays en toutes lettres quand la saisie est un code (« BE » → « Belgique »). */
function countryName(v) {
  const c = countryCode(v);
  if (!c || c.length !== 2) return v;
  try { return new Intl.DisplayNames([getCurrentLang()], { type: 'region' }).of(c) ?? v; } catch { return v; }
}
const place = (p, country) => [p.address, cityLine(p), country && countryName(p.country)].filter(Boolean).join('\n');

function Party({ p, country, id }) {
  return (
    <>
      <div className="wb-strong">{p.name}</div>
      <div className="wb-val">{place(p, country)}</div>
      {id && p.regId && <div>{colon(tr('SIREN / TVA'))}{p.regId}</div>}
      {p.contact && <div>{p.contact}</div>}
    </>
  );
}

/** Libellé d'une case CMR : numéro, français et anglais (langue de l'utilisateur en premier). */
function Lab({ no, fr, en }) {
  const [a, b] = getCurrentLang() === 'en' ? [en, fr] : [fr, en];
  return <div className="wb-lab">{no && <b>{no}</b>}{a}{b && b !== a && ` / ${b}`}</div>;
}
const Box = ({ children, span, style, ...lab }) => <div className="wb-box" style={{ ...(span ? { gridColumn: `span ${span}` } : {}), ...style }}><Lab {...lab} />{children}</div>;
const Plain = ({ label, children, span }) => <div className="wb-box" style={span ? { gridColumn: `span ${span}` } : undefined}><div className="wb-lab">{label}</div>{children}</div>;

function Goods({ w, cmr, max }) {
  const lines = printedLines(w, max, (n) => tr('{n} autres lignes : voir liste de colisage', { n }));
  const t = totalsOf(w);
  const head = [
    ['6', 'Marques et numéros', 'Marks and numbers', tr('Marques et numéros')],
    ['7', 'Nombre', 'Number', tr('Nombre'), 'n'],
    ['8', 'Emballage', 'Packing', tr('Emballage')],
    ['9', 'Nature de la marchandise', 'Nature of the goods', tr('Nature de la marchandise')],
    ...(cmr ? [['10', 'N° statistique', 'Statistical no.', '']] : []),
    ['11', `Poids brut (${weightUnit()})`, `Gross weight (${weightUnit()})`, tr('Poids brut ({u})', { u: weightUnit() }), 'n'],
    ['12', `Volume (${volumeUnit()})`, null, tr('Volume ({u})', { u: volumeUnit() }), 'n'],
  ];
  return (
    <table>
      <colgroup>{(cmr ? [31, 17, 29, 49, 21, 24, 19] : [36, 15, 34, 61, 24, 20]).map((mm, i) => <col key={i} style={{ width: `${mm}mm` }} />)}</colgroup>
      <thead><tr>{head.map(([no, fr, en, label, c]) => <th key={no} className={c}>{cmr ? <Lab no={no} fr={fr} en={en ?? fr} /> : label}</th>)}</tr></thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.id}>
            <td>{l.marks}</td><td className="n">{num(l.packages, 0)}</td><td>{l.packaging}</td>
            <td>{l.nature}{l.units > 0 && <span> ({tr('{n} colis', { n: num(l.units, 0) })})</span>}</td>
            {cmr && <td />}
            <td className="n">{kg(l.weightKg)}</td><td className="n">{m3(l.volumeM3)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot><tr><td>{tr('Total')}</td><td className="n">{num(t.packages, 0)}</td><td colSpan={cmr ? 3 : 2}>{t.units > 0 && tr('soit {n} colis sur palettes', { n: num(t.units, 0) })}</td><td className="n">{kg(t.weightKg)}</td><td className="n">{m3(t.volumeM3)}</td></tr></tfoot>
    </table>
  );
}

const vehicleText = (w, sep = '\n') => [w.truckLabel, w.plate && colon(tr('Immatriculation')) + w.plate, w.driver && colon(tr('Conducteur')) + w.driver].filter(Boolean).join(sep);
const refsText = (w) => [w.reference && `${tr('Réf.')} ${w.reference}`, w.orders.length > 0 && `${tr('Commande(s)')} ${w.orders.join(', ')}`].filter(Boolean).join(' · ');
const Check = ({ on, children }) => <span style={{ marginRight: '4mm' }}>{on ? '☒' : '☐'} {children}</span>;

function National({ w, max }) {
  return (
    <>
      <div className="wb-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <Plain label={tr('Expéditeur · lieu de chargement')}><Party p={w.sender} country /></Plain>
        <Plain label={tr('Destinataire · lieu de déchargement')}><Party p={w.receiver} country /></Plain>
        <Plain label={tr('Transporteur')}><Party p={w.carrier} country id /></Plain>
        <Plain label={tr('Véhicule')}><div className="wb-val">{vehicleText(w)}</div></Plain>
        <Plain label={tr('Date de prise en charge')}><span className="wb-strong">{dayText(w.pickupDate)}</span></Plain>
        <Plain label={tr('Date de livraison prévue')}><span className="wb-strong">{dayText(w.deliveryDate)}</span></Plain>
      </div>
      <Goods w={w} max={max} />
      <div className="wb-grid" style={{ gridTemplateColumns: '1fr 1fr', borderTop: 0 }}>
        <Plain label={tr('Instructions de l’expéditeur')}><div className="wb-val">{w.instructions}</div></Plain>
        <Plain label={tr('Documents joints')}><div className="wb-val">{w.docs}</div></Plain>
        <Plain label={tr('Port à la charge de')}><Check on={w.payment === 'sender'}>{tr('l’expéditeur (port payé)')}</Check><Check on={w.payment === 'receiver'}>{tr('le destinataire (port dû)')}</Check></Plain>
        <Plain label={tr('Contre-remboursement')}>{w.cod}</Plain>
        <Plain label={tr('Établie à, le')} span={2}><span className="wb-strong">{[w.issuedPlace, dayText(w.issuedDate)].filter(Boolean).join(', ')}</span></Plain>
      </div>
      <div className="wb-box wb-fill" style={{ borderTop: 0 }}><div className="wb-lab">{tr('Réserves et observations (au chargement, à la livraison)')}</div></div>
      <div className="wb-sign">
        {[tr('L’expéditeur'), tr('Le transporteur'), tr('Le destinataire')].map((h) => <Plain key={h} label={colon(h) + tr('nom, date, signature et cachet')} />)}
      </div>
    </>
  );
}

function Cmr({ w, max }) {
  return (
    <>
      <div className="wb-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <Box no="1" fr="Expéditeur (nom, adresse, pays)" en="Sender"><Party p={w.sender} country /></Box>
        <Box no="16" fr="Transporteur (nom, adresse, pays)" en="Carrier"><Party p={w.carrier} country id /><div>{vehicleText(w, ' · ')}</div></Box>
        <Box no="2" fr="Destinataire (nom, adresse, pays)" en="Consignee"><Party p={w.receiver} country /></Box>
        <Box no="17" fr="Transporteurs successifs" en="Successive carriers" />
        <Box no="3" fr="Lieu prévu pour la livraison" en="Place of delivery"><div className="wb-val">{place(w.receiver, true)}</div>{w.deliveryDate && <div>{dayText(w.deliveryDate)}</div>}</Box>
        <Box no="4" fr="Lieu et date de la prise en charge" en="Place and date of taking over"><div className="wb-val">{place(w.sender, true)}</div><div className="wb-strong">{dayText(w.pickupDate)}</div></Box>
        <Box no="5" fr="Documents annexés" en="Documents attached" span={2}><div className="wb-val">{w.docs}</div></Box>
      </div>
      <Goods w={w} max={max} cmr />
      <div className="wb-grid" style={{ gridTemplateColumns: '1fr 1fr', borderTop: 0 }}>
        <Box no="13" fr="Instructions de l’expéditeur (douane, autres)" en="Sender’s instructions"><div className="wb-val">{w.instructions}</div></Box>
        <Box no="19" fr="Conventions particulières" en="Special agreements"><div className="wb-val">{w.agreements}</div></Box>
        <Box no="14 · 20" fr="Frais de transport à payer par" en="Carriage to be paid by"><Check on={w.payment === 'sender'}>{tr('L’expéditeur')}</Check><Check on={w.payment === 'receiver'}>{tr('Le destinataire')}</Check></Box>
        <Box no="15" fr="Remboursement" en="Cash on delivery">{w.cod}</Box>
        <Box no="21" fr="Établie à, le" en="Established in, on" span={2}><span className="wb-strong">{[w.issuedPlace, dayText(w.issuedDate)].filter(Boolean).join(', ')}</span></Box>
      </div>
      <div className="wb-box wb-fill" style={{ borderTop: 0 }}><Lab no="18" fr="Réserves et observations du transporteur" en="Carrier’s reservations and observations" /></div>
      <div className="wb-sign">
        <Box no="22" fr="Signature et timbre de l’expéditeur" en="Sender" />
        <Box no="23" fr="Signature et timbre du transporteur" en="Carrier" />
        <Box no="24" fr="Marchandise reçue : lieu, date, signature et timbre du destinataire" en="Goods received" />
      </div>
    </>
  );
}

/** Un exemplaire d'une lettre. `copy` : 0 expéditeur, 1 destinataire, 2 transporteur, 3 administration (CMR). */
export default function WaybillSheet({ w: data, kind, code, copy = 0, letter = false }) {
  const cmr = kind === 'cmr';
  const max = maxLines(kind, letter);
  // Lignes réunies faute de place : la liste de colisage, qui les détaille, accompagne la lettre.
  const w = data.lines.length > max && !data.docs ? { ...data, docs: tr('Liste de colisage') } : data;
  const c = copyOf(copy, kind);
  const [clause, clauseEn] = [
    'Ce transport est soumis, nonobstant toute clause contraire, à la Convention relative au contrat de transport international de marchandises par route (CMR).',
    'This carriage is subject, notwithstanding any clause to the contrary, to the Convention on the Contract for the International Carriage of Goods by Road (CMR).',
  ];
  return (
    <div className={`wb${cmr ? ' cmr' : ''}${letter ? ' letter' : ''}`}>
      <div className="wb-copy" style={{ background: c.color }}><span>{copy + 1} · {c.label()}</span><span>{numberOf(w, kind, code)}</span></div>
      <div className="wb-head">
        <div>
          <div className="wb-title">{cmr ? tr('Lettre de voiture internationale (CMR)') : tr('Lettre de voiture nationale')}</div>
          {cmr && <div className="wb-sub">{clause}<br />{clauseEn}</div>}
        </div>
        <div className="wb-num">
          <div>{tr('N°')} <b>{numberOf(w, kind, code)}</b></div>
          <div>{tr('Chargement')} {code}{w.truck != null && ` · ${tr('Camion {n}', { n: w.truck })}`}</div>
          {refsText(w) && <div>{refsText(w)}</div>}
        </div>
      </div>
      {cmr ? <Cmr w={w} max={max} /> : <National w={w} max={max} />}
    </div>
  );
}
