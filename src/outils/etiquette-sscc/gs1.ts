// Étiquette logistique GS1 : SSCC, éléments GS1 (AI) et découpage en codes-barres GS1-128.
// Règles : GS1 General Specifications et GS1 Logistic Label Guideline
// (SSCC obligatoire et dans le code-barres du bas, GS1-128, ≤ 48 caractères par symbole).

/** Clé de contrôle GS1 (modulo 10, poids 3 et 1 en partant de la droite). */
export function gs1CheckDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const d = body.charCodeAt(body.length - 1 - i) - 48;
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

export const isDigits = (s: string) => /^\d+$/.test(s);
export const validKey = (s: string, len: number) => s.length === len && isDigits(s) && gs1CheckDigit(s.slice(0, -1)) === Number(s[len - 1]);

/** Préfixe entreprise GS1 : 6 à 12 chiffres selon les pays (souvent 7 à 10). */
export const validPrefix = (p: string) => isDigits(p) && p.length >= 6 && p.length <= 12;

/** Plus grand numéro de série possible pour un préfixe donné (chiffre d'extension + préfixe + série = 17). */
export const maxSerial = (prefix: string) => 10 ** (16 - prefix.length) - 1;

/** SSCC 18 chiffres : extension (0-9) + préfixe + série (complétée à gauche) + clé. */
export function makeSscc(extension: number, prefix: string, serial: number): string {
  if (!validPrefix(prefix)) throw new Error('prefix');
  if (!Number.isInteger(extension) || extension < 0 || extension > 9) throw new Error('extension');
  if (!Number.isInteger(serial) || serial < 0 || serial > maxSerial(prefix)) throw new Error('serial');
  const body = `${extension}${prefix}${String(serial).padStart(16 - prefix.length, '0')}`;
  return body + gs1CheckDigit(body);
}

/** SSCC lisible : (00) 3 7612345 000000012 4 (extension, préfixe, série, clé). */
export function formatSscc(sscc: string, prefixLen = 7): string {
  return `${sscc[0]} ${sscc.slice(1, 1 + prefixLen)} ${sscc.slice(1 + prefixLen, 17)} ${sscc[17]}`;
}

/** GTIN-8/12/13/14 → GTIN-14 (zéros à gauche), ou null si la clé est fausse. */
export function toGtin14(g: string): string | null {
  const s = g.replace(/\s/g, '');
  if (!isDigits(s) || ![8, 12, 13, 14].includes(s.length)) return null;
  const p = s.padStart(14, '0');
  return validKey(p, 14) ? p : null;
}

/** Date AAAA-MM-JJ → AAMMJJ. */
export const yymmdd = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10) : null);

