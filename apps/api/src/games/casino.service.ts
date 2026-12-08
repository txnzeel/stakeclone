import { Injectable } from '@nestjs/common';
import type { GameRound, GameType, Prisma, User } from '@stakeclone/database';
import {
  blackjackAction,
  type BlackjackAction,
  type BlackjackState,
  crashPoint,
  crashStatus,
  dealBlackjack,
  describeCard,
  isBlackjack,
  handValue,
  HOUSE_EDGE_BP,
  LEGACY_HOUSE_EDGE_BP,
  minePositions,
  minesMultiplierBp,
  MINES_TILES,
  msUntil,
  ONE_X,
  playDice,
  playLimbo,
  playPlinko,
  resolveCashout,
  revealTile,
  rouletteReturnBp,
  type MinesState,
  type PlinkoRisk,
  type PlinkoRows,
  type RouletteBet,
  type SeedMaterial,
  spinRoulette,
  spinSlots,
  validateRouletteBet,
  visibleDealer,
} from '@stakeclone/game-engines';
import { applyMultiplier, parseCredits, type RoundDto } from '@stakeclone/shared';
import { AppError } from '../common/errors.js';
import { PrismaService } from '../common/prisma.service.js';
import { RoundRunner, type Settlement, statusFor } from './round-runner.service.js';

interface InstantResult<S> {
  payout: bigint;
  multiplierBp: number;
  outcome: Prisma.InputJsonValue;
  state: S;
}

/** Crash rounds start after a short countdown so the client can show the launch. */
export const CRASH_COUNTDOWN_MS = 1500;

const cardView = (c: number | null) => (c === null ? null : { ...describeCard(c), index: c });

/** The house edge a round was played at. Rounds from before edges were recorded used 1%. */
const edgeOf = (round: GameRound): number => (round.params as { edgeBp?: number } | null)?.edgeBp ?? LEGACY_HOUSE_EDGE_BP;

