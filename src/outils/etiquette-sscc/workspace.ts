// Étiquettes SSCC dans l'espace connecté : lecture des paramètres de l'entreprise (tables de référence)
// et remplissage automatique du formulaire. Pur (sans React ni Supabase) : testé seul.
//   setting « sscc » : préfixe GS1, extension, format, exemplaires, type de date, préfixe interne
//   site     : expéditeur (adresse, GLN)       ·  agency : destination (adresse, code postal, GLN, préférences)
//   article  : GTIN du colis, colis par palette, poids d'un colis, type de date, support
//   pallet   : tare du support (poids brut = colis + palette)

import type { LabelInput, Format } from './label';
import { DEFAULT_INPUT } from './label';

interface Item { kind: string; code: string; label: string; data: Record<string, unknown>; active: boolean; sort: number }

export interface SsccSettings {
  prefix: string; extension: string; internalPrefix: string;
  format: Format; copies: number; dateKind: '15' | '17'; shipBarcodes: boolean;
}
export interface Party { code: string; label: string; address: string; postalCode: string; city: string; country: string; gln: string }
export interface Destination extends Party {
  format: Format | ''; copies: number | null; dateKind: '15' | '17' | ''; orderRequired: boolean; shipBarcodes: boolean;
  buyerGln?: string;  // DESADV : commandeur (NAD+BY) ; vide = GLN du lieu de livraison
  ediGln?: string;    // DESADV : destinataire du message EDI (UNB) ; vide = commandeur
}
/** Fiche article : ce qui ne change pas d'une palette à l'autre. Lot et date sont saisis par ligne de colis. */
export interface Article { code: string; label: string; gtin: string; unitWeight: number | null; dateKind: '15' | '17' | ''; batch: boolean }
export interface Site extends Party { isDefault: boolean }

export interface SsccRefs {
  settings: SsccSettings; sites: Site[]; destinations: Destination[]; articles: Article[];
  palletTare: Record<string, number>;
}

const s = (v: unknown) => (v == null ? '' : String(v).trim());
const num = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const fmt = (v: unknown): Format | '' => (v === 'A5' || v === 'A6' ? v : '');
const dk = (v: unknown): '15' | '17' | '' => (v === '15' || v === '17' ? v : '');

export const DEFAULT_SETTINGS: SsccSettings = { prefix: '', extension: '0', internalPrefix: 'PAL-', format: 'A5', copies: 2, dateKind: '15', shipBarcodes: false };

function party(i: Item): Party {
  const d = i.data ?? {};
  return { code: i.code, label: i.label, address: s(d.address), postalCode: s(d.postalCode), city: s(d.city), country: s(d.country), gln: s(d.gln) };
}

export function ssccRefs(items: Item[] | null | undefined): SsccRefs {
  const list = items ?? [];
  const by = (k: string) => list.filter((i) => i.kind === k && i.active).sort((a, b) => a.sort - b.sort || a.label.localeCompare(b.label));
  const st = (list.find((i) => i.kind === 'setting' && i.code === 'sscc')?.data ?? {}) as Record<string, unknown>;
  const settings: SsccSettings = {
    prefix: s(st.prefix).replace(/\D/g, ''),
    extension: /^\d$/.test(s(st.extension)) ? s(st.extension) : DEFAULT_SETTINGS.extension,
    internalPrefix: st.internalPrefix == null ? DEFAULT_SETTINGS.internalPrefix : s(st.internalPrefix),
    format: fmt(st.format) || DEFAULT_SETTINGS.format,
    copies: Math.max(1, Math.min(4, num(st.copies) ?? DEFAULT_SETTINGS.copies)),
    dateKind: dk(st.dateKind) || DEFAULT_SETTINGS.dateKind,
    shipBarcodes: !!st.shipBarcodes,
  };
  const sites = by('site').map((i) => ({ ...party(i), isDefault: !!i.data?.isDefault }));
  const destinations = by('agency').map((i) => ({
    ...party(i), format: fmt(i.data?.format), copies: num(i.data?.copies), dateKind: dk(i.data?.dateKind), orderRequired: !!i.data?.orderRequired, shipBarcodes: !!i.data?.shipBarcodes,
    buyerGln: s(i.data?.buyerGln), ediGln: s(i.data?.ediGln),
  }));
  const articles = by('article').map((i) => ({
    code: i.code, label: i.label, gtin: s(i.data?.gtin).replace(/\s/g, ''),
    unitWeight: num(i.data?.unitWeight), dateKind: dk(i.data?.dateKind), batch: !!i.data?.batch,
  }));
  const palletTare = Object.fromEntries(list.filter((i) => i.kind === 'pallet').map((i) => [i.code, num(i.data?.tare) ?? 0]));
  return { settings, sites, destinations, articles, palletTare };
}