// Caractères autorisés dans les AI alphanumériques (jeu GS1 « 82 caractères », sans espace).
const CSET82 = /^[!"%&'()*+,\-./0-9:;<=>?A-Z_a-z]+$/;

interface AiSpec { fixed?: number; max?: number; numeric: boolean; title: string }
/** AI utilisés sur l'étiquette (titres de données GS1 officiels, en anglais sur l'étiquette). */
export const AI: Record<string, AiSpec> = {
  '00': { fixed: 18, numeric: true, title: 'SSCC' },
  '02': { fixed: 14, numeric: true, title: 'CONTENT' },
  '10': { max: 20, numeric: false, title: 'BATCH/LOT' },
  '15': { fixed: 6, numeric: true, title: 'BEST BEFORE' },
  '17': { fixed: 6, numeric: true, title: 'USE BY' },
  '37': { max: 8, numeric: true, title: 'COUNT' },
  '3301': { fixed: 6, numeric: true, title: 'GROSS WEIGHT (kg)' },
  '3401': { fixed: 6, numeric: true, title: 'GROSS WEIGHT (lb)' },
  '400': { max: 30, numeric: false, title: 'ORDER NUMBER' },
  '410': { fixed: 13, numeric: true, title: 'SHIP TO LOC' },
  '420': { max: 20, numeric: false, title: 'SHIP TO POST' },
};

export interface Element { ai: string; value: string }

/** Contrôle d'un élément : null si valide, sinon un code d'erreur. */
export function checkElement({ ai, value }: Element): string | null {
  const s = AI[ai];
  if (!s) return 'unknown';
  if (s.fixed ? value.length !== s.fixed : value.length < 1 || value.length > (s.max ?? 0)) return 'length';
  if (s.numeric ? !isDigits(value) : !CSET82.test(value)) return 'chars';
  if ((ai === '00' && !validKey(value, 18)) || (ai === '02' && !validKey(value, 14)) || (ai === '410' && !validKey(value, 13))) return 'check';
  if ((ai === '15' || ai === '17') && !/^\d{2}(0[1-9]|1[0-2])(0\d|[12]\d|3[01])$/.test(value)) return 'date';
  return null;
}

/** Poids en kg (ou lb) → valeur à 1 décimale sur 6 chiffres (AI 3301 / 3401). */
export const weightValue = (w: number) => (w > 0 && w < 100000 ? String(Math.round(w * 10)).padStart(6, '0') : null);

/** Ordre dans un symbole : longueur fixe d'abord (pas de séparateur FNC1), puis longueur variable. */
const ORDER = ['02', '15', '17', '3301', '3401', '410', '37', '10', '400', '420'];
export const sortElements = (els: Element[]) => [...els].sort((a, b) => ORDER.indexOf(a.ai) - ORDER.indexOf(b.ai));

/** Largeur estimée d'un symbole en « caractères de symbole » Code 128 (2 chiffres = 1 en jeu C). */
export function symbolChars(els: Element[]): number {
  let n = 1; // FNC1 de tête
  els.forEach((e, i) => {
    const s = e.ai + e.value;
    const digits = AI[e.ai]?.numeric || (isDigits(e.value) && s.length % 2 === 0); // chiffres pairs : jeu C
    n += digits ? Math.ceil(s.length / 2) : Math.ceil(e.ai.length / 2) + e.value.length + 1; // +1 : changement de jeu
    if (!AI[e.ai]?.fixed && i < els.length - 1) n += 1; // séparateur FNC1
  });
  return n;
}

/** Longueur en caractères de données (limite GS1 : 48, FNC1 compris). */
export function dataLength(els: Element[]): number {
  return els.reduce((n, e, i) => n + e.ai.length + e.value.length + (!AI[e.ai]?.fixed && i < els.length - 1 ? 1 : 0), 1);
}

/**
 * Répartit les éléments en codes-barres : chaque symbole tient en largeur (maxChars caractères de symbole)
 * et sous 48 caractères de données ; le SSCC (00) seul dans le dernier code-barres, en bas de l'étiquette.
 * Rangement « premier qui tient » des plus longs aux plus courts : le moins de codes-barres possible.
 */
export function splitBarcodes(els: Element[], maxChars: number): Element[][] {
  const sscc = els.filter((e) => e.ai === '00');
  const rest = els.filter((e) => e.ai !== '00');
  const size = (e: Element) => symbolChars([e]);
  const bins: Element[][] = [];
  for (const e of [...rest].sort((a, b) => size(b) - size(a) || ORDER.indexOf(a.ai) - ORDER.indexOf(b.ai))) {
    const fit = bins.find((b) => { const n = sortElements([...b, e]); return symbolChars(n) <= maxChars && dataLength(n) <= 48; });
    if (fit) fit.push(e); else bins.push([e]);
  }
  const out = bins.map(sortElements).sort((a, b) => ORDER.indexOf(a[0].ai) - ORDER.indexOf(b[0].ai));
  if (sscc.length) out.push(sscc);
  return out;
}

/** Texte « (AI)valeur(AI)valeur » pour l'encodeur (parenthèses = AI, FNC1 ajoutés par l'encodeur). */
export const encodeText = (els: Element[]) => els.map((e) => `(${e.ai})${e.value}`).join('');
/** Texte lisible sous le code-barres : « (02) 03012345678908 (37) 24 ». */
export const hriText = (els: Element[]) => els.map((e) => `(${e.ai}) ${e.value}`).join(' ');

/**
 * Largeur disponible entre les marges de l'étiquette → nombre max de caractères de symbole (dimension X en mm).
 * Les marges (5 mm = 10 X de chaque côté) servent de zones de silence : le symbole peut occuper toute la largeur utile.
 */
export function maxSymbolChars(usableWidthMm: number, xMm: number): number {
  const modules = Math.floor(usableWidthMm / xMm) - 35; // départ + clé + arrêt (FNC1 compté dans symbolChars)
  return Math.max(4, Math.floor(modules / 11));
}
