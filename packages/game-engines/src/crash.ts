import { HOUSE_EDGE_BP } from './errors.js';
import { msUntil, multiplierAt } from './rules.js';
import { floats, type SeedMaterial } from './fairness.js';
import { multiplierFromFloat } from './limbo.js';

/** The crash point is fixed by the seed before the round starts. Same distribution as Limbo. */
export function crashPoint(seed: SeedMaterial, edgeBp: number = HOUSE_EDGE_BP): number {
  return multiplierFromFloat(floats(seed, 1)[0]!, edgeBp);
}

export type CrashResolution =
  | { kind: 'cashed_out'; multiplierBp: number }
  | { kind: 'crashed'; crashBp: number }
  | { kind: 'flying'; multiplierBp: number };

/**
 * Resolve a cash-out request arriving `elapsedMs` into the round. Auto cash-out wins whenever the
 * crash point reaches it, regardless of request timing.
 */
export function resolveCashout(
  crashBp: number,
  elapsedMs: number,
  autoCashoutBp?: number,
): CrashResolution {
  if (autoCashoutBp !== undefined && crashBp >= autoCashoutBp && elapsedMs >= msUntil(autoCashoutBp)) {
    return { kind: 'cashed_out', multiplierBp: autoCashoutBp };
  }
  const current = multiplierAt(elapsedMs);
  if (current >= crashBp || elapsedMs >= msUntil(crashBp)) return { kind: 'crashed', crashBp };
  if (autoCashoutBp !== undefined && current >= autoCashoutBp) {
    return { kind: 'cashed_out', multiplierBp: autoCashoutBp };
  }
  return { kind: 'cashed_out', multiplierBp: current };
}

/** Where the round stands at `elapsedMs` without any player action. */
export function crashStatus(crashBp: number, elapsedMs: number, autoCashoutBp?: number): CrashResolution {
  if (autoCashoutBp !== undefined && crashBp >= autoCashoutBp && elapsedMs >= msUntil(autoCashoutBp)) {
    return { kind: 'cashed_out', multiplierBp: autoCashoutBp };
  }
  if (elapsedMs >= msUntil(crashBp)) return { kind: 'crashed', crashBp };
  return { kind: 'flying', multiplierBp: multiplierAt(elapsedMs) };
}
