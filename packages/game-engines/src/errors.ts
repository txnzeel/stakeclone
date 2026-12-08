/** Thrown for player input that the engine rejects (invalid move, out-of-range parameter). */
export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameRuleError';
  }
}

/** Multipliers are integers in basis points: 1.00x = 10_000. */
export const ONE_X = 10_000;
/**
 * House edge in basis points (300 = 3%) for the games whose payouts are derived from it: Dice,
 * Limbo, Crash, Mines and Plinko. Each round stores the edge it was played at, so the verifier can
 * reproduce rounds from before a change.
 */
export const HOUSE_EDGE_BP = 300;
/** Edge used before per-round edges were recorded. Rounds without a stored edge were played at 1%. */
export const LEGACY_HOUSE_EDGE_BP = 100;
/** Edges the engines accept. */
export const SUPPORTED_EDGES_BP = [LEGACY_HOUSE_EDGE_BP, HOUSE_EDGE_BP] as const;
export type HouseEdgeBp = (typeof SUPPORTED_EDGES_BP)[number];

/** Return-to-player factor for an edge: 300 bp -> 0.97. */
export function rtpFactor(edgeBp: number = HOUSE_EDGE_BP): number {
  if (!(SUPPORTED_EDGES_BP as readonly number[]).includes(edgeBp)) throw new GameRuleError('Unsupported house edge');
  return (ONE_X - edgeBp) / ONE_X;
}
