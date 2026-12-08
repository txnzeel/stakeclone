import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import type { User } from '@stakeclone/database';
import {
  blackjackActionSchema,
  blackjackStartSchema,
  clientSeedSchema,
  crashStartSchema,
  diceBetSchema,
  fairnessVerifySchema,
  type FairnessDto,
  GAME_TYPE_BY_SLUG,
  type GameConfigDto,
  GAMES,
  limboBetSchema,
  minesRevealSchema,
  minesStartSchema,
  type Page,
  plinkoBetSchema,
  rouletteSpinSchema,
  roundsQuerySchema,
  type RoundSummaryDto,
  SLUG_BY_GAME_TYPE,
  slotsSpinSchema,
} from '@stakeclone/shared';
import type { z } from 'zod';
import { Authenticated, CurrentUser } from '../auth/guards.js';
import { AppError } from '../common/errors.js';
import { type AppRequest, clientIp } from '../common/http.js';
import { PrismaService } from '../common/prisma.service.js';
import { RedisService } from '../common/redis.service.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { CasinoService } from './casino.service.js';
import { FairnessService } from './fairness.service.js';
import { RoundRunner } from './round-runner.service.js';

type Out<S extends z.ZodType> = z.output<S>;

@Controller('v1/games')
export class GamesController {
  constructor(
    private readonly casino: CasinoService,
    private readonly runner: RoundRunner,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** 15 game actions per 5 seconds per user keeps scripted spamming in check. */
  private throttle(user: User) {
    return this.redis.rateLimit(`play:${user.id}`, 15, 5);
  }

  @Get()
  async list(): Promise<GameConfigDto[]> {
    return Promise.all(
      GAMES.map(async (g) => {
        const cfg = await this.runner.config(GAME_TYPE_BY_SLUG[g.slug]);
        return { game: cfg.game, slug: g.slug, enabled: cfg.enabled, minBet: cfg.minBet.toString(), maxBet: cfg.maxBet.toString() };
      }),
    );
  }

  /** Public feed of the latest settled rounds (usernames only). */
  @Get('recent')
  recent(): Promise<RoundSummaryDto[]> {
    return this.redis.cached('recent-rounds', 3, async () => {
      const rows = await this.prisma.db.gameRound.findMany({
        where: { status: { not: 'ACTIVE' } },
        orderBy: { settledAt: 'desc' },
        take: 20,
        include: { user: { select: { username: true } } },
      });
      return rows.map((r) => ({
        id: r.id,
        game: SLUG_BY_GAME_TYPE[r.game],
        username: r.user.username,
        status: r.status,
        betAmount: r.betAmount.toString(),
        payout: r.payout.toString(),
        multiplierBp: r.multiplierBp,
        createdAt: (r.settledAt ?? r.createdAt).toISOString(),
      }));
    });
  }

  @Get('history')
  @Authenticated()
  async history(
    @CurrentUser() user: User,
    @Query(new ZodPipe(roundsQuerySchema)) q: Out<typeof roundsQuerySchema>,
  ): Promise<Page<RoundSummaryDto>> {
    const rows = await this.prisma.db.gameRound.findMany({
      where: { userId: user.id, ...(q.game ? { game: GAME_TYPE_BY_SLUG[q.game] } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    const items = rows.slice(0, q.limit).map((r) => ({
      id: r.id,
      game: SLUG_BY_GAME_TYPE[r.game],
      status: r.status,
      betAmount: r.betAmount.toString(),
      payout: r.payout.toString(),
      multiplierBp: r.multiplierBp,
      createdAt: r.createdAt.toISOString(),
    }));
    return { items, nextCursor: rows.length > q.limit ? items[items.length - 1]!.id : null };
  }

  /** Full detail of one of the player's rounds; seeds are revealed only after rotation. */
  @Get('rounds/:id')
  @Authenticated()
  async round(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    const r = await this.prisma.db.gameRound.findFirst({ where: { id, userId: user.id }, include: { seed: true } });
    if (!r) throw AppError.notFound('Round');
    return {
      id: r.id,
      game: SLUG_BY_GAME_TYPE[r.game],
      status: r.status,
      betAmount: r.betAmount.toString(),
      payout: r.payout.toString(),
      multiplierBp: r.multiplierBp,
      params: r.params,
      outcome: r.status === 'ACTIVE' ? null : r.outcome,
      nonce: r.nonce,
      clientSeed: r.seed.clientSeed,
      serverSeedHash: r.seed.serverSeedHash,
      serverSeed: r.seed.active ? null : r.seed.serverSeed,
      createdAt: r.createdAt.toISOString(),
      settledAt: r.settledAt?.toISOString() ?? null,
    };
  }

  // ---------------------------------------------------------------- instant games

  @Post('dice')
  @HttpCode(200)
  @Authenticated()
  async dice(@CurrentUser() u: User, @Body(new ZodPipe(diceBetSchema)) b: Out<typeof diceBetSchema>) {
    await this.throttle(u);
    return this.casino.dice(u, b);
  }

  @Post('limbo')
  @HttpCode(200)
  @Authenticated()
  async limbo(@CurrentUser() u: User, @Body(new ZodPipe(limboBetSchema)) b: Out<typeof limboBetSchema>) {
    await this.throttle(u);
    return this.casino.limbo(u, b);
  }

  @Post('plinko')
  @HttpCode(200)
  @Authenticated()
  async plinko(@CurrentUser() u: User, @Body(new ZodPipe(plinkoBetSchema)) b: Out<typeof plinkoBetSchema>) {
    await this.throttle(u);
    return this.casino.plinko(u, b);
  }

  @Post('roulette')
  @HttpCode(200)
  @Authenticated()
  async roulette(@CurrentUser() u: User, @Body(new ZodPipe(rouletteSpinSchema)) b: Out<typeof rouletteSpinSchema>) {
    await this.throttle(u);
    return this.casino.roulette(u, b);
  }

  @Post('slots')
  @HttpCode(200)
  @Authenticated()
  async slots(@CurrentUser() u: User, @Body(new ZodPipe(slotsSpinSchema)) b: Out<typeof slotsSpinSchema>) {
    await this.throttle(u);
    return this.casino.slots(u, b);
  }

  // ---------------------------------------------------------------- mines

  @Get('mines/active')
  @Authenticated()
  minesActive(@CurrentUser() u: User) {
    return this.casino.active(u, 'MINES', this.casino.minesView);
  }

  @Post('mines/start')
  @HttpCode(200)
  @Authenticated()
  async minesStart(@CurrentUser() u: User, @Body(new ZodPipe(minesStartSchema)) b: Out<typeof minesStartSchema>) {
    await this.throttle(u);
    return this.casino.minesStart(u, b);
  }

  @Post('mines/reveal')
  @HttpCode(200)
  @Authenticated()
  async minesReveal(@CurrentUser() u: User, @Body(new ZodPipe(minesRevealSchema)) b: Out<typeof minesRevealSchema>) {
    await this.throttle(u);
    return this.casino.minesReveal(u, b.tile);
  }

  @Post('mines/cashout')
  @HttpCode(200)
  @Authenticated()
  minesCashout(@CurrentUser() u: User) {
    return this.casino.minesCashout(u);
  }

  // ---------------------------------------------------------------- blackjack

  @Get('blackjack/active')
  @Authenticated()
  blackjackActive(@CurrentUser() u: User) {
    return this.casino.active(u, 'BLACKJACK', this.casino.blackjackView);
  }

  @Post('blackjack/start')
  @HttpCode(200)
  @Authenticated()
  async blackjackStart(@CurrentUser() u: User, @Body(new ZodPipe(blackjackStartSchema)) b: Out<typeof blackjackStartSchema>) {
    await this.throttle(u);
    return this.casino.blackjackStart(u, b);
  }

  @Post('blackjack/action')
  @HttpCode(200)
  @Authenticated()
  async blackjackAction(@CurrentUser() u: User, @Body(new ZodPipe(blackjackActionSchema)) b: Out<typeof blackjackActionSchema>) {
    await this.throttle(u);
    return this.casino.blackjackAct(u, b.action);
  }

  // ---------------------------------------------------------------- crash

  @Get('crash/active')
  @Authenticated()
  crashActive(@CurrentUser() u: User) {
    return this.casino.crashActive(u);
  }

  @Post('crash/start')
  @HttpCode(200)
  @Authenticated()
  async crashStart(@CurrentUser() u: User, @Body(new ZodPipe(crashStartSchema)) b: Out<typeof crashStartSchema>) {
    await this.throttle(u);
    return this.casino.crashStart(u, b);
  }

  @Post('crash/cashout')
  @HttpCode(200)
  @Authenticated()
  crashCashout(@CurrentUser() u: User) {
    return this.casino.crashCashout(u);
  }
}

@Controller('v1/fairness')
export class FairnessController {
  constructor(
    private readonly fairness: FairnessService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @Authenticated()
  get(@CurrentUser() u: User): Promise<FairnessDto> {
    return this.fairness.get(u.id);
  }

  @Post('rotate')
  @HttpCode(200)
  @Authenticated()
  rotate(@CurrentUser() u: User, @Req() req: AppRequest): Promise<FairnessDto> {
    return this.fairness.rotate(u.id, undefined, clientIp(req));
  }

  /** Setting a new client seed also rotates the server seed, so old results can be verified. */
  @Put('client-seed')
  @Authenticated()
  clientSeed(
    @CurrentUser() u: User,
    @Body(new ZodPipe(clientSeedSchema)) b: Out<typeof clientSeedSchema>,
    @Req() req: AppRequest,
  ): Promise<FairnessDto> {
    return this.fairness.rotate(u.id, b.clientSeed, clientIp(req));
  }

  @Post('verify')
  @HttpCode(200)
  async verify(@Body(new ZodPipe(fairnessVerifySchema)) b: Out<typeof fairnessVerifySchema>, @Req() req: AppRequest) {
    await this.redis.rateLimit(`verify:${clientIp(req)}`, 60, 60);
    return this.fairness.verify(b);
  }
}
