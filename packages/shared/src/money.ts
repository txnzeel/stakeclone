/**
 * Money helpers for play-money DEMO_CREDITS.
 *
 * Balances are integers in minor units (1 credit = 100 units) and travel over the wire as decimal
 * strings, because JSON numbers cannot hold every 64-bit integer. Never use floating point for amounts.
 */
export const MINOR_PER_CREDIT = 100n;

/** "12", "12.5", "12.50" - at most 9 integer digits and 2 decimals, no sign. */
export const CREDIT_AMOUNT_PATTERN = /^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/;

/** Parse a user-entered credit amount into minor units. Throws on malformed input. */
export function parseCredits(input: string): bigint {
  const value = input.trim();
  if (!CREDIT_AMOUNT_PATTERN.test(value)) throw new Error(`Invalid credit amount: ${input}`);
  const [whole, frac = ''] = value.split('.');
  return BigInt(whole!) * MINOR_PER_CREDIT + BigInt(frac.padEnd(2, '0'));
}

/** Convert minor units (bigint or decimal string) to a display string like "1,234.50". */
export function formatCredits(minor: bigint | string, options: { compact?: boolean } = {}): string {
  const units = typeof minor === 'bigint' ? minor : BigInt(minor);
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const whole = abs / MINOR_PER_CREDIT;
  const frac = (abs % MINOR_PER_CREDIT).toString().padStart(2, '0');
  if (options.compact && whole >= 10_000n) {
    const n = Number(whole);
    const [div, suffix] = n >= 1e9 ? [1e9, 'B'] : n >= 1e6 ? [1e6, 'M'] : [1e3, 'K'];
    return `${negative ? '-' : ''}${(n / div).toFixed(n / div >= 100 ? 0 : 1)}${suffix}`;
  }
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${grouped}.${frac}`;
}

/** Minor units -> "12.34" (no grouping), suitable for pre-filling inputs. */
export function minorToInput(minor: bigint | string): string {
  const units = typeof minor === 'bigint' ? minor : BigInt(minor);
  return `${units / MINOR_PER_CREDIT}.${(units % MINOR_PER_CREDIT).toString().padStart(2, '0')}`;
}

/** Multipliers are integers in basis points: 1.00x = 10_000. */
export const MULTIPLIER_ONE = 10_000;

export function formatMultiplier(bp: number): string {
  return `${(bp / MULTIPLIER_ONE).toFixed(2)}x`;
}

/** payout = bet * multiplier, floored to whole minor units. Pure integer arithmetic. */
export function applyMultiplier(bet: bigint, multiplierBp: number): bigint {
  return (bet * BigInt(multiplierBp)) / BigInt(MULTIPLIER_ONE);
}
