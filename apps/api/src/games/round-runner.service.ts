import { Injectable } from '@nestjs/common';
import type { FairnessSeed, GameConfig, GameRound, GameType, Prisma, RoundStatus, User } from '@stakeclone/database';
import type { SeedMaterial } from '@stakeclone/game-engines';
import { formatCredits, type RoundDto, SLUG_BY_GAME_TYPE } from '@stakeclone/shared';
import { AppError } from '../common/errors.js';
import { PrismaService } from '../common/prisma.service.js';
import { AchievementsService } from '../engagement/achievements.service.js';
import { RgService } from '../rg/rg.service.js';
import { LedgerService } from '../wallet/ledger.service.js';

export interface Settlement {
  payout: bigint;
  multiplierBp: number;
  status: RoundStatus;
}

export const statusFor = (bet: bigint, payout: bigint): RoundStatus =>
  payout > bet ? 'WON' : payout === bet ? 'PUSH' : 'LOST';

/** Shared, money-critical plumbing for every casino game. */
@Injectable()
export class RoundRunner {
  private configCache = new Map<GameType, { at: number; config: GameConfig }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly rg: RgService,
    private readonly achievements: AchievementsService,
  ) {}

  async config(game: GameType): Promise<GameConfig> {
    const hit = this.configCache.get(game);
    if (hit && Date.now() - hit.at < 5000) return hit.config;
    const config = await this.prisma.db.gameConfig.upsert({ where: { game }, create: { game }, update: {} });
    this.configCache.set(game, { at: Date.now(), config });
    return config;
  }

  invalidateConfig(): void {
    this.configCache.clear();
  }

  async assertBetAllowed(game: GameType, bet: bigint): Promise<void> {
    const cfg = await this.config(game);
    if (!cfg.enabled) throw AppError.forbidden('GAME_DISABLED', 'This game is temporarily unavailable');
    if (bet < cfg.minBet) throw AppError.badRequest('BET_TOO_SMALL', `Minimum bet is ${formatCredits(cfg.minBet)}`, { amount: `Min ${formatCredits(cfg.minBet)}` });
    if (bet > cfg.maxBet) throw AppError.badRequest('BET_TOO_LARGE', `Maximum bet is ${formatCredits(cfg.maxBet)}`, { amount: `Max ${formatCredits(cfg.maxBet)}` });
  }

  /** Lock the user's active seed, allocate the next nonce. */
  async allocateNonce(tx: Prisma.TransactionClient, userId: string): Promise<{ seed: FairnessSeed; nonce: number }> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "FairnessSeed" WHERE "userId" = ${userId}::uuid AND active = true FOR UPDATE`;
    if (!rows[0]) throw AppError.badRequest('NO_SEED', 'No active fairness seed. Rotate your seed to continue.');
    const seed = await tx.fairnessSeed.update({ where: { id: rows[0].id }, data: { nonce: { increment: 1 } } });
    return { seed, nonce: seed.nonce - 1 };
  }

  material(seed: FairnessSeed, nonce: number): SeedMaterial {
    return { serverSeed: seed.serverSeed, clientSeed: seed.clientSeed, nonce };
  }

  /** Validate, RG-check and debit a stake inside `tx`. */
  async debitStake(tx: Prisma.TransactionClient, user: User, game: GameType, bet: bigint, roundId?: string): Promise<bigint> {
    await this.rg.assertCanWager(tx, user.id, bet);
    return this.ledger.apply(tx, {
      userId: user.id,
      amount: -bet,
      type: 'BET',
      description: `${SLUG_BY_GAME_TYPE[game]} bet`,
      referenceType: 'round',
      referenceId: roundId,
    });
  }

  /** Credit the payout and update lifetime stats. Returns the new balance and lifetime wagered before. */
  async settle(
    tx: Prisma.TransactionClient,
    round: { id: string; userId: string; game: GameType },
    totalStake: bigint,
    s: Settlement,
  ): Promise<{ balance: bigint; wageredBefore: bigint }> {
    const balance = await this.ledger.apply(tx, {
      userId: round.userId,
      amount: s.payout,
      type: 'PAYOUT',
      description: `${SLUG_BY_GAME_TYPE[round.game]} payout`,
      referenceType: 'round',
      referenceId: round.id,
    });
    const won = s.payout > totalStake;
    const rows = await tx.$queryRaw<{ totalWagered: bigint }[]>`
      UPDATE "UserStats" SET
        "totalWagered" = "totalWagered" + ${totalStake},
        "totalPayout" = "totalPayout" + ${s.payout},
        "betsCount" = "betsCount" + 1,
        "winsCount" = "winsCount" + ${won ? 1 : 0},
        "biggestWin" = GREATEST("biggestWin", ${won ? s.payout : 0n}),
        "highestMultiplierBp" = GREATEST("highestMultiplierBp", ${won ? s.multiplierBp : 0}),
        "updatedAt" = now()
      WHERE "userId" = ${round.userId}::uuid
      RETURNING "totalWagered"`;
    return { balance, wageredBefore: (rows[0]?.totalWagered ?? totalStake) - totalStake };
  }

  /** Lock an ACTIVE round owned by the user for the rest of the transaction. */
  async lockActive(tx: Prisma.TransactionClient, userId: string, game: GameType, roundId?: string): Promise<GameRound | null> {
    const rows = roundId
      ? await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "GameRound" WHERE id = ${roundId}::uuid AND "userId" = ${userId}::uuid
             AND game = ${game}::"GameType" AND status = 'ACTIVE' FOR UPDATE`
      : await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "GameRound" WHERE "userId" = ${userId}::uuid
             AND game = ${game}::"GameType" AND status = 'ACTIVE' ORDER BY "createdAt" DESC LIMIT 1 FOR UPDATE`;
    if (!rows[0]) return null;
    return tx.gameRound.findUniqueOrThrow({ where: { id: rows[0].id } });
  }

  afterSettle(
    round: { userId: string; game: GameType },
    stake: bigint,
    s: Settlement,
    wageredBefore: bigint,
    extra?: { minesRevealed?: number; blackjack?: boolean },
  ): void {
    void this.achievements.onRoundSettled({
      userId: round.userId,
      game: round.game,
      betAmount: stake,
      payout: s.payout,
      multiplierBp: s.multiplierBp,
      wageredBefore,
      extra,
    });
  }

  dto<T>(round: GameRound, seed: Pick<FairnessSeed, 'serverSeedHash' | 'clientSeed'>, state: T, balance: bigint): RoundDto<T> {
    return {
      id: round.id,
      game: SLUG_BY_GAME_TYPE[round.game],
      status: round.status,
      betAmount: round.betAmount.toString(),
      payout: round.payout.toString(),
      multiplierBp: round.multiplierBp,
      state,
      nonce: round.nonce,
      serverSeedHash: seed.serverSeedHash,
      clientSeed: seed.clientSeed,
      createdAt: round.createdAt.toISOString(),
      settledAt: round.settledAt?.toISOString() ?? null,
      balance: balance.toString(),
    };
  }
}
