import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import type { User } from '@stakeclone/database';
import {
  adminAdjustBalanceSchema,
  adminAuditQuerySchema,
  adminBannerSchema,
  adminEventsQuerySchema,
  adminGameConfigSchema,
  adminSetStatusSchema,
  adminSettleEventSchema,
  adminTransactionsQuerySchema,
  adminUserQuerySchema,
  type BannerDto,
  gameSlugSchema,
} from '@stakeclone/shared';
import type { z } from 'zod';
import { AdminOnly, CurrentUser } from '../auth/guards.js';
import { AuditService } from '../common/audit.service.js';
import { AppError } from '../common/errors.js';
import { type AppRequest, clientIp } from '../common/http.js';
import { PrismaService } from '../common/prisma.service.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { toBannerDto } from '../engagement/engagement.controller.js';
import { SportsService, toEventDto } from '../sports/sports.service.js';
import { AdminService } from './admin.service.js';

type Out<S extends z.ZodType> = z.output<S>;

@Controller('v1/admin')
@AdminOnly()
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly sports: SportsService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('overview')
  overview() {
    return this.admin.overview();
  }

  @Get('users')
  users(@Query(new ZodPipe(adminUserQuerySchema)) q: Out<typeof adminUserQuerySchema>) {
    return this.admin.users(q);
  }

  @Get('users/:id')
  user(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.user(id);
  }

  @Put('users/:id/status')
  setStatus(
    @CurrentUser() me: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(adminSetStatusSchema)) b: Out<typeof adminSetStatusSchema>,
    @Req() req: AppRequest,
  ) {
    return this.admin.setStatus(me, id, b.status, b.reason, clientIp(req));
  }

  @Post('users/:id/adjust-balance')
  @HttpCode(200)
  adjust(
    @CurrentUser() me: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(adminAdjustBalanceSchema)) b: Out<typeof adminAdjustBalanceSchema>,
    @Req() req: AppRequest,
  ) {
    return this.admin.adjustBalance(me, id, b.amount, b.reason, clientIp(req));
  }

  @Get('games')
  games() {
    return this.admin.gameConfigs();
  }

  @Put('games/:slug')
  setGame(
    @CurrentUser() me: User,
    @Param('slug', new ZodPipe(gameSlugSchema)) slug: Out<typeof gameSlugSchema>,
    @Body(new ZodPipe(adminGameConfigSchema)) b: Out<typeof adminGameConfigSchema>,
    @Req() req: AppRequest,
  ) {
    return this.admin.setGameConfig(me, slug, b, clientIp(req));
  }

  @Get('transactions')
  transactions(@Query(new ZodPipe(adminTransactionsQuerySchema)) q: Out<typeof adminTransactionsQuerySchema>) {
    return this.admin.transactions(q);
  }

  @Get('audit')
  auditLogs(@Query(new ZodPipe(adminAuditQuerySchema)) q: Out<typeof adminAuditQuerySchema>) {
    return this.admin.auditLogs(q);
  }

  // ---------------------------------------------------------------- banners

  @Get('banners')
  async banners(): Promise<BannerDto[]> {
    const rows = await this.prisma.db.promoBanner.findMany({ orderBy: { sortOrder: 'asc' } });
    return rows.map(toBannerDto);
  }

  @Post('banners')
  async createBanner(
    @CurrentUser() me: User,
    @Body(new ZodPipe(adminBannerSchema)) b: Out<typeof adminBannerSchema>,
    @Req() req: AppRequest,
  ): Promise<BannerDto> {
    const row = await this.prisma.db.promoBanner.create({ data: b });
    await this.audit.log({ actorId: me.id, action: 'admin.banner.create', targetType: 'banner', targetId: row.id, metadata: b, ip: clientIp(req) });
    return toBannerDto(row);
  }

  @Put('banners/:id')
  async updateBanner(
    @CurrentUser() me: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(adminBannerSchema)) b: Out<typeof adminBannerSchema>,
    @Req() req: AppRequest,
  ): Promise<BannerDto> {
    const exists = await this.prisma.db.promoBanner.findUnique({ where: { id } });
    if (!exists) throw AppError.notFound('Banner');
    const row = await this.prisma.db.promoBanner.update({ where: { id }, data: b });
    await this.audit.log({ actorId: me.id, action: 'admin.banner.update', targetType: 'banner', targetId: id, metadata: b, ip: clientIp(req) });
    return toBannerDto(row);
  }

  @Delete('banners/:id')
  @HttpCode(204)
  async deleteBanner(@CurrentUser() me: User, @Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest): Promise<void> {
    const { count } = await this.prisma.db.promoBanner.deleteMany({ where: { id } });
    if (count === 0) throw AppError.notFound('Banner');
    await this.audit.log({ actorId: me.id, action: 'admin.banner.delete', targetType: 'banner', targetId: id, ip: clientIp(req) });
  }

  // ---------------------------------------------------------------- sportsbook

  @Get('sports/events')
  async events(@Query(new ZodPipe(adminEventsQuerySchema)) q: Out<typeof adminEventsQuerySchema>) {
    const where = q.status ? { status: q.status } : {};
    const [total, rows] = await Promise.all([
      this.prisma.db.sportEvent.count({ where }),
      this.prisma.db.sportEvent.findMany({
        where,
        orderBy: { startsAt: q.status === 'FINISHED' || q.status === 'CANCELLED' ? 'desc' : 'asc' },
        skip: (q.page - 1) * 25,
        take: 25,
        include: {
          competition: { include: { sport: true } },
          markets: { orderBy: { sortOrder: 'asc' }, include: { selections: { orderBy: { id: 'asc' } } } },
        },
      }),
    ]);
    return { total, page: q.page, pageSize: 25, items: rows.map(toEventDto) };
  }

  @Post('sports/events/:id/settle')
  @HttpCode(204)
  async settle(
    @CurrentUser() me: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(adminSettleEventSchema)) b: Out<typeof adminSettleEventSchema>,
  ): Promise<void> {
    await this.sports.settleEvent(id, b.homeScore, b.awayScore, me.id);
  }

  @Post('sports/events/:id/cancel')
  @HttpCode(204)
  async cancel(@CurrentUser() me: User, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.sports.cancelEvent(id, me.id);
  }
}
