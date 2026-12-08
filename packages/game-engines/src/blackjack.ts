import { GameRuleError, ONE_X } from './errors.js';
import { shuffle, type SeedMaterial } from './fairness.js';
import { BLACKJACK_NATURAL_RETURN_BP } from './rules.js';

/** Card index 0-51: rank = i % 13 (0 = Ace .. 12 = King), suit = floor(i / 13). */
export type Card = number;
export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

export function describeCard(card: Card): { rank: (typeof RANKS)[number]; suit: (typeof SUITS)[number] } {
  return { rank: RANKS[card % 13]!, suit: SUITS[Math.floor(card / 13)]! };
}

export function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    const r = c % 13;
    if (r === 0) {
      aces++;
      total += 11;
    } else total += Math.min(r + 1, 10);
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}

export const isBlackjack = (cards: Card[]) => cards.length === 2 && handValue(cards).total === 21;

export type BlackjackPhase = 'player' | 'settled';
export type BlackjackResult = 'blackjack' | 'win' | 'push' | 'lose';

export interface BlackjackState {
  /** Cards consumed from the seeded deck so far. */
  cursor: number;
  player: Card[];
  dealer: Card[];
  doubled: boolean;
  phase: BlackjackPhase;
  result: BlackjackResult | null;
  /** Return multiplier on the ORIGINAL stake (a doubled win pays 4.00x of the original stake). */
  multiplierBp: number;
}

const deckFor = (seed: SeedMaterial) => shuffle(seed, 52);

function draw(deck: number[], state: BlackjackState): Card {
  const card = deck[state.cursor];
  if (card === undefined) throw new GameRuleError('Deck exhausted');
  state.cursor++;
  return card;
}

function settle(state: BlackjackState, result: BlackjackResult): BlackjackState {
  const stakeUnits = state.doubled ? 2 : 1;
  const ret =
    result === 'blackjack' ? BLACKJACK_NATURAL_RETURN_BP : result === 'win' ? 2 * ONE_X * stakeUnits : result === 'push' ? ONE_X * stakeUnits : 0;
  return { ...state, phase: 'settled', result, multiplierBp: ret };
}

function playDealer(deck: number[], state: BlackjackState): BlackjackState {
  const s = { ...state, dealer: [...state.dealer] };
  while (handValue(s.dealer).total < 17) s.dealer.push(draw(deck, s));
  const p = handValue(s.player).total;
  const d = handValue(s.dealer).total;
  return settle(s, d > 21 || p > d ? 'win' : p === d ? 'push' : 'lose');
}

/** Deal: player, dealer, player, dealer. Naturals settle immediately. */
export function dealBlackjack(seed: SeedMaterial): BlackjackState {
  const deck = deckFor(seed);
  const s: BlackjackState = {
    cursor: 0,
    player: [],
    dealer: [],
    doubled: false,
    phase: 'player',
    result: null,
    multiplierBp: 0,
  };
  s.player.push(draw(deck, s));
  s.dealer.push(draw(deck, s));
  s.player.push(draw(deck, s));
  s.dealer.push(draw(deck, s));
  const pBj = isBlackjack(s.player);
  const dBj = isBlackjack(s.dealer);
  if (pBj && dBj) return settle(s, 'push');
  if (pBj) return settle(s, 'blackjack');
  if (dBj) return settle(s, 'lose');
  return s;
}

export type BlackjackAction = 'hit' | 'stand' | 'double';

export function blackjackAction(seed: SeedMaterial, state: BlackjackState, action: BlackjackAction): BlackjackState {
  if (state.phase !== 'player') throw new GameRuleError('Hand is already settled');
  const deck = deckFor(seed);
  const s: BlackjackState = { ...state, player: [...state.player], dealer: [...state.dealer] };
  if (action === 'double') {
    if (s.player.length !== 2) throw new GameRuleError('You can only double on your first two cards');
    s.doubled = true;
    s.player.push(draw(deck, s));
    if (handValue(s.player).total > 21) return settle(s, 'lose');
    return playDealer(deck, s);
  }
  if (action === 'hit') {
    s.player.push(draw(deck, s));
    const total = handValue(s.player).total;
    if (total > 21) return settle(s, 'lose');
    if (total === 21) return playDealer(deck, s);
    return s;
  }
  return playDealer(deck, s);
}

/** What the player may see: the dealer's hole card stays hidden until the hand settles. */
export function visibleDealer(state: BlackjackState): (Card | null)[] {
  return state.phase === 'settled' ? state.dealer : [state.dealer[0]!, null];
}
