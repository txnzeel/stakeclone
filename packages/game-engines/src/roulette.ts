import { GameRuleError } from './errors.js';
import { RED_NUMBERS, ROULETTE_RETURN_BP, type RouletteBetType } from './rules.js';
import { floats, type SeedMaterial } from './fairness.js';

export interface RouletteBet {
  type: RouletteBetType;
  value?: number;
}

export function validateRouletteBet(bet: RouletteBet): void {
  if (bet.type === 'straight') {
    if (!Number.isInteger(bet.value) || bet.value! < 0 || bet.value! > 36) {
      throw new GameRuleError('Straight bets need a number from 0 to 36');
    }
  } else if (bet.type === 'dozen' || bet.type === 'column') {
    if (![1, 2, 3].includes(bet.value ?? -1)) throw new GameRuleError(`${bet.type} bets need 1, 2 or 3`);
  } else if (bet.value !== undefined) {
    throw new GameRuleError(`${bet.type} bets take no value`);
  }
}

export function rouletteBetWins(bet: RouletteBet, n: number): boolean {
  if (bet.type === 'straight') return n === bet.value;
  if (n === 0) return false;
  switch (bet.type) {
    case 'red':
      return RED_NUMBERS.has(n);
    case 'black':
      return !RED_NUMBERS.has(n);
    case 'odd':
      return n % 2 === 1;
    case 'even':
      return n % 2 === 0;
    case 'low':
      return n <= 18;
    case 'high':
      return n >= 19;
    case 'dozen':
      return Math.ceil(n / 12) === bet.value;
    case 'column':
      return ((n - 1) % 3) + 1 === bet.value;
  }
}

export function rouletteReturnBp(bet: RouletteBet, n: number): number {
  return rouletteBetWins(bet, n) ? ROULETTE_RETURN_BP[bet.type] : 0;
}

export function spinRoulette(seed: SeedMaterial): number {
  return Math.floor(floats(seed, 1)[0]! * 37);
}
