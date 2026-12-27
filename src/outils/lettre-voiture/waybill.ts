// Lettres de voiture d'un chargement. Pur (sans React ni Supabase), testé seul.
//
//  • Une lettre par lieu de livraison, et par véhicule quand une flotte est proposée.
//  • Type : nationale (même pays au départ et à l'arrivée) ou CMR (transport international), déduit des adresses.
//      nationale : mentions de l'article 4 de l'arrêté français du 9 novembre 1999 ;
//      CMR       : mentions de l'article 6 de la convention de Genève du 19 mai 1956.
//  • Marchandise : ce qui est réellement placé dans le plan ; les lignes saisies seulement si aucun plan n'est
//    calculé (isPlanned). Palettes issues d'une palettisation : une ligne par article, et une par composition de
//    palettes mixtes ; tous les articles sont nommés, avec leur nombre de colis. Palettes saisies directement :
//    une ligne chacune, nature = article reconnu, sinon la référence si elle décrit la marchandise, sinon la nature
//    par défaut de l'entreprise.
//  • Rien n'est bloquant : ce qui manque est signalé (issues) et peut être complété sur la lettre (applyEdits).

import type { SsccRefs, Site, Destination } from '../etiquette-sscc/workspace';
import { findArticle, findDestination, type PlanPallet } from '../etiquette-sscc/pallets';
import { baseRowId } from '../palettisation/lots';
import { loadingOf, quantityOf, rowsOf, type LoadDoc, type LoadRow } from '../optimiseur-chargement/loaded';

export { isPlanned, notLoaded } from '../optimiseur-chargement/loaded';

export type WaybillKind = 'national' | 'cmr';

export interface WaybillParty {
  name: string; address: string; postalCode: string; city: string; country: string; contact: string;
  regId: string;   // transporteur : SIREN, n° de TVA intracommunautaire, USDOT…
}
export interface WaybillLine {
  id: string; marks: string; packages: number; packaging: string; nature: string;
  weightKg: number; volumeM3: number; units: number | null;   // units : colis sur les palettes, si connu
  articles: LineArticle[];                                    // ce que contient la ligne (contrôle, récapitulatif)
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
interface Row extends LoadRow { width?: number | string; height?: number | string; weight?: number | string; destination?: string }
interface Pz {
  id: string; code: string; external_id?: string | null; rows: { id: string; reference?: string; quantity?: number | string }[];
  pallets: PlanPallet[]; specs?: { id: string; label: string }[];
}
export interface WaybillShipment extends LoadDoc<Row> {
  code: string; external_id?: string | null; departure_at?: string | null; carrier?: string | null;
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
/** Article d'une ligne, avec son nombre de colis ; qty null : pas connu dans ce véhicule. */
export interface LineArticle { label: string; qty: number | null }
/** « Pack eau » seul, ou « Pack eau (22), Lessive (1) » sur palette mixte. Tous les articles sont nommés. */
const natureOf = (list: LineArticle[]) => (list.length === 1 ? list[0].label : list.map((a) => (a.qty ? `${a.label} (${a.qty})` : a.label)).join(', '));
const addArticle = (list: LineArticle[], label: string, qty: number | null) => {
  const a = list.find((x) => x.label === label);
  if (!a) list.push({ label, qty }); else a.qty = a.qty == null || qty == null ? null : a.qty + qty;
};

/** « PAL-001 → 004, 007 » : numéros de palettes, suites réunies. */
export function palletRange(ids: string[]): string {
  const parsed = ids.map((id) => /^(.*?)(\d+)$/.exec(id));
  if (parsed.some((m) => !m)) return ids.join(', ');
  const list = (parsed as RegExpExecArray[]).map((m) => ({ pre: m[1], num: m[2] })).sort((a, b) => a.pre.localeCompare(b.pre) || Number(a.num) - Number(b.num));
  const out: string[] = [];
  let pre = '';
  for (let i = 0; i < list.length; i += 1) {
    let k = i;
    while (k + 1 < list.length && list[k + 1].pre === list[i].pre && Number(list[k + 1].num) === Number(list[k].num) + 1) k += 1;
    const head = `${list[i].pre === pre ? '' : list[i].pre}${list[i].num}`;
    pre = list[i].pre;
    if (k > i + 1) { out.push(`${head} → ${list[k].num}`); i = k; } else out.push(head);
  }
  return out.join(', ');
}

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
  const rows = rowsOf<Row>(o.shipment);
  const set = waybillSettings(o.items);
  const word = o.palletWord ?? 'Palette', caseWord = o.caseWord ?? 'Colis';
  const byCode = (kind: string, code: string) => o.items.find((i) => i.kind === kind && i.code === code) ?? null;
  const site = o.site ? partyOf(byCode('site', o.site.code)) : { ...EMPTY_PARTY, name: s(o.orgName) };
  const carrierItem = o.shipment.carrier ? byCode('carrier', o.shipment.carrier) : null;
  const carrier = carrierItem ? partyOf(carrierItem) : { ...EMPTY_PARTY, name: s(o.shipment.carrier) };
  const pzOf = new Map(o.palletizations.map((p) => [p.code, p]));

