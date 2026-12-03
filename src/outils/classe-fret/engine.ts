// Classe de fret NMFC (échelle de densité à 13 tranches, en vigueur depuis le 19 juillet 2025 — Docket 2025-1)
// et pieds linéaires de remorque d'un envoi LTL (groupage US). Calcul en pouces et en livres.

/** Échelle de densité NMFC à 13 tranches : densité < max (lb/ft³) → classe. */
export const DENSITY_SCALE: ReadonlyArray<{ sub: number; min: number; max: number; cls: number }> = [
  { sub: 1, min: 0, max: 1, cls: 400 },
  { sub: 2, min: 1, max: 2, cls: 300 },
  { sub: 3, min: 2, max: 4, cls: 250 },
  { sub: 4, min: 4, max: 6, cls: 175 },
  { sub: 5, min: 6, max: 8, cls: 125 },
  { sub: 6, min: 8, max: 10, cls: 100 },
  { sub: 7, min: 10, max: 12, cls: 92.5 },
  { sub: 8, min: 12, max: 15, cls: 85 },
  { sub: 9, min: 15, max: 22.5, cls: 70 },
  { sub: 10, min: 22.5, max: 30, cls: 65 },
  { sub: 11, min: 30, max: 35, cls: 60 },
  { sub: 12, min: 35, max: 50, cls: 55 },
  { sub: 13, min: 50, max: Infinity, cls: 50 },
];

export const classForDensity = (pcf: number) => DENSITY_SCALE.find((s) => pcf < s.max) ?? DENSITY_SCALE[DENSITY_SCALE.length - 1];

/** Unité de manutention (palette, caisse) : dimensions hors tout en pouces, poids unitaire en livres. */
export interface HandlingUnit { qty: number; length: number; width: number; height: number; weight: number; stackable: boolean }

export interface TrailerOptions {
  /** Largeur intérieure utile (in) : 98 pour une remorque de 102 in. */
  width?: number;
  /** Hauteur intérieure (in) : sert au gerbage et, si demandé, au cube des unités non gerbables. */
  height?: number;
  /** Longueur de plancher (in) : 630 = 52 ft 6 in (semi 53 ft). */
  length?: number;
  /** Cube des unités non gerbables compté sur toute la hauteur de la remorque (règle de certains transporteurs). */
  nonStackFullHeight?: boolean;
  /** Unités tournées (côté long en travers) quand ça réduit la longueur : les transporteurs ne s'y engagent pas. */
  allowTurn?: boolean;
}

export const TRAILER_53 = { width: 98, height: 108, length: 630 };
/** Règle de capacité cubique la plus courante : 750 ft³ et plus, densité inférieure à 6 lb/ft³. */
export const CUBIC_RULE = { cube: 750, density: 6 };
/** Seuils indicatifs : règle du pied linéaire (10 à 20 ft selon les transporteurs), cotation « volume LTL ». */
export const LINEAR_FOOT_RULE_FT = 10;
export const VOLUME_QUOTE = { units: 6, weight: 5000, linearFeet: 12 };

export interface LineResult { cube: number; weight: number; density: number; cls: number; floorPositions: number; tiers: number; linearIn: number; overWidth: boolean }

/** Places au sol et longueur de remorque d'une ligne (même type d'unité, rangées côte à côte). */
function floorOf(u: HandlingUnit, t: { width: number; height: number; length: number }, allowTurn: boolean) {
  const tiers = u.stackable && u.height > 0 ? Math.max(1, Math.min(3, Math.floor(t.height / u.height))) : 1;
  const positions = Math.ceil(u.qty / tiers);
  // Par défaut, chargement « droit » : longueur de l'unité dans le sens de la remorque (base des transporteurs).
  const opts = [
    { across: Math.floor(t.width / u.width), along: u.length },
    ...(allowTurn || Math.floor(t.width / u.width) < 1 ? [{ across: Math.floor(t.width / u.length), along: u.width }] : []),
  ].filter((o) => o.across >= 1);
  if (!opts.length) return { tiers, positions, linearIn: positions * u.length, overWidth: true };
  const linearIn = Math.min(...opts.map((o) => Math.ceil(positions / o.across) * o.along));
  return { tiers, positions, linearIn, overWidth: false };
}

export interface ShipmentResult {
  lines: LineResult[];
  units: number;
  weight: number;
  cube: number;
  density: number;
  cls: number;
  sub: number;
  linearFeet: number;
  trailerShare: number;
  trailers: number;
  cubicCapacity: boolean;
  linearFootRule: boolean;
  volumeQuote: boolean;
  overWidth: boolean;
}

export function analyzeShipment(units: HandlingUnit[], opts: TrailerOptions = {}): ShipmentResult {
  const t = { width: opts.width ?? TRAILER_53.width, height: opts.height ?? TRAILER_53.height, length: opts.length ?? TRAILER_53.length };
  const valid = units.filter((u) => u.qty > 0 && u.length > 0 && u.width > 0 && u.height > 0 && u.weight >= 0);
  const lines: LineResult[] = valid.map((u) => {
    const h = opts.nonStackFullHeight && !u.stackable ? Math.max(u.height, t.height) : u.height;
    const cube = (u.length * u.width * h * u.qty) / 1728;
    const weight = u.weight * u.qty;
    const density = cube > 0 ? weight / cube : 0;
    const f = floorOf(u, t, !!opts.allowTurn);
    return { cube, weight, density, cls: classForDensity(density).cls, floorPositions: f.positions, tiers: f.tiers, linearIn: f.linearIn, overWidth: f.overWidth };
  });
  const weight = lines.reduce((s, l) => s + l.weight, 0);
  const cube = lines.reduce((s, l) => s + l.cube, 0);
  const density = cube > 0 ? weight / cube : 0;
  const band = classForDensity(density);
  const linearFeet = lines.reduce((s, l) => s + l.linearIn, 0) / 12;
  const count = valid.reduce((s, u) => s + u.qty, 0);
  return {
    lines, units: count, weight, cube, density, cls: band.cls, sub: band.sub, linearFeet,
    trailerShare: linearFeet / (t.length / 12),
    trailers: Math.max(1, Math.ceil(linearFeet / (t.length / 12) - 1e-9)),
    cubicCapacity: cube >= CUBIC_RULE.cube && density < CUBIC_RULE.density,
    linearFootRule: linearFeet >= LINEAR_FOOT_RULE_FT,
    volumeQuote: count >= VOLUME_QUOTE.units || weight >= VOLUME_QUOTE.weight || linearFeet >= VOLUME_QUOTE.linearFeet,
    overWidth: lines.some((l) => l.overWidth),
  };
}
