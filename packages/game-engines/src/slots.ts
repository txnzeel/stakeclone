import { ONE_X } from './errors.js';
import { floats, type SeedMaterial } from './fairness.js';
import { gridFor, linePay, PAYLINES, REELS, type SlotSymbol } from './rules.js';

export interface SlotsOutcome {
  stops: number[];
  grid: SlotSymbol[][];
  wins: { line: number; symbol: SlotSymbol; pay: number }[];
  multiplierBp: number;
}

export function evaluateStops(stops: number[]): SlotsOutcome {
  const grid = gridFor(stops);
  const wins: SlotsOutcome['wins'] = [];
  PAYLINES.forEach((rows, line) => {
    const hit = linePay(rows.map((row, reel) => grid[reel]![row]!));
    if (hit) wins.push({ line, ...hit });
  });
  const totalLinePays = wins.reduce((s, w) => s + w.pay, 0);
  // Stake is split across 5 lines: return = sum(line pays) / 5.
  return { stops, grid, wins, multiplierBp: Math.floor((totalLinePays * ONE_X) / PAYLINES.length) };
}

export function spinSlots(seed: SeedMaterial): SlotsOutcome {
  const fs = floats(seed, REELS.length);
  return evaluateStops(fs.map((f, i) => Math.floor(f * REELS[i]!.length)));
}
