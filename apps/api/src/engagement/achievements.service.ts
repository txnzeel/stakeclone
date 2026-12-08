import { Injectable, Logger } from '@nestjs/common';
import { ACHIEVEMENTS, type AchievementDto, vipProgress } from '@stakeclone/shared';
import { PrismaService } from '../common/prisma.service.js';
import { NotificationsService } from './notifications.service.js';

export interface RoundEvent {
  userId: string;
  game: string;
  betAmount: bigint;
  payout: bigint;
  multiplierBp: number;
  extra?: { minesRevealed?: number; blackjack?: boolean };
  /** Lifetime wagered before this round, to detect VIP tier changes. */
  wageredBefore: bigint;
}

/**
 * Evaluates achievement and VIP rules after events. Runs outside the money transaction: a failure
 * here must never undo a settled bet, so errors are logged and swallowed.
 */
@Injectable()
export class AchievementsService {
  private readonly logger = new Logger('Achievements');
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(userId: string): Promise<AchievementDto[]> {
    const unlocked = await this.prisma.db.userAchievement.findMany({ where: { userId } });
    const at = new Map(unlocked.map((u) => [u.code, u.unlockedAt.toISOString()]));
    return ACHIEVEMENTS.map((a) => ({ ...a, unlockedAt: at.get(a.code) ?? null }));
  }

  async unlock(userId: string, codes: string[]): Promise<void> {
    if (codes.length === 0) return;
    const existing = await this.prisma.db.userAchievement.findMany({
      where: { userId, code: { in: codes } },
      select: { code: true },
    });
    const fresh = codes.filter((c) => !existing.some((e) => e.code === c));
    for (const code of fresh) {
      const def = ACHIEVEMENTS.find((a) => a.code === code);
      if (!def) continue;
      const created = await this.prisma.db.userAchievement
        .create({ data: { userId, code } })
        .then(() => true)
        .catch(() => false); // lost a race with a concurrent unlock
      if (created) {
        await this.notifications.notify(userId, {
          kind: 'achievement',
          title: `Achievement unlocked: ${def.name}`,
          body: def.description,
          href: '/account/achievements',
        });
      }
    }
  }

  async onRoundSettled(e: RoundEvent): Promise<void> {
    try {
      const stats = await this.prisma.db.userStats.findUnique({ where: { userId: e.userId } });
      const codes = ['first_bet'];
      const won = e.payout > e.betAmount;
      if (won) codes.push('first_win');
      if ((stats?.betsCount ?? 0) >= 100) codes.push('bets_100');
      if ((stats?.betsCount ?? 0) >= 1000) codes.push('bets_1000');
      if (won && e.multiplierBp >= 100_000) codes.push('multi_10x');
      if (won && e.multiplierBp >= 1_000_000) codes.push('multi_100x');
      if ((e.extra?.minesRevealed ?? 0) >= 10) codes.push('mines_10');
      if (e.extra?.blackjack) codes.push('blackjack');
      const games = await this.prisma.db.gameRound.groupBy({ by: ['game'], where: { userId: e.userId } });
      if (games.length >= 8) codes.push('all_games');
      await this.unlock(e.userId, codes);
      if (stats) await this.checkVip(e.userId, e.wageredBefore, stats.totalWagered);
    } catch (err) {
      this.logger.error(`achievement evaluation failed: ${(err as Error).message}`);
    }
  }

  async checkVip(userId: string, before: bigint, after: bigint): Promise<void> {
    const a = vipProgress(before).tier;
    const b = vipProgress(after).tier;
    if (a.key !== b.key) {
      await this.notifications.notify(userId, {
        kind: 'vip',
        title: `Welcome to ${b.name}`,
        body: `You reached the ${b.name} VIP tier. ${b.perks.join(' · ')}`,
        href: '/vip',
      });
    }
  }

  async safeUnlock(userId: string, codes: string[]): Promise<void> {
    await this.unlock(userId, codes).catch((err) => this.logger.error((err as Error).message));
  }
}
