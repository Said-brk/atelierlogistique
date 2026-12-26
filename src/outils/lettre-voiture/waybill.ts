// Lettres de voiture d'un chargement. Pur (sans React ni Supabase), testé seul.
//
//  • Une lettre par lieu de livraison, et par véhicule quand une flotte est proposée.
//  • Type : nationale (même pays au départ et à l'arrivée) ou CMR (transport international), déduit des adresses.
//      nationale : mentions de l'article 4 de l'arrêté français du 9 novembre 1999 ;
//      CMR       : mentions de l'article 6 de la convention de Genève du 19 mai 1956.
//  • Marchandise : ce qui est réellement placé dans le plan ; les lignes saisies seulement si aucun plan n'est
//    calculé (isPlanned). Palettes issues d'une
//    palettisation : une ligne par palettisation, nature = articles qu'elles contiennent. Palettes saisies directement :
//    une ligne chacune, nature = article reconnu, sinon la référence si elle décrit la marchandise, sinon la nature
//    par défaut de l'entreprise.
//  • Rien n'est bloquant : ce qui manque est signalé (issues) et peut être complété sur la lettre (applyEdits).

import type { SsccRefs, Site, Destination } from '../etiquette-sscc/workspace';
import { findArticle, findDestination, type PlanPallet } from '../etiquette-sscc/pallets';
import { baseRowId } from '../palettisation/lots';

export type WaybillKind = 'national' | 'cmr';

export interface WaybillParty {
  name: string; address: string; postalCode: string; city: string; country: string; contact: string;
  regId: string;   // transporteur : SIREN, n° de TVA intracommunautaire, USDOT…
}
export interface WaybillLine {
  id: string; marks: string; packages: number; packaging: string; nature: string;
  weightKg: number; volumeM3: number; units: number | null;   // units : colis sur les palettes, si connu
}
export interface Waybill {
  key: string; number: string; index: number;   // number : vide = numéro proposé (numberOf)
  truck: number | null; truckLabel: string;      // null : un seul véhicule
  sender: WaybillParty; carrier: WaybillParty; receiver: WaybillParty;
  known: boolean;                                 // destination trouvée dans les tables de référence
  pickupDate: string; deliveryDate: string;       // AAAA-MM-JJ
  issuedPlace: string; issuedDate: string;
  lines: WaybillLine[]; orders: string[]; reference: string;
  plate: string; driver: string;
  docs: string; instructions: string; cod: string; agreements: string;
  payment: 'sender' | 'receiver';
}
export interface WaybillSettings { nature: string; copies: number | null; payment: 'sender' | 'receiver'; instructions: string }

interface Item { kind: string; code: string; label: string; data?: Record<string, unknown>; active?: boolean }
interface Row {
  id: string; reference?: string; quantity?: number | string; length?: number | string; width?: number | string; height?: number | string;
  weight?: number | string; destination?: string; stop?: number; origin?: string; unitIds?: string[];
}
interface Pz {
  id: string; code: string; external_id?: string | null; rows: { id: string; reference?: string }[];
  pallets: PlanPallet[]; specs?: { id: string; label: string }[];
}
interface Truck { index: number; container?: { label?: string }; definitions?: { id: string; quantity: number }[] }
interface Plan {
  base?: { placedItems?: { definitionId: string }[] }; manual?: { placed?: { definitionId: string }[] } | null; fleet?: { trucks?: Truck[] };
}
export interface WaybillShipment {
  code: string; external_id?: string | null; departure_at?: string | null; carrier?: string | null;
  input?: { rows?: Row[]; excludedStops?: number[] } | null;
  result?: { summary?: { vehicle?: string; packed?: number; unpacked?: number } | null; plan?: Plan | null } | null;
}

const s = (v: unknown) => (v == null ? '' : String(v).trim());
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;
const uniq = <T,>(v: T[]) => [...new Set(v)];

// ---------------------------------------------------------------- Pays
const COUNTRIES = ['FR', 'BE', 'NL', 'DE', 'IT', 'ES', 'PT', 'LU', 'CH', 'AT', 'PL', 'CZ', 'SK', 'HU', 'RO', 'BG', 'GR', 'DK', 'SE', 'FI', 'NO', 'IE',
  'GB', 'TR', 'MA', 'TN', 'DZ', 'UA', 'BA', 'HR', 'SI', 'RS', 'EE', 'LV', 'LT', 'MD', 'MK', 'AL', 'CY', 'MC', 'AD', 'US', 'CA', 'MX'];
