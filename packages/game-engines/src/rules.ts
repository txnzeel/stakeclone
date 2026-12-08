/**
 * Pure, crypto-free game rules: payout tables and multiplier formulas. Safe to import in the browser
 * (`@stakeclone/game-engines/rules`) for previews and visuals. Outcomes still come only from the
 * seeded engines on the server.
 */
import { GameRuleError, HOUSE_EDGE_BP, ONE_X, rtpFactor } from './errors.js';

// ---------------------------------------------------------------- dice

export interface DiceParams {
  /** Target in hundredths: 50.50 -> 5050. */
  target: number;
  direction: 'under' | 'over';
}

export const DICE_MIN_CHANCE = 100; // 1%
/** Highest win chance that still pays at least 1.01x at the given edge (96% at 3%). */
export function diceMaxChance(edgeBp: number = HOUSE_EDGE_BP): number {
  return Math.floor(((ONE_X - edgeBp) * ONE_X) / 10_100 / 100) * 100;
}

/** Number of the 10000 equally likely rolls that win. */
export function diceChance({ target, direction }: DiceParams): number {
  return direction === 'under' ? target : 9999 - target;
}

/** RTP / chance, in basis points (97 / chance% at a 3% edge). */
export function diceMultiplierBp(params: DiceParams, edgeBp: number = HOUSE_EDGE_BP): number {
  rtpFactor(edgeBp);
  const chance = diceChance(params);
  const max = diceMaxChance(edgeBp);
  if (chance < DICE_MIN_CHANCE || chance > max) {
    throw new GameRuleError(`Win chance must be between 1% and ${max / 100}%`);
  }
  return Math.floor(((ONE_X - edgeBp) * ONE_X) / chance);
}

// ---------------------------------------------------------------- limbo

export const LIMBO_MAX_BP = 1_000_000 * ONE_X; // 1,000,000x cap

export function limboWinChance(targetBp: number, edgeBp: number = HOUSE_EDGE_BP): number {
  return (rtpFactor(edgeBp) * ONE_X) / targetBp;
}

// ---------------------------------------------------------------- crash

/** Growth rate: multiplier(t) = e^(GROWTH * t_ms). Reaches 2.00x after ~11.55 s. */
export const CRASH_GROWTH = 0.00006;

/** Multiplier (bp, floored to 0.01x) after `elapsedMs` of flight. */
export function multiplierAt(elapsedMs: number): number {
  if (elapsedMs <= 0) return ONE_X;
  return Math.floor(Math.exp(CRASH_GROWTH * elapsedMs) * 100) * 100;
}

/** Milliseconds of flight until the multiplier first shows `bp`. */
export function msUntil(bp: number): number {
  if (bp <= ONE_X) return 0;
  return Math.ceil(Math.log(bp / ONE_X) / CRASH_GROWTH);
}

// ---------------------------------------------------------------- mines

export const MINES_TILES = 25;

/** Multiplier after `revealed` safe tiles: RTP / P(all revealed tiles safe). */
export function minesMultiplierBp(mines: number, revealed: number, edgeBp: number = HOUSE_EDGE_BP): number {
  if (revealed === 0) return ONE_X;
  let inverseProbability = 1;
  for (let i = 0; i < revealed; i++) {
    inverseProbability *= (MINES_TILES - i) / (MINES_TILES - mines - i);
  }
  return Math.floor(rtpFactor(edgeBp) * inverseProbability * ONE_X);
}

// ---------------------------------------------------------------- plinko

export type PlinkoRows = 8 | 12 | 16;
export type PlinkoRisk = 'low' | 'medium' | 'high';

/**
 * Original Verdant base payout tables (multipliers per slot, left to right), designed at a 1% edge
 * (RTP 98.8-99.1%). plinkoTableBp scales them to the requested edge; RTP is asserted in the tests.
 */
