import { HOUSE_EDGE_BP } from './errors.js';
import { type PlinkoRisk, type PlinkoRows, plinkoTableBp } from './rules.js';
import { floats, type SeedMaterial } from './fairness.js';

export interface PlinkoOutcome {
  /** 0 = left, 1 = right, one entry per row. */
  path: (0 | 1)[];
  slot: number;
  multiplierBp: number;
}

export function playPlinko(seed: SeedMaterial, rows: PlinkoRows, risk: PlinkoRisk, edgeBp: number = HOUSE_EDGE_BP): PlinkoOutcome {
  const table = plinkoTableBp(rows, risk, edgeBp);
  const path = floats(seed, rows).map((f) => (f < 0.5 ? 0 : 1)) as (0 | 1)[];
  const slot = path.reduce<number>((s, step) => s + step, 0);
  return { path, slot, multiplierBp: table[slot]! };
}
