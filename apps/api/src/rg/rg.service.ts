import { Injectable } from '@nestjs/common';
import { Prisma, type ResponsibleGaming } from '@stakeclone/database';
import { parseCredits, type RgDto, type rgLimitsSchema } from '@stakeclone/shared';
import type { z } from 'zod';
import { AuditService } from '../common/audit.service.js';
import { AppError } from '../common/errors.js';
import { toIso } from '../common/http.js';
import { PrismaService } from '../common/prisma.service.js';
import { LedgerService } from '../wallet/ledger.service.js';

type LimitKey = 'dailyDepositLimit' | 'dailyLossLimit' | 'dailyWagerLimit';
const LIMIT_KEYS: LimitKey[] = ['dailyDepositLimit', 'dailyLossLimit', 'dailyWagerLimit'];
const COOLING_PERIOD_MS = 24 * 60 * 60 * 1000;

/**
 * Responsible gaming controls. Tightening a limit applies immediately; loosening or removing one
 * waits 24 hours. Cool-off and self-exclusion block play and demo top-ups until they expire.
 */
@Injectable()
export class RgService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  /** Current settings, applying any pending change whose cooling period has elapsed. */
  async settings(userId: string, db: Prisma.TransactionClient = this.prisma.db): Promise<ResponsibleGaming> {
    let rg = await db.responsibleGaming.upsert({ where: { userId }, create: { userId }, update: {} });
    if (rg.pendingEffectiveAt && rg.pendingEffectiveAt <= new Date() && rg.pendingLimits) {
      const pending = rg.pendingLimits as Record<string, string | null>;
      const data: Prisma.ResponsibleGamingUpdateInput = { pendingLimits: Prisma.DbNull, pendingEffectiveAt: null };
      for (const key of LIMIT_KEYS) if (key in pending) data[key] = pending[key] === null ? null : BigInt(pending[key]!);
      rg = await db.responsibleGaming.update({ where: { userId }, data });
    }
    if (rg.selfExcludedUntil && rg.selfExcludedUntil <= new Date()) {
      rg = await db.responsibleGaming.update({ where: { userId }, data: { selfExcludedUntil: null } });
      await db.user.updateMany({ where: { id: userId, status: 'SELF_EXCLUDED' }, data: { status: 'ACTIVE' } });
    }
    return rg;
  }

  private assertNotBlocked(rg: ResponsibleGaming, what: string): void {
    const now = new Date();
    if (rg.selfExcludedUntil && rg.selfExcludedUntil > now) {
      throw AppError.forbidden('SELF_EXCLUDED', `You are self-excluded until ${rg.selfExcludedUntil.toUTCString()}. ${what} is unavailable.`);
    }
    if (rg.coolOffUntil && rg.coolOffUntil > now) {
      throw AppError.forbidden('COOLING_OFF', `You are on a break until ${rg.coolOffUntil.toUTCString()}. ${what} is unavailable.`);
    }
  }

  /** Called inside the bet transaction before the stake is debited. */
  async assertCanWager(tx: Prisma.TransactionClient, userId: string, stake: bigint): Promise<void> {
    const rg = await this.settings(userId, tx);
    this.assertNotBlocked(rg, 'Play');
    if (rg.dailyWagerLimit === null && rg.dailyLossLimit === null) return;
    const t = await this.ledger.todayTotals(tx, userId);
    const wagered = -(t.BET ?? 0n);
    if (rg.dailyWagerLimit !== null && wagered + stake > rg.dailyWagerLimit) {
      throw AppError.forbidden('WAGER_LIMIT', 'This bet would exceed your daily wager limit.');
    }
    const netLoss = -((t.BET ?? 0n) + (t.PAYOUT ?? 0n) + (t.REFUND ?? 0n));
    if (rg.dailyLossLimit !== null && netLoss + stake > rg.dailyLossLimit) {
      throw AppError.forbidden('LOSS_LIMIT', 'This bet could exceed your daily loss limit.');
    }
  }

  async assertCanDeposit(tx: Prisma.TransactionClient, userId: string, amount: bigint, depositedToday: bigint): Promise<void> {
    const rg = await this.settings(userId, tx);
    this.assertNotBlocked(rg, 'Adding demo credits');
    if (rg.dailyDepositLimit !== null && depositedToday + amount > rg.dailyDepositLimit) {
      throw AppError.forbidden('DEPOSIT_LIMIT', 'This top-up would exceed your daily demo deposit limit.');
    }
  }

  async dto(userId: string): Promise<RgDto> {
    const rg = await this.settings(userId);
    const t = await this.ledger.todayTotals(this.prisma.db, userId);
    const str = (v: bigint | null) => (v === null ? null : v.toString());
    return {
      dailyDepositLimit: str(rg.dailyDepositLimit),
      dailyLossLimit: str(rg.dailyLossLimit),
      dailyWagerLimit: str(rg.dailyWagerLimit),
      sessionReminderMinutes: rg.sessionReminderMinutes,
      pending:
        rg.pendingLimits && rg.pendingEffectiveAt
          ? { limits: rg.pendingLimits as Record<string, string | null>, effectiveAt: rg.pendingEffectiveAt.toISOString() }
          : null,
      coolOffUntil: toIso(rg.coolOffUntil && rg.coolOffUntil > new Date() ? rg.coolOffUntil : null),
      selfExcludedUntil: toIso(rg.selfExcludedUntil),
      today: {
        deposited: (t.DEMO_DEPOSIT ?? 0n).toString(),
        wagered: (-(t.BET ?? 0n)).toString(),
        netLoss: (-((t.BET ?? 0n) + (t.PAYOUT ?? 0n) + (t.REFUND ?? 0n))).toString(),
      },
    };
  }

  async setLimits(userId: string, input: z.output<typeof rgLimitsSchema>, ip: string): Promise<RgDto> {
    const current = await this.settings(userId);
    const immediate: Prisma.ResponsibleGamingUpdateInput = { sessionReminderMinutes: input.sessionReminderMinutes };
    const pending: Record<string, string | null> = {};
    for (const key of LIMIT_KEYS) {
      const next = input[key] === null ? null : parseCredits(input[key]);
      const prev = current[key];
      if (next === prev) continue;
      const tightening = next !== null && (prev === null || next < prev);
      if (tightening) immediate[key] = next;
      else pending[key] = next === null ? null : next.toString();
    }
    // Merge with any queued change; a limit tightened now cancels its queued loosening.
    const queued = { ...(current.pendingLimits as Record<string, string | null> | null) };
    for (const key of Object.keys(immediate)) delete queued[key];
    const merged = { ...queued, ...pending };
    const hasNewPending = Object.keys(pending).length > 0;
    const pendingData: Prisma.ResponsibleGamingUpdateInput =
      Object.keys(merged).length === 0
        ? { pendingLimits: Prisma.DbNull, pendingEffectiveAt: null }
        : {
            pendingLimits: merged,
            pendingEffectiveAt: hasNewPending ? new Date(Date.now() + COOLING_PERIOD_MS) : current.pendingEffectiveAt,
          };
    await this.prisma.db.responsibleGaming.update({ where: { userId }, data: { ...immediate, ...pendingData } });
    await this.audit.log({ actorId: userId, action: 'rg.limits_updated', targetType: 'user', targetId: userId, metadata: { immediate: Object.keys(immediate), pending }, ip });
    return this.dto(userId);
  }

  async coolOff(userId: string, hours: number, ip: string): Promise<RgDto> {
    const until = new Date(Date.now() + hours * 3600_000);
    const rg = await this.settings(userId);
    if (rg.coolOffUntil && rg.coolOffUntil > until) throw AppError.badRequest('ALREADY_LONGER', 'You already have a longer break in place.');
    await this.prisma.db.responsibleGaming.update({ where: { userId }, data: { coolOffUntil: until } });
    await this.audit.log({ actorId: userId, action: 'rg.cool_off', targetType: 'user', targetId: userId, metadata: { hours }, ip });
    return this.dto(userId);
  }

  async selfExclude(userId: string, months: number, ip: string): Promise<RgDto> {
    const until = new Date();
    until.setUTCMonth(until.getUTCMonth() + months);
    const rg = await this.settings(userId);
    if (rg.selfExcludedUntil && rg.selfExcludedUntil > until) {
      throw AppError.badRequest('ALREADY_LONGER', 'You are already excluded for longer.');
    }
    await this.prisma.db.$transaction([
      this.prisma.db.responsibleGaming.update({ where: { userId }, data: { selfExcludedUntil: until } }),
      this.prisma.db.user.update({ where: { id: userId }, data: { status: 'SELF_EXCLUDED' } }),
    ]);
    await this.audit.log({ actorId: userId, action: 'rg.self_excluded', targetType: 'user', targetId: userId, metadata: { months }, ip });
    return this.dto(userId);
  }
}