@Injectable()
export class CasinoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runner: RoundRunner,
  ) {}

  // ------------------------------------------------------------ single-shot games

  private async instant<S>(
    user: User,
    game: GameType,
    stake: bigint,
    params: Prisma.InputJsonValue,
    resolve: (seed: SeedMaterial) => InstantResult<S>,
  ): Promise<RoundDto<S>> {
    await this.runner.assertBetAllowed(game, stake);
    const { round, seed, state, balance, wageredBefore, settlement } = await this.prisma.db.$transaction(async (tx) => {
      const { seed, nonce } = await this.runner.allocateNonce(tx, user.id);
      const result = resolve(this.runner.material(seed, nonce));
      const settlement: Settlement = {
        payout: result.payout,
        multiplierBp: result.multiplierBp,
        status: statusFor(stake, result.payout),
      };
      const round = await tx.gameRound.create({
        data: {
          userId: user.id,
          game,
          status: settlement.status,
          betAmount: stake,
          payout: settlement.payout,
          multiplierBp: settlement.multiplierBp,
          params,
          outcome: result.outcome,
          seedId: seed.id,
          nonce,
          settledAt: new Date(),
        },
      });
      await this.runner.debitStake(tx, user, game, stake, round.id);
      const { balance, wageredBefore } = await this.runner.settle(tx, round, stake, settlement);
      return { round, seed, state: result.state, balance, wageredBefore, settlement };
    });
    this.runner.afterSettle(round, stake, settlement, wageredBefore);
    return this.runner.dto(round, seed, state, balance);
  }

  dice(user: User, b: { amount: string; target: number; direction: 'under' | 'over' }) {
    const stake = parseCredits(b.amount);
    const params = { target: b.target, direction: b.direction, edgeBp: HOUSE_EDGE_BP };
    return this.instant(user, 'DICE', stake, params, (seed) => {
      const o = playDice(seed, params, HOUSE_EDGE_BP);
      return { payout: applyMultiplier(stake, o.multiplierBp), multiplierBp: o.multiplierBp, outcome: { ...o }, state: { ...params, ...o } };
    });
  }

  limbo(user: User, b: { amount: string; targetBp: number }) {
    const stake = parseCredits(b.amount);
    return this.instant(user, 'LIMBO', stake, { targetBp: b.targetBp, edgeBp: HOUSE_EDGE_BP }, (seed) => {
      const o = playLimbo(seed, b.targetBp, HOUSE_EDGE_BP);
      return { payout: applyMultiplier(stake, o.multiplierBp), multiplierBp: o.multiplierBp, outcome: { ...o }, state: { targetBp: b.targetBp, ...o } };
    });
  }

  plinko(user: User, b: { amount: string; rows: PlinkoRows; risk: PlinkoRisk }) {
    const stake = parseCredits(b.amount);
    return this.instant(user, 'PLINKO', stake, { rows: b.rows, risk: b.risk, edgeBp: HOUSE_EDGE_BP }, (seed) => {
      const o = playPlinko(seed, b.rows, b.risk, HOUSE_EDGE_BP);
      return { payout: applyMultiplier(stake, o.multiplierBp), multiplierBp: o.multiplierBp, outcome: { ...o }, state: { rows: b.rows, risk: b.risk, ...o } };
    });
  }

  roulette(user: User, b: { bets: { type: RouletteBet['type']; value?: number; amount: string }[] }) {
    const bets = b.bets.map((x) => {
      const bet: RouletteBet = { type: x.type, value: x.value };
      validateRouletteBet(bet);
      return { ...bet, stake: parseCredits(x.amount) };
    });
    const stake = bets.reduce((s, x) => s + x.stake, 0n);
    const params = bets.map((x) => ({ type: x.type, value: x.value ?? null, amount: x.stake.toString() }));
    return this.instant(user, 'ROULETTE', stake, params, (seed) => {
      const number = spinRoulette(seed);
      const results = bets.map((x) => {
        const returnBp = rouletteReturnBp(x, number);
        return { type: x.type, value: x.value ?? null, amount: x.stake.toString(), payout: applyMultiplier(x.stake, returnBp).toString() };
      });
      const payout = results.reduce((s, r) => s + BigInt(r.payout), 0n);
      const multiplierBp = Number((payout * BigInt(ONE_X)) / stake);
      return { payout, multiplierBp, outcome: { number, results }, state: { number, results } };
    });
  }

  slots(user: User, b: { amount: string }) {
    const stake = parseCredits(b.amount);
    return this.instant(user, 'SLOTS', stake, {}, (seed) => {
      const o = spinSlots(seed);
      return { payout: applyMultiplier(stake, o.multiplierBp), multiplierBp: o.multiplierBp, outcome: { stops: o.stops, wins: o.wins }, state: o };
    });
  }

  // ------------------------------------------------------------ stateful games: shared start

  private async startRound<S>(
    user: User,
    game: GameType,
    stake: bigint,
    params: Prisma.InputJsonValue,
    initial: (seed: SeedMaterial) => { state: Prisma.InputJsonValue; settle?: Settlement; outcome?: Prisma.InputJsonValue },
    view: (round: GameRound) => S,
  ): Promise<RoundDto<S>> {
    await this.runner.assertBetAllowed(game, stake);
    const res = await this.prisma.db.$transaction(async (tx) => {
      if (await this.runner.lockActive(tx, user.id, game)) {
        throw AppError.conflict('ROUND_IN_PROGRESS', 'Finish your current round first');
      }
      const { seed, nonce } = await this.runner.allocateNonce(tx, user.id);
      const init = initial(this.runner.material(seed, nonce));
      let round = await tx.gameRound.create({
        data: { userId: user.id, game, status: 'ACTIVE', betAmount: stake, params, state: init.state, seedId: seed.id, nonce },
      });
      let balance = await this.runner.debitStake(tx, user, game, stake, round.id);
      let wageredBefore = 0n;
      if (init.settle) {
        round = await tx.gameRound.update({
          where: { id: round.id },
          data: { status: init.settle.status, payout: init.settle.payout, multiplierBp: init.settle.multiplierBp, outcome: init.outcome, settledAt: new Date() },
        });
        ({ balance, wageredBefore } = await this.runner.settle(tx, round, stake, init.settle));
      }
      return { round, seed, balance, wageredBefore, settle: init.settle };
    });
    if (res.settle) this.runner.afterSettle(res.round, stake, res.settle, res.wageredBefore, this.extraFor(res.round));
    return this.runner.dto(res.round, res.seed, view(res.round), res.balance);
  }

  /** Lock the active round, apply `step`, persist, and settle if the step finished the round. */
  private async step<S>(
    user: User,
    game: GameType,
    roundId: string | undefined,
    step: (
      round: GameRound,
      seed: SeedMaterial,
      tx: Prisma.TransactionClient,
    ) => Promise<{ state: Prisma.InputJsonValue; settle?: Settlement; outcome?: Prisma.InputJsonValue; extraStake?: bigint }>,
    view: (round: GameRound) => S,
  ): Promise<RoundDto<S>> {
    const res = await this.prisma.db.$transaction(async (tx) => {
      const round = await this.runner.lockActive(tx, user.id, game, roundId);
      if (!round) throw AppError.notFound('Active round');
      const seed = await tx.fairnessSeed.findUniqueOrThrow({ where: { id: round.seedId } });
      const r = await step(round, this.runner.material(seed, round.nonce), tx);
      let balance: bigint | undefined;
      const stake = round.betAmount + (r.extraStake ?? 0n);
      if (r.extraStake) balance = await this.runner.debitStake(tx, user, game, r.extraStake, round.id);
      let updated = await tx.gameRound.update({
        where: { id: round.id },
        data: { state: r.state, betAmount: stake },
      });
      let wageredBefore = 0n;
      if (r.settle) {
        updated = await tx.gameRound.update({
          where: { id: round.id },
          data: { status: r.settle.status, payout: r.settle.payout, multiplierBp: r.settle.multiplierBp, outcome: r.outcome, settledAt: new Date() },
        });
        ({ balance, wageredBefore } = await this.runner.settle(tx, updated, stake, r.settle));
      }
      balance ??= (await tx.wallet.findUniqueOrThrow({ where: { userId: user.id } })).balance;
      return { round: updated, seed, balance, wageredBefore, settle: r.settle, stake };
    });
    if (res.settle) this.runner.afterSettle(res.round, res.stake, res.settle, res.wageredBefore, this.extraFor(res.round));
    return this.runner.dto(res.round, res.seed, view(res.round), res.balance);
  }

  async active<S>(user: User, game: GameType, view: (round: GameRound) => S): Promise<RoundDto<S> | null> {
    const round = await this.prisma.db.gameRound.findFirst({
      where: { userId: user.id, game, status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
      include: { seed: true },
    });
    if (!round) return null;
    const wallet = await this.prisma.db.wallet.findUniqueOrThrow({ where: { userId: user.id } });
    return this.runner.dto(round, round.seed, view(round), wallet.balance);
  }

  private extraFor(round: GameRound): { minesRevealed?: number; blackjack?: boolean } | undefined {
    if (round.game === 'MINES') return { minesRevealed: (round.state as unknown as MinesState).revealed.length - (round.status === 'LOST' ? 1 : 0) };
    if (round.game === 'BLACKJACK') return { blackjack: (round.state as unknown as BlackjackState).result === 'blackjack' };
    return undefined;
  }

  // ------------------------------------------------------------ mines

  minesView = (round: GameRound) => {
    const st = round.state as unknown as MinesState;
    const settled = round.status !== 'ACTIVE';
    const revealedSafe = round.status === 'LOST' ? st.revealed.length - 1 : st.revealed.length;
    const outcome = round.outcome as { minePositions?: number[] } | null;
    return {
      mines: st.mines,
      revealed: st.revealed,
      multiplierBp: minesMultiplierBp(st.mines, revealedSafe, edgeOf(round)),
      nextMultiplierBp: revealedSafe < MINES_TILES - st.mines ? minesMultiplierBp(st.mines, revealedSafe + 1, edgeOf(round)) : null,
      minePositions: settled ? (outcome?.minePositions ?? null) : null,
    };
  };

  minesStart(user: User, b: { amount: string; mines: number }) {
    const stake = parseCredits(b.amount);
    return this.startRound(user, 'MINES', stake, { mines: b.mines, edgeBp: HOUSE_EDGE_BP }, () => ({ state: { mines: b.mines, revealed: [] } }), this.minesView);
  }

  minesReveal(user: User, tile: number) {
    return this.step(
      user,
      'MINES',
      undefined,
      async (round, seed) => {
        const st = round.state as unknown as MinesState;
        const r = revealTile(seed, st, tile, edgeOf(round));
        if (r.kind === 'mine') {
          return {
            state: { ...r.state },
            settle: { payout: 0n, multiplierBp: 0, status: 'LOST' },
            outcome: { minePositions: r.minePositions, hit: tile },
          };
        }
        if (r.cleared) {
          const payout = applyMultiplier(round.betAmount, r.multiplierBp);
          return {
            state: { ...r.state },
            settle: { payout, multiplierBp: r.multiplierBp, status: statusFor(round.betAmount, payout) },
            outcome: { minePositions: minePositions(seed, st.mines), cleared: true },
          };
        }
        return { state: { ...r.state } };
      },
      this.minesView,
    );
  }

  minesCashout(user: User) {
    return this.step(
      user,
      'MINES',
      undefined,
      async (round, seed) => {
        const st = round.state as unknown as MinesState;
        if (st.revealed.length === 0) throw AppError.badRequest('NOTHING_TO_CASH', 'Reveal at least one tile first');
        const multiplierBp = minesMultiplierBp(st.mines, st.revealed.length, edgeOf(round));
        const payout = applyMultiplier(round.betAmount, multiplierBp);
        return {
          state: { ...st },
          settle: { payout, multiplierBp, status: statusFor(round.betAmount, payout) },
          outcome: { minePositions: minePositions(seed, st.mines), cashedOut: true },
        };
      },
      this.minesView,
    );
  }

  // ------------------------------------------------------------ blackjack

  blackjackView = (round: GameRound) => {
    const st = round.state as unknown as BlackjackState;
    const dealer = visibleDealer(st);
    return {
      player: st.player.map(cardView),
      dealer: dealer.map(cardView),
      playerTotal: handValue(st.player),
      dealerTotal: st.phase === 'settled' ? handValue(st.dealer) : handValue([st.dealer[0]!]),
      doubled: st.doubled,
      phase: st.phase,
      result: st.result,
      canDouble: st.phase === 'player' && st.player.length === 2,
    };
  };

  private bjSettlement(originalStake: bigint, st: BlackjackState, totalStake: bigint): Settlement {
    const payout = applyMultiplier(originalStake, st.multiplierBp);
    return { payout, multiplierBp: Number((payout * BigInt(ONE_X)) / totalStake), status: statusFor(totalStake, payout) };
  }

  blackjackStart(user: User, b: { amount: string }) {
    const stake = parseCredits(b.amount);
    return this.startRound(
      user,
      'BLACKJACK',
      stake,
      { originalStake: stake.toString() },
      (seed) => {
        const st = dealBlackjack(seed);
        if (st.phase === 'settled') {
          return { state: { ...st }, settle: this.bjSettlement(stake, st, stake), outcome: { ...st, natural: isBlackjack(st.player) } };
        }
        return { state: { ...st } };
      },
      this.blackjackView,
    );
  }

  blackjackAct(user: User, action: BlackjackAction) {
    return this.step(
      user,
      'BLACKJACK',
      undefined,
      async (round, seed) => {
        const original = BigInt((round.params as { originalStake: string }).originalStake);
        const st = blackjackAction(seed, round.state as unknown as BlackjackState, action);
        const extraStake = action === 'double' ? original : 0n;
        const total = round.betAmount + extraStake;
        if (st.phase === 'settled') {
          return { state: { ...st }, extraStake, settle: this.bjSettlement(original, st, total), outcome: { ...st } };
        }
        return { state: { ...st }, extraStake };
      },
      this.blackjackView,
    );
  }

  // ------------------------------------------------------------ crash

  crashView = (round: GameRound) => {
    const st = round.state as { startedAt: number; autoCashoutBp: number | null };
    const outcome = round.outcome as { crashBp?: number; cashoutBp?: number } | null;
    return {
      startedAt: st.startedAt,
      serverNow: Date.now(),
      autoCashoutBp: st.autoCashoutBp,
      crashBp: round.status === 'ACTIVE' ? null : (outcome?.crashBp ?? null),
      cashoutBp: outcome?.cashoutBp ?? null,
    };
  };

  crashStart(user: User, b: { amount: string; autoCashoutBp?: number }) {
    const stake = parseCredits(b.amount);
    return this.startRound(
      user,
      'CRASH',
      stake,
      { autoCashoutBp: b.autoCashoutBp ?? null, edgeBp: HOUSE_EDGE_BP },
      () => ({ state: { startedAt: Date.now() + CRASH_COUNTDOWN_MS, autoCashoutBp: b.autoCashoutBp ?? null } }),
      this.crashView,
    );
  }

  private crashSettlement(round: GameRound, seed: SeedMaterial, now: number, manual: boolean) {
    const st = round.state as { startedAt: number; autoCashoutBp: number | null };
    const crashBp = crashPoint(seed, edgeOf(round));
    const elapsed = now - st.startedAt;
    const auto = st.autoCashoutBp ?? undefined;
    const r = manual ? resolveCashout(crashBp, elapsed, auto) : crashStatus(crashBp, elapsed, auto);
    if (r.kind === 'flying') return null;
    if (r.kind === 'crashed') {
      return { state: { ...st }, settle: { payout: 0n, multiplierBp: 0, status: 'LOST' as const }, outcome: { crashBp } };
    }
    const payout = applyMultiplier(round.betAmount, r.multiplierBp);
    return {
      state: { ...st },
      settle: { payout, multiplierBp: r.multiplierBp, status: statusFor(round.betAmount, payout) },
      outcome: { crashBp, cashoutBp: r.multiplierBp },
    };
  }

  crashCashout(user: User) {
    return this.step(
      user,
      'CRASH',
      undefined,
      async (round, seed) => {
        const st = round.state as { startedAt: number };
        if (Date.now() < st.startedAt) throw AppError.badRequest('NOT_STARTED', 'The round has not launched yet');
        return this.crashSettlement(round, seed, Date.now(), true)!;
      },
      this.crashView,
    );
  }

  /** Current crash round; settles it first if it has already crashed or hit auto cash-out. */
  async crashActive(user: User) {
    const open = await this.prisma.db.gameRound.findFirst({ where: { userId: user.id, game: 'CRASH', status: 'ACTIVE' } });
    if (open) await this.settleCrashIfDone(user, open.id);
    return this.active(user, 'CRASH', this.crashView);
  }

  /** Lazily settle a finished crash round. Returns the settled round DTO, or null if still flying. */
  async settleCrashIfDone(user: User, roundId: string) {
    const round = await this.prisma.db.gameRound.findUnique({ where: { id: roundId }, include: { seed: true } });
    if (!round || round.status !== 'ACTIVE') return null;
    const material = this.runner.material(round.seed, round.nonce);
    if (!this.crashSettlement(round, material, Date.now(), false)) return null;
    return this.step(user, 'CRASH', roundId, async (r, seed) => this.crashSettlement(r, seed, Date.now(), false)!, this.crashView).catch(
      () => null,
    );
  }

  /** Background sweep: settle crash rounds whose outcome is already determined. */
  async sweepCrash(): Promise<number> {
    const open = await this.prisma.db.gameRound.findMany({
      where: { game: 'CRASH', status: 'ACTIVE', createdAt: { lt: new Date(Date.now() - 5000) } },
      include: { user: true },
      take: 200,
    });
    let settled = 0;
    for (const r of open) if (await this.settleCrashIfDone(r.user, r.id)) settled++;
    return settled;
  }

  /** Remaining ms until the crash multiplier shows `bp` - exported for clients that want timing hints. */
  static msUntil = msUntil;
}
