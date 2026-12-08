import { Injectable } from '@nestjs/common';
import type { AccountStatus, GameType, LedgerType, Prisma, User } from '@stakeclone/database';
import { GAMES, GAME_TYPE_BY_SLUG, parseCredits, SLUG_BY_GAME_TYPE } from '@stakeclone/shared';
import { toUserDto } from '../auth/auth.service.js';
import { SessionService } from '../auth/session.service.js';
import { AppError } from '../common/errors.js';
import { AuditService } from '../common/audit.service.js';
import { PrismaService } from '../common/prisma.service.js';
import { NotificationsService } from '../engagement/notifications.service.js';
import { RoundRunner } from '../games/round-runner.service.js';
import { toLedgerDto } from '../wallet/wallet.service.js';
import { LedgerService } from '../wallet/ledger.service.js';

const PAGE_SIZE = 25;

const parseSigned = (s: string): bigint => (s.startsWith('-') ? -parseCredits(s.slice(1)) : parseCredits(s));

/** Back-office operations. Every mutating action is audited; access is enforced by AdminGuard. */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly notifications: NotificationsService,
    private readonly runner: RoundRunner,
  ) {}

  async overview() {
    const dayAgo = new Date(Date.now() - 86_400_000);
    const weekAgo = new Date(Date.now() - 7 * 86_400_000);
    const db = this.prisma.db;
    const [users, active24h, signups7d, rounds24h, byGame, sportsOpen, sports24h, signupsByDay, statusCounts] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { lastLoginAt: { gte: dayAgo } } }),
      db.user.count({ where: { createdAt: { gte: weekAgo } } }),
      db.gameRound.aggregate({
        where: { status: { not: 'ACTIVE' }, settledAt: { gte: dayAgo } },
        _count: { _all: true },
        _sum: { betAmount: true, payout: true },
      }),
      db.gameRound.groupBy({
        by: ['game'],
        where: { status: { not: 'ACTIVE' }, settledAt: { gte: weekAgo } },
        _count: { _all: true },
        _sum: { betAmount: true, payout: true },
      }),
      db.sportsBet.count({ where: { status: 'OPEN' } }),
      db.sportsBet.aggregate({ where: { createdAt: { gte: dayAgo } }, _count: { _all: true }, _sum: { stake: true } }),
      db.$queryRaw<{ day: Date; count: bigint }[]>`
        SELECT date_trunc('day', "createdAt") AS day, COUNT(*)::bigint AS count
        FROM "User" WHERE "createdAt" >= ${weekAgo} GROUP BY 1 ORDER BY 1`,
      db.user.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    const wagered = rounds24h._sum.betAmount ?? 0n;
    const paid = rounds24h._sum.payout ?? 0n;
    return {
      users,
      active24h,
      signups7d,
      usersByStatus: Object.fromEntries(statusCounts.map((s) => [s.status, s._count._all])),
      casino24h: { rounds: rounds24h._count._all, wagered: wagered.toString(), payout: paid.toString(), houseNet: (wagered - paid).toString() },
      sports24h: { bets: sports24h._count._all, staked: (sports24h._sum.stake ?? 0n).toString(), open: sportsOpen },
      byGame7d: GAMES.map((g) => {
        const row = byGame.find((b) => b.game === GAME_TYPE_BY_SLUG[g.slug]);
        const w = row?._sum.betAmount ?? 0n;
        const p = row?._sum.payout ?? 0n;
        return { slug: g.slug, name: g.name, rounds: row?._count._all ?? 0, wagered: w.toString(), payout: p.toString(), rtpBp: w > 0n ? Number((p * 10_000n) / w) : null };
      }),
      signupsByDay: signupsByDay.map((d) => ({ day: d.day.toISOString().slice(0, 10), count: Number(d.count) })),
    };
  }

  async users(q: { q?: string; status?: AccountStatus; page: number }) {
    const where: Prisma.UserWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q
        ? { OR: [{ email: { contains: q.q, mode: 'insensitive' } }, { username: { contains: q.q, mode: 'insensitive' } }] }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.db.user.count({ where }),
      this.prisma.db.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { wallet: true, stats: true },
      }),
    ]);
    return {
      total,
      page: q.page,
      pageSize: PAGE_SIZE,
      items: rows.map((u) => ({
        ...toUserDto(u),
        balance: (u.wallet?.balance ?? 0n).toString(),
        totalWagered: (u.stats?.totalWagered ?? 0n).toString(),
        lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      })),
    };
  }

  async user(id: string) {
    const u = await this.prisma.db.user.findUnique({
      where: { id },
      include: { wallet: true, stats: true, responsibleGaming: true, _count: { select: { sessions: true, rounds: true, bets: true } } },
    });
    if (!u) throw AppError.notFound('User');
    const [ledger, audit] = await Promise.all([
      this.prisma.db.ledgerEntry.findMany({ where: { userId: id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      this.prisma.db.auditLog.findMany({ where: { OR: [{ actorId: id }, { targetId: id }] }, orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);
    const rg = u.responsibleGaming;
    return {
      ...toUserDto(u),
      dateOfBirth: u.dateOfBirth.toISOString().slice(0, 10),
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      balance: (u.wallet?.balance ?? 0n).toString(),
      stats: {
        totalWagered: (u.stats?.totalWagered ?? 0n).toString(),
        totalPayout: (u.stats?.totalPayout ?? 0n).toString(),
        betsCount: u.stats?.betsCount ?? 0,
      },
      counts: { sessions: u._count.sessions, rounds: u._count.rounds, sportsBets: u._count.bets },
      responsibleGaming: {
        coolOffUntil: rg?.coolOffUntil?.toISOString() ?? null,
        selfExcludedUntil: rg?.selfExcludedUntil?.toISOString() ?? null,
        dailyLossLimit: rg?.dailyLossLimit?.toString() ?? null,
        dailyWagerLimit: rg?.dailyWagerLimit?.toString() ?? null,
        dailyDepositLimit: rg?.dailyDepositLimit?.toString() ?? null,
      },
      ledger: ledger.map(toLedgerDto),
      audit: audit.map((a) => this.auditDto(a)),
    };
  }

  async setStatus(admin: User, id: string, status: 'ACTIVE' | 'SUSPENDED' | 'CLOSED', reason: string, ip?: string) {
    if (id === admin.id) throw AppError.badRequest('SELF_ACTION', 'You cannot change your own account status');
    await this.prisma.db.$transaction(async (tx) => {
      const u = await tx.user.findUnique({ where: { id } });
      if (!u) throw AppError.notFound('User');
      // Self-exclusion is the player's own protection: staff cannot lift it early.
      if (u.status === 'SELF_EXCLUDED') throw AppError.conflict('SELF_EXCLUDED', 'Self-exclusion cannot be overridden by staff');
      await tx.user.update({ where: { id }, data: { status } });
      await this.audit.log(
        { actorId: admin.id, action: 'admin.user.status', targetType: 'user', targetId: id, metadata: { from: u.status, to: status, reason }, ip },
        tx,
      );
    });
    if (status !== 'ACTIVE') await this.sessions.revokeAll(id);
    return this.user(id);
  }

  async adjustBalance(admin: User, id: string, amountInput: string, reason: string, ip?: string) {
    const amount = parseSigned(amountInput);
    if (amount === 0n) throw AppError.badRequest('ZERO', 'Amount must not be zero', { amount: 'Must not be zero' });
    await this.prisma.db.$transaction(async (tx) => {
      const u = await tx.user.findUnique({ where: { id } });
      if (!u) throw AppError.notFound('User');
      const balance = await this.ledger.apply(tx, {
        userId: id,
        amount,
        type: 'ADMIN_ADJUSTMENT',
        description: `Demo balance adjustment: ${reason}`,
        referenceType: 'admin',
        referenceId: admin.id,
      });
      await this.audit.log(
        {
          actorId: admin.id,
          action: 'admin.user.adjust_balance',
          targetType: 'user',
          targetId: id,
          metadata: { amount: amount.toString(), balanceAfter: balance.toString(), reason },
          ip,
        },
        tx,
      );
      await this.notifications.notify(
        id,
        { kind: 'wallet', title: 'Demo balance adjusted', body: `An administrator adjusted your demo balance. Reason: ${reason}`, href: '/wallet' },
        tx,
      );
    });
    return this.user(id);
  }

  async gameConfigs() {
    return Promise.all(
      GAMES.map(async (g) => {
        const cfg = await this.prisma.db.gameConfig.upsert({ where: { game: GAME_TYPE_BY_SLUG[g.slug] }, create: { game: GAME_TYPE_BY_SLUG[g.slug] }, update: {} });
        return { game: cfg.game, slug: g.slug, name: g.name, enabled: cfg.enabled, minBet: cfg.minBet.toString(), maxBet: cfg.maxBet.toString() };
      }),
    );
  }

  async setGameConfig(admin: User, slug: string, body: { enabled: boolean; minBet: string; maxBet: string }, ip?: string) {
    const game = (GAME_TYPE_BY_SLUG as Record<string, GameType | undefined>)[slug];
    if (!game) throw AppError.notFound('Game');
    const minBet = parseCredits(body.minBet);
    const maxBet = parseCredits(body.maxBet);
    if (minBet < 1n || maxBet < minBet) throw AppError.badRequest('RANGE', 'Max bet must be at least the min bet', { maxBet: 'Must be ≥ min bet' });
    const before = await this.prisma.db.gameConfig.findUnique({ where: { game } });
    await this.prisma.db.gameConfig.upsert({ where: { game }, create: { game, enabled: body.enabled, minBet, maxBet }, update: { enabled: body.enabled, minBet, maxBet } });
    await this.audit.log({
      actorId: admin.id,
      action: 'admin.game.config',
      targetType: 'game',
      targetId: SLUG_BY_GAME_TYPE[game],
      metadata: {
        before: before ? { enabled: before.enabled, minBet: before.minBet.toString(), maxBet: before.maxBet.toString() } : null,
        after: { enabled: body.enabled, minBet: minBet.toString(), maxBet: maxBet.toString() },
      },
      ip,
    });
    this.runner.invalidateConfig();
    return this.gameConfigs();
  }

  async transactions(q: { type?: LedgerType; userId?: string; minAbs?: string; page: number }) {
    const where: Prisma.LedgerEntryWhereInput = {
      ...(q.type ? { type: q.type } : {}),
      ...(q.userId ? { userId: q.userId } : {}),
      ...(q.minAbs
        ? { OR: [{ amount: { gte: parseCredits(q.minAbs) } }, { amount: { lte: -parseCredits(q.minAbs) } }] }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.db.ledgerEntry.count({ where }),
      this.prisma.db.ledgerEntry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { user: { select: { username: true } } },
      }),
    ]);
    return { total, page: q.page, pageSize: PAGE_SIZE, items: rows.map((e) => ({ ...toLedgerDto(e), userId: e.userId, username: e.user.username })) };
  }

  async auditLogs(q: { action?: string; page: number }) {
    const where: Prisma.AuditLogWhereInput = q.action ? { action: { startsWith: q.action } } : {};
    const [total, rows] = await Promise.all([
      this.prisma.db.auditLog.count({ where }),
      this.prisma.db.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { actor: { select: { username: true } } },
      }),
    ]);
    return { total, page: q.page, pageSize: PAGE_SIZE, items: rows.map((a) => ({ ...this.auditDto(a), actorUsername: a.actor?.username ?? null })) };
  }

  private auditDto(a: { id: string; actorId: string | null; action: string; targetType: string | null; targetId: string | null; metadata: Prisma.JsonValue; ip: string | null; createdAt: Date }) {
    return {
      id: a.id,
      actorId: a.actorId,
      action: a.action,
      targetType: a.targetType,
      targetId: a.targetId,
      metadata: a.metadata,
      ip: a.ip,
      createdAt: a.createdAt.toISOString(),
    };
  }
}