const plain = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/gi, '').toUpperCase();
let names: Map<string, string> | null = null;
function countryNames(): Map<string, string> {
  if (names) return names;
  names = new Map([['UK', 'GB'], ['USA', 'US'], ['GRANDEBRETAGNE', 'GB'], ['HOLLANDE', 'NL']]);
  for (const lang of ['fr', 'en']) {
    const dn = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames([lang], { type: 'region' }) : null;
    for (const c of COUNTRIES) { const label = dn?.of(c); if (label) names.set(plain(label), c); }
  }
  return names;
}
/** Code pays à 2 lettres d'une saisie libre (« France », « fr », « Belgium ») ; vide si inconnu. */
export function countryCode(v: string): string {
  const p = plain(v);
  if (!p) return '';
  return COUNTRIES.includes(p) ? p : countryNames().get(p) ?? (p.length === 2 ? p : '');
}

/** CMR si les pays de départ et de livraison sont connus et différents ; sinon lettre nationale. */
export function kindOf(w: Pick<Waybill, 'sender' | 'receiver'>): WaybillKind {
  const a = countryCode(w.sender.country), b = countryCode(w.receiver.country);
  return a && b && a !== b ? 'cmr' : 'national';
}

// ---------------------------------------------------------------- Paramétrage
export const EMPTY_PARTY: WaybillParty = { name: '', address: '', postalCode: '', city: '', country: '', contact: '', regId: '' };

export function waybillSettings(items: Item[] | null | undefined): WaybillSettings {
  const d = items?.find((i) => i.kind === 'setting' && i.code === 'waybill')?.data ?? {};
  const copies = Math.round(n(d.copies));
  return { nature: s(d.nature), copies: copies >= 1 ? Math.min(6, copies) : null, payment: d.payment === 'receiver' ? 'receiver' : 'sender', instructions: s(d.instructions) };
}
/** Exemplaires : réglage de l'entreprise, sinon 3 (nationale) ou 4 (CMR : expéditeur, destinataire, transporteur, administration). */
export const copiesOf = (kind: WaybillKind, set: WaybillSettings) => set.copies ?? (kind === 'cmr' ? 4 : 3);

const partyOf = (i: Item | null | undefined): WaybillParty => (i ? {
  name: i.label, address: s(i.data?.address), postalCode: s(i.data?.postalCode), city: s(i.data?.city), country: s(i.data?.country),
  contact: s(i.data?.contact), regId: s(i.data?.regId),
} : { ...EMPTY_PARTY });

/** « 75012 Paris » ; pays anglo-saxons : « Newark, NJ 07105 ». */
export const cityLine = (p: WaybillParty) => (['US', 'CA', 'GB', 'IE'].includes(countryCode(p.country))
  ? [p.city, p.postalCode].filter(Boolean).join(', ') : [p.postalCode, p.city].filter(Boolean).join(' '));

// ---------------------------------------------------------------- Construction
interface Loading { planned: boolean; trucks: { index: number | null; label: string; qty: Map<string, number> }[] }
/**
 * Ce qui est chargé, par véhicule : quantité par ligne. `planned` : les quantités viennent d'un calcul.
 *  • Plan calculé : il fait foi, MÊME VIDE (tout retiré à la main, ou rien ne rentre) : aucune lettre.
 *  • Pas de plan (jamais calculé, ou calculé pour d'autres lignes) : toutes les lignes saisies, sauf les arrêts
 *    retirés du camion ; l'écran le signale.
 */
