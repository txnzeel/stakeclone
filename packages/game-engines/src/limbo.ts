import { GameRuleError, HOUSE_EDGE_BP, ONE_X, rtpFactor } from './errors.js';
import { LIMBO_MAX_BP } from './rules.js';
import { floats, type SeedMaterial } from './fairness.js';

/**
 * Converts a uniform float into a multiplier with P(result >= m) = RTP / m (0.97 / m at a 3% edge).
 * Floored to two decimals and clamped to [1.00x, cap].
 */
export function multiplierFromFloat(f: number, edgeBp: number = HOUSE_EDGE_BP): number {
  const raw = rtpFactor(edgeBp) / (1 - f);
  const hundredths = Math.floor(raw * 100);
  return Math.min(Math.max(hundredths * 100, ONE_X), LIMBO_MAX_BP);
}

export interface LimboOutcome {
  resultBp: number;
  win: boolean;
  multiplierBp: number;
}

export function playLimbo(seed: SeedMaterial, targetBp: number, edgeBp: number = HOUSE_EDGE_BP): LimboOutcome {
  if (targetBp < 10_100 || targetBp > 10_000_000 * ONE_X) {
    throw new GameRuleError('Target must be at least 1.01x');
  }
  const resultBp = multiplierFromFloat(floats(seed, 1)[0]!, edgeBp);
  const win = resultBp >= targetBp;
  return { resultBp, win, multiplierBp: win ? targetBp : 0 };
}

