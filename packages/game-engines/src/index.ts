/**
 * Contract every original demo game engine implements.
 *
 * Engines are pure: given the same seed material and input they must return the
 * same outcome, so results can be verified and unit-tested without I/O.
 * No game is implemented yet; this package only fixes the interface.
 */
export interface SeedMaterial {
  serverSeed: string;
  clientSeed: string;
  nonce: number;
}

export interface GameEngine<TInput, TOutcome> {
  /** Stable identifier, e.g. "example-game". */
  readonly id: string;
  /** Validate player input; throw on invalid input. */
  validate(input: unknown): TInput;
  /** Deterministically resolve one round. */
  play(seed: SeedMaterial, input: TInput): TOutcome;
}

export const ENGINE_REGISTRY_VERSION = 0;
