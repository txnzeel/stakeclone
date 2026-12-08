import { Injectable } from '@nestjs/common';
import type { LedgerEntry, LedgerType, Prisma, User } from '@stakeclone/database';
import {
  DEMO_DEPOSIT_MAX_PER_REQUEST,
  type LedgerEntryDto,
  formatCredits,
  type Page,
  parseCredits,
  vipProgress,
  type WalletSummaryDto,
} from '@stakeclone/shared';
import { AppError } from '../common/errors.js';
import { PrismaService } from '../common/prisma.service.js';
import { RgService } from '../rg/rg.service.js';
import { LedgerService } from './ledger.service.js';

const MAX_PER_REQUEST = parseCredits(DEMO_DEPOSIT_MAX_PER_REQUEST);

export const toLedgerDto = (e: LedgerEntry): LedgerEntryDto => ({
  id: e.id,
  type: e.type,
  amount: e.amount.toString(),
  balanceAfter: e.balanceAfter.toString(),
  description: e.description,
  referenceType: e.referenceType,
  referenceId: e.referenceId,
  createdAt: e.createdAt.toISOString(),
});

/**
 * Simulated wallet. "Deposits" and "withdrawals" only add or remove play-money credits; no payment
 * provider, card data or real currency is involved, and credits can never be cashed out.
 */
@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly rg: RgService,
  ) {}

  /** Daily top-up cap grows with the player's VIP tier. */
  private async dailyCap(db: Prisma.TransactionClient, userId: string): Promise<bigint> {
    const stats = await db.userStats.findUnique({ where: { userId }, select: { totalWagered: true } });
    return vipProgress(stats?.totalWagered ?? 0n).tier.dailyTopUpCap;
  }

  async summary(userId: string): Promise<WalletSummaryDto> {
    const [wallet, totals, cap] = await Promise.all([
      this.prisma.db.wallet.findUniqueOrThrow({ where: { userId } }),
      this.ledger.todayTotals(this.prisma.db, userId),
      this.dailyCap(this.prisma.db, userId),
    ]);
    const deposited = totals.DEMO_DEPOSIT ?? 0n;
    const remaining = cap - deposited;
    return {
      balance: wallet.balance.toString(),
      depositedToday: deposited.toString(),
      depositRemainingToday: (remaining > 0n ? remaining : 0n).toString(),
      depositMaxPerRequest: MAX_PER_REQUEST.toString(),
      depositDailyCap: cap.toString(),
    };
  }

  async demoDeposit(user: User, amount: bigint): Promise<WalletSummaryDto> {
    if (amount > MAX_PER_REQUEST) {
      throw AppError.badRequest('DEPOSIT_TOO_LARGE', `Top up at most ${DEMO_DEPOSIT_MAX_PER_REQUEST} demo credits at a time`, {
        amount: `Maximum ${DEMO_DEPOSIT_MAX_PER_REQUEST}`,
      });
    }
    await this.prisma.db.$transaction(async (tx) => {
      // Serialise concurrent top-ups for this user so the daily cap cannot be raced.
      await tx.$queryRaw`SELECT 1 FROM "Wallet" WHERE "userId" = ${user.id}::uuid FOR UPDATE`;
      const deposited = (await this.ledger.todayTotals(tx, user.id)).DEMO_DEPOSIT ?? 0n;
      const cap = await this.dailyCap(tx, user.id);
      if (deposited + amount > cap) {
        throw AppError.badRequest('DAILY_CAP', `Your tier can top up ${formatCredits(cap)} demo credits per day`);
      }
      await this.rg.assertCanDeposit(tx, user.id, amount, deposited);
      await this.ledger.apply(tx, { userId: user.id, amount, type: 'DEMO_DEPOSIT', description: 'Demo credit top-up (simulated)' });
    });
    return this.summary(user.id);
  }

  async demoWithdraw(user: User, amount: bigint): Promise<WalletSummaryDto> {
    await this.prisma.db.$transaction((tx) =>
      this.ledger.apply(tx, {
        userId: user.id,
        amount: -amount,
        type: 'DEMO_WITHDRAWAL',
        description: 'Demo credit withdrawal (simulated, no cash value)',
      }),
    );
    return this.summary(user.id);
  }

  async history(userId: string, q: { type?: LedgerType; cursor?: string; limit: number }): Promise<Page<LedgerEntryDto>> {
    const rows = await this.prisma.db.ledgerEntry.findMany({
      where: { userId, ...(q.type ? { type: q.type } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    const items = rows.slice(0, q.limit).map(toLedgerDto);
    return { items, nextCursor: rows.length > q.limit ? items[items.length - 1]!.id : null };
  }
}
