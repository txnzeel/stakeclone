/** Thrown for player input that the engine rejects (invalid move, out-of-range parameter). */
export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameRuleError';
  }
}

/** Multipliers are integers in basis points: 1.00x = 10_000. */
export const ONE_X = 10_000;
/** 1% house edge expressed as an RTP factor. */
export const RTP_99 = 0.99;