  const out: Waybill[] = [];
  for (const truck of loadingOf(o.shipment).trucks) {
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
      const lines = new Map<string, WaybillLine & { supports: string[]; ids: string[] | null }>();
      const orders: string[] = [];
      for (const { r, qty } of g.rows) {
        const vol = (n(r.length) * n(r.width) * n(r.height)) / 1e6; // cm³ → m³
        const pz = r.origin ? pzOf.get(r.origin) : undefined;
        const ref = s(r.reference);
        const articles: LineArticle[] = [];
        let pallets: PlanPallet[] = [], ids: string[] | null = null;
        if (pz) {
          if (pz.external_id) orders.push(pz.external_id);
          // Quelles palettes sont dans ce véhicule ? Sinon, les palettes d'une ligne étant identiques, les premières
          // disent aussi bien ce qui est chargé ; si elles ne le sont pas, on nomme tous les articles sans compter.
          const mine = pz.pallets.filter((p) => r.unitIds?.includes(p.id));
          const known = truck.units.get(r.id)?.map((k) => r.unitIds?.[k]);
          const alike = new Set(mine.map((p) => p.contents.map((c) => `${c.definitionId}:${c.quantity}`).sort().join('|'))).size <= 1;
          pallets = known ? mine.filter((p) => known.includes(p.id)) : alike ? mine.slice(0, qty) : mine;
          const sure = pallets.length === qty;
          if (known && sure) ids = pallets.map((p) => p.id);
          for (const c of pallets.flatMap((p) => p.contents)) {
            const name = pz.rows.find((x) => x.id === baseRowId(c.definitionId))?.reference ?? c.reference;
            addArticle(articles, findArticle(o.refs, name)?.label ?? name, sure ? c.quantity : null);
          }
        } else {
          const label = findArticle(o.refs, ref)?.label ?? (describes(ref) ? ref : '');
          if (label) addArticle(articles, label, qty);
        }
        const id = pz ? `pz:${pz.code}|${articles.map((x) => x.label).sort().join('|')}` : `row:${r.id}`;
        if (!lines.has(id)) lines.set(id, { id, marks: pz ? pz.code : ref, packages: 0, packaging: pz || isPallet(r) ? word : caseWord, nature: '', weightKg: 0, volumeM3: 0, units: pz ? 0 : null, articles: [], supports: [], ids: [] });
        const l = lines.get(id)!;
        l.packages += qty; l.weightKg += n(r.weight) * qty; l.volumeM3 += vol * qty;
        for (const x of articles) addArticle(l.articles, x.label, x.qty);
        for (const p of pallets) l.supports.push(pz?.specs?.find((x) => x.id === p.specId)?.label ?? '');
        l.ids = l.ids && ids ? [...l.ids, ...ids] : null;
        if (pz) l.units = l.units == null || !articles.length || articles.some((x) => x.qty == null) ? null : l.units + articles.reduce((t, x) => t + x.qty!, 0);
        // Palettes introuvables dans la palettisation (recalculée depuis l'envoi) : la ligne du chargement dit au moins quoi.
        if (pz && !articles.length && describes(ref)) addArticle(l.articles, ref, null);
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
        lines: [...lines.values()].map(({ supports, ids, ...l }) => {
          const sup = uniq(supports.filter(Boolean));
          return { ...l, marks: ids?.length ? `${l.marks} · ${palletRange(ids)}` : l.marks, nature: natureOf(l.articles) || set.nature, packaging: sup.length === 1 ? `${l.packaging} ${sup[0]}` : l.packaging, weightKg: round(l.weightKg, 1), volumeM3: round(l.volumeM3, 2) };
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

// ---------------------------------------------------------------- Contrôle : tout est-il sur les lettres ?
export interface LettersCheck {
  packages: { onLetters: number; entered: number };                 // palettes et colis du chargement
  articles: { label: string; onLetters: number; entered: number }[]; // colis saisis (palettisations et lignes directes)
  gaps: { label: string; onLetters: number; entered: number }[];     // écarts
  complete: boolean;
}
/** Compare ce qui a été saisi au départ (articles des palettisations, lignes directes) à ce que portent les lettres. */
export function checkLetters(o: Pick<BuildInput, 'shipment' | 'palletizations' | 'refs'>, letters: Waybill[]): LettersCheck {
  const rows = rowsOf<Row>(o.shipment);
  const name = (ref: string) => findArticle(o.refs, ref)?.label ?? ref;
  const entered = new Map<string, number>(), found = new Map<string, number | null>();
  const add = (m: Map<string, number>, k: string, q: number) => { if (k && q > 0) m.set(k, (m.get(k) ?? 0) + q); };
  for (const p of o.palletizations) for (const r of p.rows) add(entered, name(s(r.reference)), Math.floor(n(r.quantity)));
  const direct = rows.filter((r) => !r.origin || !o.palletizations.some((p) => p.code === r.origin));
  for (const r of direct) add(entered, name(s(r.reference)), quantityOf(r));
  for (const w of letters) for (const l of w.lines) {
    if (l.id.startsWith('row:')) { const r = rows.find((x) => `row:${x.id}` === l.id); const k = name(s(r?.reference)); found.set(k, (found.get(k) ?? 0) + l.packages); continue; }
    for (const a of l.articles) { const q = found.has(a.label) ? found.get(a.label)! : 0; found.set(a.label, a.qty == null || q == null ? null : q + a.qty); }
  }
  // Quantité inconnue (palettes différentes d'une même ligne, réparties entre camions) : l'article est là, sans écart annoncé.
  const articles = [...entered].map(([label, e]) => ({ label, entered: e, onLetters: found.has(label) ? found.get(label) ?? e : 0 }));
  const packages = { onLetters: letters.reduce((t, w) => t + totalsOf(w).packages, 0), entered: rows.reduce((t, r) => t + quantityOf(r), 0) };
  const gaps = articles.filter((a) => a.onLetters !== a.entered);
  return { packages, articles, gaps, complete: !gaps.length && packages.onLetters === packages.entered };
}
