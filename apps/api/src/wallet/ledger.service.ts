import { Injectable } from '@nestjs/common';
import type { LedgerType, Prisma } from '@stakeclone/database';
import { AppError } from '../common/errors.js';

export interface BalanceChange {
  userId: string;
  /** Signed minor units: negative debits, positive credits. */
  amount: bigint;
  type: LedgerType;
  description: string;
  referenceType?: string;
  referenceId?: string;
}

export const startOfUtcDay = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

/**
 * The only code path that changes a wallet balance. Runs inside the caller's transaction:
 * an atomic conditional UPDATE (never below zero) plus an append-only ledger entry.
 */
@Injectable()
export class LedgerService {
  async apply(tx: Prisma.TransactionClient, change: BalanceChange): Promise<bigint> {
    if (change.amount === 0n) {
      const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId: change.userId } });
      return wallet.balance;
    }
    const rows = await tx.$queryRaw<{ balance: bigint }[]>`
      UPDATE "Wallet"
         SET balance = balance + ${change.amount}, "updatedAt" = now()
       WHERE "userId" = ${change.userId}::uuid AND balance + ${change.amount} >= 0
   RETURNING balance`;
    const balanceAfter = rows[0]?.balance;
    if (balanceAfter === undefined) {
      throw AppError.badRequest('INSUFFICIENT_BALANCE', 'Not enough demo credits for this action');
    }
    await tx.ledgerEntry.create({
      data: {
        userId: change.userId,
        type: change.type,
        amount: change.amount,
        balanceAfter,
        description: change.description,
        referenceType: change.referenceType,
        referenceId: change.referenceId,
      },
    });
    return balanceAfter;
  }

  /** Sum of ledger amounts per type since the start of the current UTC day. */
  async todayTotals(db: Prisma.TransactionClient, userId: string): Promise<Partial<Record<LedgerType, bigint>>> {
    const rows = await db.ledgerEntry.groupBy({
      by: ['type'],
      where: { userId, createdAt: { gte: startOfUtcDay() } },
      _sum: { amount: true },
    });
    return Object.fromEntries(rows.map((r) => [r.type, r._sum.amount ?? 0n]));
  }
}