function loadingOf(doc: WaybillShipment, rows: Row[]): Loading {
  const ids = new Set(rows.map((r) => r.id));
  /** Plan de ces lignes-ci : vide, ou dont au moins un colis correspond. */
  const matches = (list: string[]) => !list.length || list.some((id) => ids.has(id));
  const plan = doc.result?.plan, summary = doc.result?.summary;
  const label = s(summary?.vehicle);

  const fleet = plan?.fleet?.trucks;
  if (fleet?.length && matches(fleet.flatMap((t) => (t.definitions ?? []).map((d) => d.id)))) {
    return { planned: true, trucks: fleet.map((t) => {
      const qty = new Map<string, number>();
      for (const d of t.definitions ?? []) qty.set(d.id, (qty.get(d.id) ?? 0) + n(d.quantity));
      return { index: fleet.length > 1 ? t.index : null, label: s(t.container?.label), qty };
    }) };
  }
  const placed = plan?.manual?.placed ?? plan?.base?.placedItems;
  if (placed && matches(placed.map((p) => p.definitionId))) {
    const qty = new Map<string, number>();
    for (const p of placed) qty.set(p.definitionId, (qty.get(p.definitionId) ?? 0) + 1);
    return { planned: true, trucks: [{ index: null, label, qty }] };
  }
  // Résumé enregistré sans le détail du plan : il suffit quand tout est chargé, ou quand rien ne l'est.
  const nothing = !plan && summary?.packed === 0, everything = !plan && summary?.unpacked === 0;
  const out = new Set(doc.input?.excludedStops ?? []);
  const qty = new Map(rows.map((r) => [r.id, nothing || out.has(r.stop ?? 1) ? 0 : Math.max(0, Math.floor(n(r.quantity)))]));
  return { planned: nothing || everything, trucks: [{ index: null, label, qty }] };
}
const rowsOf = (doc: WaybillShipment) => (doc.input?.rows ?? []).filter((r) => r.reference || n(r.length));

const MAX_NATURES = 4;
/** « Pack eau, Carton café, Lessive… » : 4 articles au plus, puis « + 3 ». */
const natureOf = (labels: string[]) => {
  const u = uniq(labels.filter(Boolean));
  return u.length > MAX_NATURES ? `${u.slice(0, MAX_NATURES).join(', ')} + ${u.length - MAX_NATURES}` : u.join(', ');
};

export interface BuildInput {
  shipment: WaybillShipment; items: Item[]; refs: SsccRefs; palletizations: Pz[]; site: Site | null; orgName?: string;
  today: string;             // AAAA-MM-JJ
  palletWord?: string; caseWord?: string;   // « Palette » et « Colis » dans la langue du document
  listDoc?: string;          // document joint proposé quand une palettisation existe (liste de colisage)
}

/** Ligne saisie directement : palette si l'emprise au sol est celle d'une palette (80 × 60 cm et plus), sinon colis. */
const isPallet = (r: Row) => { const a = n(r.length), b = n(r.width); return Math.max(a, b) >= 80 && Math.min(a, b) >= 60; };

const GENERIC = /\b(palettes?|pallets?|colis|cartons?|caisses?|box(es)?|cases?|lots?)\b/gi;
/** Une référence rédigée (« Café moulu ») décrit la marchandise ; un code (« PAL-0012 ») ou « Palette 3 », non. */
export const describes = (ref: string) => /\p{Ll}{3,}/u.test(ref.replace(GENERIC, ''));