export const PLINKO_TABLES: Record<PlinkoRows, Record<PlinkoRisk, number[]>> = {
  8: {
    low: [5.6, 2.69, 1.58, 0.76, 0.36, 0.76, 1.58, 2.69, 5.6],
    medium: [13, 3.76, 1.67, 0.53, 0.2, 0.53, 1.67, 3.76, 13],
    high: [29, 5.09, 1.45, 0.24, 0.08, 0.24, 1.45, 5.09, 29],
  },
  12: {
    low: [10, 5.01, 3.46, 2.2, 1.24, 0.6, 0.33, 0.6, 1.24, 2.2, 3.46, 5.01, 10],
    medium: [33, 10.4, 5.87, 2.86, 1.09, 0.31, 0.14, 0.31, 1.09, 2.86, 5.87, 10.4, 33],
    high: [170, 21.5, 8.85, 2.84, 0.6, 0.09, 0.05, 0.09, 0.6, 2.84, 8.85, 21.5, 170],
  },
  16: {
    low: [16, 8.33, 6.21, 4.42, 2.95, 1.81, 0.99, 0.5, 0.33, 0.5, 0.99, 1.81, 2.95, 4.42, 6.21, 8.33, 16],
    medium: [110, 24.4, 15.4, 8.94, 4.62, 2.01, 0.66, 0.17, 0.1, 0.17, 0.66, 2.01, 4.62, 8.94, 15.4, 24.4, 110],
    high: [1000, 83.1, 38.5, 15.5, 5.09, 1.23, 0.19, 0.04, 0.03, 0.04, 0.19, 1.23, 5.09, 15.5, 38.5, 83.1, 1000],
  },
};

export function plinkoTableBp(rows: PlinkoRows, risk: PlinkoRisk, edgeBp: number = HOUSE_EDGE_BP): number[] {
  const table = PLINKO_TABLES[rows]?.[risk];
  if (!table) throw new GameRuleError('Unsupported rows or risk');
  const scale = rtpFactor(edgeBp) / 0.99;
  // Rounded to 0.01x, never below 0.01x.
  return table.map((m) => Math.max(100, Math.round(m * scale * 100) * 100));
}

// ---------------------------------------------------------------- roulette

export const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export type RouletteBetType = 'straight' | 'red' | 'black' | 'odd' | 'even' | 'low' | 'high' | 'dozen' | 'column';

/** Return multiplier (stake included) in basis points, e.g. 1:1 -> 2.00x. */
export const ROULETTE_RETURN_BP: Record<RouletteBetType, number> = {
  straight: 36 * ONE_X,
  red: 2 * ONE_X,
  black: 2 * ONE_X,
  odd: 2 * ONE_X,
  even: 2 * ONE_X,
  low: 2 * ONE_X,
  high: 2 * ONE_X,
  dozen: 3 * ONE_X,
  column: 3 * ONE_X,
};

// ---------------------------------------------------------------- blackjack

/** A natural blackjack returns 2.20x the stake (pays 6:5). */
export const BLACKJACK_NATURAL_RETURN_BP = 22_000;

// ---------------------------------------------------------------- slots

export type SlotSymbol = 'leaf' | 'acorn' | 'mushroom' | 'flower' | 'crystal' | 'sun' | 'wild';

/** Three 24-stop reel strips (same symbol counts, different phase). */
export const REELS: readonly (readonly SlotSymbol[])[] = [
  'leaf,acorn,mushroom,flower,crystal,sun,wild,leaf,acorn,mushroom,flower,crystal,leaf,acorn,mushroom,flower,leaf,acorn,mushroom,leaf,acorn,leaf,acorn,leaf',
  'sun,wild,leaf,acorn,mushroom,flower,crystal,leaf,acorn,mushroom,flower,leaf,acorn,mushroom,leaf,acorn,leaf,acorn,leaf,leaf,acorn,mushroom,flower,crystal',
  'crystal,leaf,acorn,mushroom,flower,leaf,acorn,mushroom,leaf,acorn,leaf,acorn,leaf,leaf,acorn,mushroom,flower,crystal,sun,wild,leaf,acorn,mushroom,flower',
].map((s) => s.split(',') as SlotSymbol[]);

/** Line pay for three of a kind, as a multiple of the per-line stake. RTP 96.11% (see slots.test.ts). */
export const PAYTABLE: Record<SlotSymbol, number> = {
  leaf: 4,
  acorn: 6,
  mushroom: 16,
  flower: 32,
  crystal: 90,
  sun: 300,
  wild: 750,
};

/** [reel, row] per line: three rows, then the two diagonals. */
export const PAYLINES: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [1, 1, 1],
  [2, 2, 2],
  [0, 1, 2],
  [2, 1, 0],
];

export function linePay(symbols: SlotSymbol[]): { symbol: SlotSymbol; pay: number } | null {
  const nonWild = symbols.filter((s) => s !== 'wild');
  if (nonWild.length === 0) return { symbol: 'wild', pay: PAYTABLE.wild };
  const first = nonWild[0]!;
  return nonWild.every((s) => s === first) ? { symbol: first, pay: PAYTABLE[first] } : null;
}

/** grid[reel][row] for the given stop positions (row 1 is the stop itself). */
export function gridFor(stops: number[]): SlotSymbol[][] {
  return stops.map((stop, r) => {
    const strip = REELS[r]!;
    return [-1, 0, 1].map((o) => strip[(stop + o + strip.length) % strip.length]!);
  });
}

