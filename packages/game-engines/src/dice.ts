import { type DiceParams, diceChance, diceMultiplierBp } from './rules.js';
import { HOUSE_EDGE_BP } from './errors.js';
import { floats, type SeedMaterial } from './fairness.js';

export interface DiceOutcome {
  /** Roll in hundredths, 0..9999 (0.00 - 99.99). */
  roll: number;
  win: boolean;
  /** Win chance in hundredths of a percent (out of 10000). */
  chance: number;
  multiplierBp: number;
}

export function playDice(seed: SeedMaterial, params: DiceParams, edgeBp: number = HOUSE_EDGE_BP): DiceOutcome {
  const multiplierBp = diceMultiplierBp(params, edgeBp);
  const roll = Math.floor(floats(seed, 1)[0]! * 10_000);
  const win = params.direction === 'under' ? roll < params.target : roll > params.target;
  return { roll, win, chance: diceChance(params), multiplierBp: win ? multiplierBp : 0 };
}
