import { describe, expect, it } from 'vitest';
import {
  ONE_X,
  blackjackAction,
  crashPoint,
  dealBlackjack,
  diceMultiplierBp,
  evaluateStops,
  floats,
  handValue,
  hashServerSeed,
  minePositions,
  minesMultiplierBp,
  msUntil,
  multiplierAt,
  multiplierFromFloat,
  playDice,
  playLimbo,
  playPlinko,
  plinkoTableBp,
  resolveCashout,
  revealTile,
  REELS,
  rouletteReturnBp,
  shuffle,
  spinRoulette,
  spinSlots,
  type RouletteBet,
  type SeedMaterial,
} from '../src/index.js';

const seed = (nonce = 0, clientSeed = 'client'): SeedMaterial => ({
  serverSeed: 'a'.repeat(64),
  clientSeed,
  nonce,
});

describe('fairness', () => {
  it('is deterministic for the same seed material', () => {
    expect(floats(seed(1), 5)).toEqual(floats(seed(1), 5));
  });
  it('changes with nonce and client seed', () => {
    expect(floats(seed(1), 3)).not.toEqual(floats(seed(2), 3));
    expect(floats(seed(1, 'x'), 3)).not.toEqual(floats(seed(1, 'y'), 3));
  });
  it('produces floats in [0, 1)', () => {
    for (const f of floats(seed(7), 500)) expect(f >= 0 && f < 1).toBe(true);
  });
  it('hashes server seeds with sha256', () => {
    expect(hashServerSeed('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('shuffle is a permutation', () => {
    expect([...shuffle(seed(3), 52)].sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i));
  });
});

describe('dice', () => {
  it('pays 99 / chance with a 1% edge for every legal target', () => {
    for (let t = 100; t <= 9800; t += 7) {
      const mult = diceMultiplierBp({ target: t, direction: 'under' });
      const rtp = (t / 10_000) * (mult / ONE_X);
      expect(rtp).toBeLessThanOrEqual(0.99 + 1e-12);
      expect(rtp).toBeGreaterThan(0.9899);
    }
  });
  it('rejects chances outside 1-98%', () => {
    expect(() => diceMultiplierBp({ target: 50, direction: 'under' })).toThrow();
    expect(() => diceMultiplierBp({ target: 9900, direction: 'under' })).toThrow();
  });
  it('wins exactly when the roll is on the right side', () => {
    for (let n = 0; n < 200; n++) {
      const o = playDice(seed(n), { target: 5000, direction: 'over' });
      expect(o.win).toBe(o.roll > 5000);
      // over 50.00 wins on 5001..9999 = 4999 rolls -> 99 / 49.99 = 1.9803x
      expect(o.multiplierBp).toBe(o.win ? 19_803 : 0);
    }
  });
});

describe('limbo and crash distribution', () => {
  it('maps floats to >= 1.00x', () => {
    expect(multiplierFromFloat(0)).toBe(ONE_X);
    expect(multiplierFromFloat(0.5)).toBe(19_800);
  });
  it('P(result >= 2x) is close to 49.5%', () => {
    let hits = 0;
    const n = 100_000;
    for (let i = 0; i < n; i++) if (playLimbo(seed(i), 20_000).win) hits++;
    expect(hits / n).toBeGreaterThan(0.485);
    expect(hits / n).toBeLessThan(0.505);
  });
  it('crash multiplier grows and timing inverts', () => {
    expect(multiplierAt(0)).toBe(ONE_X);
    expect(multiplierAt(msUntil(20_000))).toBeGreaterThanOrEqual(20_000);
    expect(multiplierAt(msUntil(20_000) - 50)).toBeLessThan(20_000);
  });
  it('cash-out before the crash wins, after loses', () => {
    const crash = 30_000;
    expect(resolveCashout(crash, msUntil(15_000))).toEqual({ kind: 'cashed_out', multiplierBp: 15_000 });
    expect(resolveCashout(crash, msUntil(crash))).toEqual({ kind: 'crashed', crashBp: crash });
    expect(resolveCashout(crash, msUntil(40_000), 20_000)).toEqual({ kind: 'cashed_out', multiplierBp: 20_000 });
    expect(resolveCashout(15_000, msUntil(40_000), 20_000)).toEqual({ kind: 'crashed', crashBp: 15_000 });
  });
  it('crash point is fixed by the seed', () => {
    expect(crashPoint(seed(9))).toBe(crashPoint(seed(9)));
  });
});

describe('mines', () => {
  it('places the requested number of distinct mines', () => {
    for (const m of [1, 5, 24]) {
      const p = minePositions(seed(m), m);
      expect(new Set(p).size).toBe(m);
      expect(p.every((t) => t >= 0 && t < 25)).toBe(true);
    }
  });
  it('multiplier is 0.99 / P(survive)', () => {
    expect(minesMultiplierBp(1, 1)).toBe(Math.floor(0.99 * (25 / 24) * ONE_X));
    expect(minesMultiplierBp(3, 0)).toBe(ONE_X);
    expect(minesMultiplierBp(24, 1)).toBe(Math.floor(0.99 * 25 * ONE_X));
  });
  it('reveals mines and safe tiles consistently with the seed', () => {
    const s = seed(42);
    const mines = minePositions(s, 5);
    const safe = Array.from({ length: 25 }, (_, i) => i).find((t) => !mines.includes(t))!;
    const r1 = revealTile(s, { mines: 5, revealed: [] }, safe);
    expect(r1.kind).toBe('safe');
    const r2 = revealTile(s, r1.state, mines[0]!);
    expect(r2.kind).toBe('mine');
    expect(() => revealTile(s, r1.state, safe)).toThrow();
  });
});

describe('plinko', () => {
  const binom = (n: number, k: number) => {
    let r = 1;
    for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
    return r;
  };
  for (const rows of [8, 12, 16] as const) {
    for (const risk of ['low', 'medium', 'high'] as const) {
      it(`${rows} rows ${risk}: RTP between 98.5% and 99.1%`, () => {
        const table = plinkoTableBp(rows, risk);
        expect(table).toHaveLength(rows + 1);
        const rtp = table.reduce((s, m, k) => s + (m / ONE_X) * (binom(rows, k) / 2 ** rows), 0);
        expect(rtp).toBeGreaterThan(0.985);
        expect(rtp).toBeLessThan(0.991);
      });
    }
  }
  it('slot equals the number of right bounces', () => {
    const o = playPlinko(seed(5), 16, 'high');
    expect(o.path).toHaveLength(16);
    expect(o.slot).toBe(o.path.filter((p) => p === 1).length);
  });
});

describe('roulette', () => {
  const bets: RouletteBet[] = [
    { type: 'straight', value: 17 },
    { type: 'straight', value: 0 },
    { type: 'red' },
    { type: 'black' },
    { type: 'odd' },
    { type: 'even' },
    { type: 'low' },
    { type: 'high' },
    { type: 'dozen', value: 2 },
    { type: 'column', value: 3 },
  ];
  for (const bet of bets) {
    it(`${bet.type}${bet.value ?? ''} returns 36/37 on average`, () => {
      let total = 0;
      for (let n = 0; n <= 36; n++) total += rouletteReturnBp(bet, n);
      expect(total / 37 / ONE_X).toBeCloseTo(36 / 37, 10);
    });
  }
  it('spins land on 0-36', () => {
    for (let i = 0; i < 300; i++) {
      const n = spinRoulette(seed(i));
      expect(n >= 0 && n <= 36).toBe(true);
    }
  });
});

describe('blackjack', () => {
  it('scores soft and hard hands', () => {
    expect(handValue([0, 12])).toEqual({ total: 21, soft: true }); // A K
    expect(handValue([0, 0, 8])).toEqual({ total: 21, soft: true }); // A A 9
    expect(handValue([9, 8, 4])).toEqual({ total: 24, soft: false }); // 10 9 5
  });
  it('replays identically from the same seed and actions', () => {
    for (let n = 0; n < 50; n++) {
      const a = dealBlackjack(seed(n));
      const b = dealBlackjack(seed(n));
      expect(a).toEqual(b);
      if (a.phase === 'player') expect(blackjackAction(seed(n), a, 'stand')).toEqual(blackjackAction(seed(n), b, 'stand'));
    }
  });
  it('settles every hand with a legal multiplier', () => {
    for (let n = 0; n < 300; n++) {
      let s = dealBlackjack(seed(n));
      while (s.phase === 'player') s = blackjackAction(seed(n), s, handValue(s.player).total < 17 ? 'hit' : 'stand');
      expect([0, ONE_X, 2 * ONE_X, 25_000]).toContain(s.multiplierBp);
      if (s.result !== 'blackjack' && s.result !== 'lose' && handValue(s.player).total <= 21) {
        expect(handValue(s.dealer).total).toBeGreaterThanOrEqual(17);
      }
    }
  });
  it('doubling pays on the doubled stake and rejects late doubles', () => {
    for (let n = 0; n < 100; n++) {
      const s = dealBlackjack(seed(n));
      if (s.phase !== 'player') continue;
      const d = blackjackAction(seed(n), s, 'double');
      expect(d.doubled).toBe(true);
      expect(d.player).toHaveLength(3);
      expect([0, 2 * ONE_X, 4 * ONE_X]).toContain(d.multiplierBp);
      const h = blackjackAction(seed(n), s, 'hit');
      if (h.phase === 'player') expect(() => blackjackAction(seed(n), h, 'double')).toThrow();
    }
  });
});

describe('slots', () => {
  it('RTP is 96.11% by exhaustive enumeration', () => {
    const [a, b, c] = REELS.map((r) => r.length) as [number, number, number];
    let total = 0;
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) for (let k = 0; k < c; k++) {
      total += evaluateStops([i, j, k]).multiplierBp;
    }
    const rtp = total / (a * b * c) / ONE_X;
    expect(rtp).toBeGreaterThan(0.96);
    expect(rtp).toBeLessThan(0.962);
  });
  it('spins are deterministic', () => {
    expect(spinSlots(seed(11))).toEqual(spinSlots(seed(11)));
  });
});