export function buildWaybills(o: BuildInput): Waybill[] {
  const rows = rowsOf(o.shipment);
  const set = waybillSettings(o.items);
  const word = o.palletWord ?? 'Palette', caseWord = o.caseWord ?? 'Colis';
  const byCode = (kind: string, code: string) => o.items.find((i) => i.kind === kind && i.code === code) ?? null;
  const site = o.site ? partyOf(byCode('site', o.site.code)) : { ...EMPTY_PARTY, name: s(o.orgName) };
  const carrierItem = o.shipment.carrier ? byCode('carrier', o.shipment.carrier) : null;
  const carrier = carrierItem ? partyOf(carrierItem) : { ...EMPTY_PARTY, name: s(o.shipment.carrier) };
  const pzOf = new Map(o.palletizations.map((p) => [p.code, p]));

  const out: Waybill[] = [];
  for (const truck of loadingOf(o.shipment, rows).trucks) {
    const groups = new Map<string, { dest: Destination | null; raw: string; stop: number; rows: { r: Row; qty: number }[] }>();
    for (const r of rows) {
      const qty = truck.qty.get(r.id) ?? 0;
      if (!qty) continue;
      const raw = s(r.destination);
      const dest = findDestination(o.refs, raw);
      const key = dest ? `ref:${dest.code}` : `txt:${raw.toLowerCase()}`;
      const g = groups.get(key) ?? { dest, raw, stop: r.stop ?? 1, rows: [] };
      g.stop = Math.min(g.stop, r.stop ?? 1);
      g.rows.push({ r, qty });
      groups.set(key, g);
    }
    for (const [key, g] of [...groups.entries()].sort((a, b) => a[1].stop - b[1].stop)) {
      const lines = new Map<string, WaybillLine & { natures: string[]; supports: string[] }>();
      const orders: string[] = [];
      for (const { r, qty } of g.rows) {
        const vol = (n(r.length) * n(r.width) * n(r.height)) / 1e6; // cm³ → m³
        const pz = r.origin ? pzOf.get(r.origin) : undefined;
        const id = pz ? `pz:${pz.code}` : `row:${r.id}`;
        if (!lines.has(id)) lines.set(id, { id, marks: pz ? pz.code : s(r.reference), packages: 0, packaging: pz || isPallet(r) ? word : caseWord, nature: '', weightKg: 0, volumeM3: 0, units: pz ? 0 : null, natures: [], supports: [] });
        const l = lines.get(id)!;
        l.packages += qty; l.weightKg += n(r.weight) * qty; l.volumeM3 += vol * qty;
        if (!pz) { const ref = s(r.reference); l.natures.push(findArticle(o.refs, ref)?.label ?? (describes(ref) ? ref : set.nature)); continue; }
        if (pz.external_id) orders.push(pz.external_id);
        const pallets = pz.pallets.filter((p) => r.unitIds?.includes(p.id));
        for (const p of pallets) {
          l.supports.push(pz.specs?.find((x) => x.id === p.specId)?.label ?? '');
          for (const c of p.contents) {
            const ref = pz.rows.find((x) => x.id === baseRowId(c.definitionId))?.reference ?? c.reference;
            l.natures.push(findArticle(o.refs, ref)?.label ?? ref);
          }
        }
        // Colis sur palettes : seulement si toutes les palettes de la ligne sont dans ce véhicule (sinon on ne sait pas lesquelles).
        const all = pallets.length === qty && qty === Math.floor(n(r.quantity));
        l.units = l.units == null || !all ? null : l.units + pallets.reduce((t, p) => t + p.contents.reduce((u, c) => u + c.quantity, 0), 0);
      }
      const index = out.length + 1;
      out.push({
        key: `${truck.index ?? 0}|${key}`, index, number: '',
        truck: truck.index, truckLabel: truck.label,
        sender: { ...site }, carrier: { ...carrier },
        receiver: g.dest ? partyOf(byCode('agency', g.dest.code)) : { ...EMPTY_PARTY, name: g.raw },
        known: !!g.dest,
        pickupDate: s(o.shipment.departure_at).slice(0, 10), deliveryDate: '',
        issuedPlace: site.city, issuedDate: o.today,
        lines: [...lines.values()].map(({ natures, supports, ...l }) => {
          const sup = uniq(supports.filter(Boolean));
          return { ...l, nature: natureOf(natures) || set.nature, packaging: sup.length === 1 ? `${l.packaging} ${sup[0]}` : l.packaging, weightKg: round(l.weightKg, 1), volumeM3: round(l.volumeM3, 2) };
        }),
        orders: uniq(orders), reference: s(o.shipment.external_id), plate: '', driver: '',
        docs: g.rows.some((x) => x.r.origin && pzOf.has(x.r.origin)) ? s(o.listDoc) : '',
        instructions: set.instructions, cod: '', agreements: '', payment: set.payment,
      });
    }
  }
  return out;
}

/** Numéro : celui saisi, sinon LV-PL-0001-1 (nationale) ou CMR-PL-0001-1. */
export const numberOf = (w: Waybill, kind: WaybillKind, code: string) => w.number || `${kind === 'cmr' ? 'CMR' : 'LV'}-${code}-${w.index}`;

/** Lignes qui tiennent sur une page : la CMR a plus de cases, le format Letter est plus court que l'A4. */
export const maxLines = (kind: WaybillKind, letter = false) => (kind === 'cmr' ? 7 : 12) - (letter ? 3 : 0);

/** Lignes imprimées : au-delà de `max`, les dernières sont réunies en une (détail dans la liste de colisage). */
export function printedLines(w: Waybill, max: number, otherLabel: (count: number) => string): WaybillLine[] {
  if (w.lines.length <= max) return w.lines;
  const rest = w.lines.slice(max - 1);
  const t = totalsOf({ ...w, lines: rest });
  const pack = uniq(rest.map((l) => l.packaging));
  return [...w.lines.slice(0, max - 1), {
    id: 'rest', marks: otherLabel(rest.length), packages: t.packages, packaging: pack.length === 1 ? pack[0] : '', units: t.units,
    nature: natureOf(rest.flatMap((l) => s(l.nature).split(', '))), weightKg: t.weightKg, volumeM3: t.volumeM3,
  }];
}