/** Bloc d'adresse imprimé : nom, adresse, code postal + ville, pays (hors pays de l'expéditeur). */
export function addressBlock(p: Party | null | undefined, homeCountry = ''): string {
  if (!p) return '';
  const cityLine = [p.postalCode, p.city].filter(Boolean).join(' ');
  const country = p.country && p.country.toUpperCase() !== homeCountry.toUpperCase() ? p.country : '';
  return [p.label, p.address, cityLine, country].filter(Boolean).join('\n');
}

/** Formulaire de départ de l'espace : réglages de l'entreprise + site par défaut. */
export function workspaceInput(r: SsccRefs, weightUnit: 'kg' | 'lb'): LabelInput {
  const site = r.sites.find((x) => x.isDefault) ?? r.sites[0];
  return {
    ...DEFAULT_INPUT,
    mode: r.settings.prefix ? 'gs1' : 'internal',
    prefix: r.settings.prefix, extension: r.settings.extension, internalPrefix: r.settings.internalPrefix,
    format: r.settings.format, copies: r.settings.copies, dateKind: r.settings.dateKind, shipBarcodes: r.settings.shipBarcodes,
    from: addressBlock(site, site?.country), weightUnit,
  };
}

/** Destination choisie : adresse, code postal (AI 420), GLN (AI 410) et préférences du client. */
export function applyDestination(input: LabelInput, d: Destination | null, r: SsccRefs, siteCountry = ''): LabelInput {
  if (!d) return { ...input, to: '', shipToPost: '', shipToGln: '', shipBarcodes: r.settings.shipBarcodes };
  return {
    ...input,
    to: addressBlock(d, siteCountry), shipToPost: d.postalCode.replace(/\s/g, ''), shipToGln: d.gln,
    format: d.format || r.settings.format, copies: d.copies ?? r.settings.copies,
    dateKind: d.dateKind || input.dateKind,
    shipBarcodes: d.shipBarcodes || r.settings.shipBarcodes,
  };
}

const LB = 0.45359237;

/** Poids brut d'une palette : colis × poids d'un colis + tare du support (kg), arrondi à 0,1. */
export function grossWeightKg(a: Article, units: number, tare: number): number | null {
  if (a.unitWeight == null || !(units > 0)) return null;
  return Math.round((a.unitWeight * units + (tare || 0)) * 10) / 10;
}

/** Article choisi : GTIN (AI 02), type de date ; poids des colis si le nombre de colis (AI 37) est saisi. */
export function applyArticle(input: LabelInput, a: Article | null, r: SsccRefs, dest?: Destination | null): LabelInput {
  if (!a) return { ...input, gtin: '', description: '', weight: '' };
  const units = Number(input.units) || 0;
  const kg = grossWeightKg(a, units, 0);
  const w = kg == null ? '' : input.weightUnit === 'lb' ? String(Math.round((kg / LB) * 10) / 10) : String(kg);
  return {
    ...input, homogeneous: true, gtin: a.gtin, description: a.label,
    weight: w.replace('.', input.weightUnit === 'lb' ? '.' : ','),
    dateKind: dest?.dateKind || a.dateKind || r.settings.dateKind,
  };
}

/** Champs encore à remplir pour cette destination (ex. n° de commande obligatoire). */
export function missingForDestination(input: LabelInput, d: Destination | null): string[] {
  const out: string[] = [];
  if (d?.orderRequired && !input.order.trim()) out.push('order');
  return out;
}
