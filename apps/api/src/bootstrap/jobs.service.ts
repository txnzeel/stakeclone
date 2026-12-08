import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { GAMES, GAME_TYPE_BY_SLUG } from '@stakeclone/shared';
import { SessionService } from '../auth/session.service.js';
import { PrismaService } from '../common/prisma.service.js';
import { RedisService } from '../common/redis.service.js';
import { CasinoService } from '../games/casino.service.js';
import { SportsService } from '../sports/sports.service.js';

const DEFAULT_BANNERS = [
  {
    title: 'Eight original games, zero real money',
    subtitle: 'Every round is provably fair and paid in play-money demo credits.',
    ctaLabel: 'Open the casino',
    ctaHref: '/casino',
    accent: 'emerald',
    sortOrder: 0,
  },
  {
    title: 'Mock sportsbook is live',
    subtitle: 'Fictional leagues, simulated results. Build a multi and watch it settle.',
    ctaLabel: 'Browse sports',
    ctaHref: '/sports',
    accent: 'teal',
    sortOrder: 1,
  },
  {
    title: 'Play on your terms',
    subtitle: 'Set daily limits, take a cool-off, or self-exclude from Responsible Gaming.',
    ctaLabel: 'Set limits',
    ctaHref: '/account/responsible-gaming',
    accent: 'lime',
    sortOrder: 2,
  },
];

/**
 * Seeds reference data on boot and runs light periodic jobs. Each job takes a short Redis lock so
 * several API instances do not run it at once.
 */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Jobs');
  private timers: NodeJS.Timeout[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly sports: SportsService,
    private readonly casino: CasinoService,
    private readonly sessions: SessionService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.DISABLE_JOBS === '1') return;
    try {
      await this.seed();
    } catch (err) {
      this.logger.error(`seeding failed: ${(err as Error).message}`);
    }
    this.every('sports-tick', 20_000, () => this.sports.tick());
    this.every('crash-sweep', 10_000, async () => {
      const n = await this.casino.sweepCrash();
      if (n) this.logger.log(`settled ${n} crash round(s)`);
    });
    this.every('session-purge', 3_600_000, async () => {
      await this.sessions.purgeExpired();
    });
  }

  onModuleDestroy(): void {
    for (const t of this.timers) clearInterval(t);
  }

  private async seed(): Promise<void> {
    for (const g of GAMES) {
      const game = GAME_TYPE_BY_SLUG[g.slug];
      await this.prisma.db.gameConfig.upsert({ where: { game }, create: { game }, update: {} });
    }
    if ((await this.prisma.db.promoBanner.count()) === 0) {
      await this.prisma.db.promoBanner.createMany({ data: DEFAULT_BANNERS });
    }
    await this.sports.seedCatalogue();
    await this.sports.tick();
  }

  private every(name: string, ms: number, fn: () => Promise<void>): void {
    const run = async () => {
      if (!(await this.redis.tryLock(`job:${name}`, Math.max(1, Math.floor(ms / 1000) - 1)))) return;
      try {
        await fn();
      } catch (err) {
        this.logger.error(`${name} failed: ${(err as Error).message}`);
      }
    };
    const t = setInterval(() => void run(), ms);
    t.unref();
    this.timers.push(t);
  }
}
