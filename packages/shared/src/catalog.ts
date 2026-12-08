import type { GameSlug } from './schemas.js';

export interface GameInfo {
  slug: GameSlug;
  name: string;
  tagline: string;
  /** Theoretical return to player, in percent (blackjack: with basic strategy). */
  rtp: string;
  rules: string[];
}

/** Original Verdant game catalogue. Genre mechanics only; names and presentation are our own. */
export const GAMES: readonly GameInfo[] = [
  {
    slug: 'dice',
    name: 'Dice',
    tagline: 'Pick a target, roll under or over.',
    rtp: '97.00',
    rules: [
      'The roll is a number from 0.00 to 99.99.',
      'Choose a target and whether the roll must land under or over it.',
      'Multiplier = 97 / win chance (%), for a win chance from 1% to 96%. A lower chance pays more.',
    ],
  },
  {
    slug: 'mines',
    name: 'Mines',
    tagline: 'Uncover gems on a 5x5 field. Avoid the mines.',
    rtp: '97.00',
    rules: [
      'Choose between 1 and 24 mines, hidden among 25 tiles.',
      'Each safe tile raises the multiplier. Cash out any time after your first gem.',
      'Hit a mine and the round is lost.',
    ],
  },
  {
    slug: 'plinko',
    name: 'Plinko',
    tagline: 'Drop the ball through the pegs.',
    rtp: '96.64-97.21',
    rules: [
      'Pick 8, 12 or 16 rows and a risk level.',
      'The ball bounces left or right at every row and lands in a multiplier slot.',
      'Edge slots pay the most; centre slots are the most likely.',
    ],
  },
  {
    slug: 'limbo',
    name: 'Limbo',
    tagline: 'Set a multiplier. Beat it to win it.',
    rtp: '97.00',
    rules: [
      'Choose a target multiplier from 1.01x.',
      'A result multiplier is drawn; if it reaches your target you win bet x target.',
      'Win chance = 97% / target.',
    ],
  },
  {
    slug: 'crash',
    name: 'Crash',
    tagline: 'Ride the curve. Cash out before it breaks.',
    rtp: '97.00',
    rules: [
      'The multiplier climbs from 1.00x until it crashes at a point fixed before the round starts.',
      'Cash out before the crash to win bet x current multiplier, or set an auto cash-out.',
      'The server clock decides the multiplier at the moment your cash-out arrives.',
    ],
  },
  {
    slug: 'roulette',
    name: 'Roulette',
    tagline: 'Single-zero wheel, classic bets.',
    rtp: '97.30',
    rules: [
      'A single-zero wheel with numbers 0 to 36.',
      'Straight up pays 35:1, dozens and columns 2:1, even-money bets 1:1.',
      'Zero loses every bet except a straight bet on 0.',
    ],
  },
  {
    slug: 'blackjack',
    name: 'Blackjack',
    tagline: 'Beat the dealer to 21.',
    rtp: '~98.3',
    rules: [
      'Single 52-card deck, shuffled per hand. Dealer stands on all 17s.',
      'Blackjack pays 6:5, other wins 1:1, ties push.',
      'Double down on your first two cards for one more card. No splits or insurance.',
    ],
  },
  {
    slug: 'slots',
    name: 'Forest Reels',
    tagline: 'Three reels, five lines, wild vines.',
    rtp: '96.11',
    rules: [
      'Three reels, three rows and five fixed lines (three rows and two diagonals).',
      'Three matching symbols on a line pay; the Vine wild substitutes for any symbol.',
      'Your bet is split evenly across the five lines.',
    ],
  },
];

export function gameBySlug(slug: string): GameInfo | undefined {
  return GAMES.find((g) => g.slug === slug);
}

export const GAME_TYPE_BY_SLUG = {
  dice: 'DICE',
  mines: 'MINES',
  plinko: 'PLINKO',
  limbo: 'LIMBO',
  crash: 'CRASH',
  roulette: 'ROULETTE',
  blackjack: 'BLACKJACK',
  slots: 'SLOTS',
} as const satisfies Record<GameSlug, string>;
export type GameTypeName = (typeof GAME_TYPE_BY_SLUG)[GameSlug];
export const SLUG_BY_GAME_TYPE = Object.fromEntries(
  Object.entries(GAME_TYPE_BY_SLUG).map(([s, t]) => [t, s]),
) as Record<GameTypeName, GameSlug>;
