import { Controller, Get, Query } from '@nestjs/common';
import type { PromoBanner } from '@stakeclone/database';
import { type BannerDto, type LeaderboardEntryDto, leaderboardQuerySchema, VIP_TIERS, vipProgress } from '@stakeclone/shared';
import type { z } from 'zod';
import { PrismaService } from '../common/prisma.service.js';
import { RedisService } from '../common/redis.service.js';
import { ZodPipe } from '../common/zod.pipe.js';

export const toBannerDto = (b: PromoBanner): BannerDto => ({
  id: b.id,
  title: b.title,
  subtitle: b.subtitle,
  ctaLabel: b.ctaLabel,
  ctaHref: b.ctaHref,
  accent: b.accent,
  active: b.active,
  sortOrder: b.sortOrder,
});

interface Row {
  username: string;
  value: bigint;
  wagered: bigint;
}

/** Public, read-only community data. Only usernames are exposed, never emails or ids. */
@Controller('v1')
export class EngagementController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get('banners')
  async banners(): Promise<BannerDto[]> {
    const now = new Date();
    const rows = await this.prisma.db.promoBanner.findMany({
      where: {
        active: true,
        AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
      },
      orderBy: { sortOrder: 'asc' },
      take: 6,
    });
    return rows.map(toBannerDto);
  }

  @Get('vip/tiers')
  tiers() {
    return VIP_TIERS.map((t) => ({ key: t.key, name: t.name, minWagered: t.threshold.toString(), dailyTopUpCap: t.dailyTopUpCap.toString(), perks: t.perks }));
  }

  @Get('leaderboard')
  leaderboard(@Query(new ZodPipe(leaderboardQuerySchema)) q: z.output<typeof leaderboardQuerySchema>): Promise<LeaderboardEntryDto[]> {
    return this.redis.cached(`leaderboard:${q.metric}:${q.period}`, 30, async () => {
      const rows = q.period === 'all' ? await this.allTime(q.metric) : await this.lastWeek(q.metric);
      return rows.map((r, i) => ({
        rank: i + 1,
        username: r.username,
        value: r.value.toString(),
        vipName: vipProgress(r.wagered).tier.name,
      }));
    });
  }

  private allTime(metric: 'wagered' | 'profit' | 'multiplier'): Promise<Row[]> {
    switch (metric) {
      case 'wagered':
        return this.prisma.db.$queryRaw<Row[]>`
          SELECT u.username, s."totalWagered" AS value, s."totalWagered" AS wagered
          FROM "UserStats" s JOIN "User" u ON u.id = s."userId"
          WHERE s."totalWagered" > 0 AND u.status = 'ACTIVE'
          ORDER BY value DESC LIMIT 25`;
      case 'profit':
        return this.prisma.db.$queryRaw<Row[]>`
          SELECT u.username, (s."totalPayout" - s."totalWagered") AS value, s."totalWagered" AS wagered
          FROM "UserStats" s JOIN "User" u ON u.id = s."userId"
          WHERE s."betsCount" > 0 AND u.status = 'ACTIVE'
          ORDER BY value DESC LIMIT 25`;
      case 'multiplier':
        return this.prisma.db.$queryRaw<Row[]>`
          SELECT u.username, s."highestMultiplierBp"::bigint AS value, s."totalWagered" AS wagered
          FROM "UserStats" s JOIN "User" u ON u.id = s."userId"
          WHERE s."highestMultiplierBp" > 0 AND u.status = 'ACTIVE'
          ORDER BY value DESC LIMIT 25`;
    }
  }

  private lastWeek(metric: 'wagered' | 'profit' | 'multiplier'): Promise<Row[]> {
    const since = new Date(Date.now() - 7 * 86_400_000);
    switch (metric) {
      case 'wagered':
        return this.prisma.db.$queryRaw<Row[]>`
          SELECT u.username, SUM(r."betAmount")::bigint AS value, MAX(s."totalWagered") AS wagered
          FROM "GameRound" r JOIN "User" u ON u.id = r."userId" JOIN "UserStats" s ON s."userId" = u.id
          WHERE r.status <> 'ACTIVE' AND r."createdAt" >= ${since} AND u.status = 'ACTIVE'
          GROUP BY u.username ORDER BY value DESC LIMIT 25`;
      case 'profit':
        return this.prisma.db.$queryRaw<Row[]>`
          SELECT u.username, SUM(r.payout - r."betAmount")::bigint AS value, MAX(s."totalWagered") AS wagered
          FROM "GameRound" r JOIN "User" u ON u.id = r."userId" JOIN "UserStats" s ON s."userId" = u.id
          WHERE r.status <> 'ACTIVE' AND r."createdAt" >= ${since} AND u.status = 'ACTIVE'
          GROUP BY u.username ORDER BY value DESC LIMIT 25`;
      case 'multiplier':
        return this.prisma.db.$queryRaw<Row[]>`
          SELECT u.username, MAX(r."multiplierBp")::bigint AS value, MAX(s."totalWagered") AS wagered
          FROM "GameRound" r JOIN "User" u ON u.id = r."userId" JOIN "UserStats" s ON s."userId" = u.id
          WHERE r.status = 'WON' AND r."createdAt" >= ${since} AND u.status = 'ACTIVE'
          GROUP BY u.username ORDER BY value DESC LIMIT 25`;
    }
  }
}
