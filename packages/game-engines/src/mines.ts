import { GameRuleError, HOUSE_EDGE_BP } from './errors.js';
import { MINES_TILES, minesMultiplierBp } from './rules.js';
import { shuffle, type SeedMaterial } from './fairness.js';

/** Mine positions: the first `mines` entries of a seeded shuffle of the 25 tiles. */
export function minePositions(seed: SeedMaterial, mines: number): number[] {
  if (!Number.isInteger(mines) || mines < 1 || mines > 24) throw new GameRuleError('Choose 1-24 mines');
  return shuffle(seed, MINES_TILES).slice(0, mines).sort((a, b) => a - b);
}

export interface MinesState {
  mines: number;
  revealed: number[];
}

export type MinesReveal =
  | { kind: 'safe'; state: MinesState; multiplierBp: number; cleared: boolean }
  | { kind: 'mine'; state: MinesState; minePositions: number[] };

export function revealTile(seed: SeedMaterial, state: MinesState, tile: number, edgeBp: number = HOUSE_EDGE_BP): MinesReveal {
  if (!Number.isInteger(tile) || tile < 0 || tile >= MINES_TILES) throw new GameRuleError('Invalid tile');
  if (state.revealed.includes(tile)) throw new GameRuleError('Tile already revealed');
  const positions = minePositions(seed, state.mines);
  const next: MinesState = { mines: state.mines, revealed: [...state.revealed, tile] };
  if (positions.includes(tile)) return { kind: 'mine', state: next, minePositions: positions };
  const multiplierBp = minesMultiplierBp(state.mines, next.revealed.length, edgeBp);
  const cleared = next.revealed.length === MINES_TILES - state.mines;
  return { kind: 'safe', state: next, multiplierBp, cleared };
}