export const totalsOf = (w: Waybill) => ({
  packages: w.lines.reduce((t, l) => t + n(l.packages), 0),
  units: w.lines.every((l) => l.units != null) ? w.lines.reduce((t, l) => t + n(l.units), 0) : null,
  weightKg: round(w.lines.reduce((t, l) => t + n(l.weightKg), 0), 1),
  volumeM3: round(w.lines.reduce((t, l) => t + n(l.volumeM3), 0), 2),
});

// ---------------------------------------------------------------- Corrections saisies sur la lettre
export interface WaybillEdits {
  common?: Partial<Pick<Waybill, 'pickupDate' | 'issuedPlace' | 'issuedDate' | 'payment'>> & { nature?: string };   // nature : lignes qui n'en ont pas
  sender?: Partial<WaybillParty>; carrier?: Partial<WaybillParty>;
  trucks?: Record<string, Partial<Pick<Waybill, 'plate' | 'driver'>>>;
  letters?: Record<string, Partial<Pick<Waybill, 'number' | 'deliveryDate' | 'docs' | 'instructions' | 'cod' | 'agreements'>> & {
    receiver?: Partial<WaybillParty>; lines?: Record<string, Partial<WaybillLine>>;
  }>;
}
/** Lettre prête à imprimer : données du chargement + corrections (communes, par véhicule, par lettre). */
export function applyEdits(w: Waybill, e: WaybillEdits): Waybill {
  const { receiver, lines, ...own } = e.letters?.[w.key] ?? {};
  const { nature = '', ...common } = e.common ?? {};
  return {
    ...w, ...common, ...e.trucks?.[String(w.truck ?? 0)], ...own,
    sender: { ...w.sender, ...e.sender }, carrier: { ...w.carrier, ...e.carrier }, receiver: { ...w.receiver, ...receiver },
    lines: w.lines.map((l) => { const x = { ...l, ...lines?.[l.id] }; return s(x.nature) ? x : { ...x, nature }; }),
  };
}

// ---------------------------------------------------------------- Contrôles (signalés, jamais bloquants)
export type WaybillIssue = 'sender' | 'senderAddress' | 'carrier' | 'carrierAddress' | 'carrierId' | 'receiver' | 'receiverUnknown' | 'receiverAddress'
  | 'pickupDate' | 'nature' | 'quantity' | 'countries' | 'cabotage';

const located = (p: WaybillParty) => !!p.address && !!p.city;
export function issuesOf(w: Waybill, kind: WaybillKind): WaybillIssue[] {
  const out: WaybillIssue[] = [];
  const from = countryCode(w.sender.country), to = countryCode(w.receiver.country), by = countryCode(w.carrier.country);
  if (!w.sender.name) out.push('sender'); else if (!located(w.sender)) out.push('senderAddress');
  if (!w.carrier.name) out.push('carrier');
  else { if (!located(w.carrier)) out.push('carrierAddress'); if (!w.carrier.regId && kind === 'national') out.push('carrierId'); }
  if (!w.receiver.name) out.push('receiver');
  else if (!located(w.receiver)) out.push(w.known ? 'receiverAddress' : 'receiverUnknown');
  if (!w.pickupDate) out.push('pickupDate');
  if (!w.lines.length || w.lines.some((l) => !s(l.nature))) out.push('nature');
  if (w.lines.some((l) => !n(l.packages) || !(n(l.weightKg) || n(l.volumeM3)))) out.push('quantity');
  if (kind === 'cmr' && (!from || !to)) out.push('countries');
  // Transporteur étranger sur un trajet national : immatriculation et date de déchargement obligatoires.
  if (kind === 'national' && by && from && by !== from && (!w.plate || !w.deliveryDate)) out.push('cabotage');
  return out;
}

/** Colis saisis mais absents du plan (non chargés) : ils ne figurent pas sur les lettres. */
export function notLoaded(doc: WaybillShipment): number {
  const rows = rowsOf(doc);
  const { trucks } = loadingOf(doc, rows);
  return rows.reduce((t, r) => t + Math.max(0, Math.floor(n(r.quantity)) - trucks.reduce((q, x) => q + (x.qty.get(r.id) ?? 0), 0)), 0);
}

/** Les quantités viennent-elles d'un plan calculé ? Sinon les lettres reprennent toutes les lignes saisies. */
export const isPlanned = (doc: WaybillShipment) => loadingOf(doc, rowsOf(doc)).planned;
