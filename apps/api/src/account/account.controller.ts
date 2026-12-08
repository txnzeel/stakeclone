import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Req } from '@nestjs/common';
import type { User } from '@stakeclone/database';
import {
  type AchievementDto,
  changePasswordSchema,
  type MeDto,
  type NotificationDto,
  rgCoolOffSchema,
  type RgDto,
  rgLimitsSchema,
  rgSelfExcludeSchema,
  type StatsDto,
  updateProfileSchema,
} from '@stakeclone/shared';
import type { z } from 'zod';
import { AuthService } from '../auth/auth.service.js';
import { Authenticated, CurrentUser } from '../auth/guards.js';
import { SessionService } from '../auth/session.service.js';
import { type AppRequest, clientIp } from '../common/http.js';
import { PrismaService } from '../common/prisma.service.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { AchievementsService } from '../engagement/achievements.service.js';
import { NotificationsService } from '../engagement/notifications.service.js';
import { RgService } from '../rg/rg.service.js';

@Controller('v1/account')
@Authenticated()
export class AccountController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
    private readonly rg: RgService,
    private readonly achievements: AchievementsService,
    private readonly notifications: NotificationsService,
  ) {}

  @Patch('profile')
  async profile(
    @CurrentUser() user: User,
    @Body(new ZodPipe(updateProfileSchema)) body: z.output<typeof updateProfileSchema>,
    @Req() req: AppRequest,
  ): Promise<MeDto> {
    return this.auth.me(await this.auth.updateUsername(user, body.username, clientIp(req)));
  }

  @Post('password')
  @HttpCode(204)
  async password(
    @CurrentUser() user: User,
    @Body(new ZodPipe(changePasswordSchema)) body: z.output<typeof changePasswordSchema>,
    @Req() req: AppRequest,
  ): Promise<void> {
    await this.auth.changePassword(user, body.currentPassword, body.newPassword, clientIp(req));
    // Sign out every other device after a password change.
    await this.sessions.revokeAll(user.id, req.sessionId);
  }

  @Get('sessions')
  async listSessions(@CurrentUser() user: User, @Req() req: AppRequest) {
    const rows = await this.prisma.db.session.findMany({ where: { userId: user.id }, orderBy: { lastSeenAt: 'desc' } });
    return rows.map((s) => ({
      id: s.id,
      current: s.id === req.sessionId,
      userAgent: s.userAgent,
      ip: s.ip,
      createdAt: s.createdAt.toISOString(),
      lastSeenAt: s.lastSeenAt.toISOString(),
    }));
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeSession(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.prisma.db.session.deleteMany({ where: { id, userId: user.id } });
  }

  @Get('stats')
  async stats(@CurrentUser() user: User): Promise<StatsDto> {
    const [s, byGame] = await Promise.all([
      this.prisma.db.userStats.findUnique({ where: { userId: user.id } }),
      this.prisma.db.gameRound.groupBy({
        by: ['game'],
        where: { userId: user.id, status: { not: 'ACTIVE' } },
        _count: { _all: true },
        _sum: { betAmount: true, payout: true },
      }),
    ]);
    const wagered = s?.totalWagered ?? 0n;
    const payout = s?.totalPayout ?? 0n;
    return {
      totalWagered: wagered.toString(),
      totalPayout: payout.toString(),
      netProfit: (payout - wagered).toString(),
      betsCount: s?.betsCount ?? 0,
      winsCount: s?.winsCount ?? 0,
      biggestWin: (s?.biggestWin ?? 0n).toString(),
      highestMultiplierBp: s?.highestMultiplierBp ?? 0,
      byGame: byGame.map((g) => ({
        game: g.game,
        rounds: g._count._all,
        wagered: (g._sum.betAmount ?? 0n).toString(),
        payout: (g._sum.payout ?? 0n).toString(),
      })),
    };
  }

  @Get('achievements')
  listAchievements(@CurrentUser() user: User): Promise<AchievementDto[]> {
    return this.achievements.list(user.id);
  }

  @Get('notifications')
  listNotifications(@CurrentUser() user: User): Promise<NotificationDto[]> {
    return this.notifications.list(user.id);
  }

  @Post('notifications/read')
  @HttpCode(204)
  async readAll(@CurrentUser() user: User): Promise<void> {
    await this.notifications.markRead(user.id);
  }

  @Post('notifications/:id/read')
  @HttpCode(204)
  async readOne(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.notifications.markRead(user.id, id);
  }

  @Get('responsible-gaming')
  rgGet(@CurrentUser() user: User): Promise<RgDto> {
    return this.rg.dto(user.id);
  }

  @Put('responsible-gaming/limits')
  async rgLimits(
    @CurrentUser() user: User,
    @Body(new ZodPipe(rgLimitsSchema)) body: z.output<typeof rgLimitsSchema>,
    @Req() req: AppRequest,
  ): Promise<RgDto> {
    const dto = await this.rg.setLimits(user.id, body, clientIp(req));
    if (body.dailyDepositLimit || body.dailyLossLimit || body.dailyWagerLimit) {
      await this.achievements.safeUnlock(user.id, ['set_limits']);
    }
    return dto;
  }

  @Post('responsible-gaming/cool-off')
  @HttpCode(200)
  rgCoolOff(
    @CurrentUser() user: User,
    @Body(new ZodPipe(rgCoolOffSchema)) body: z.output<typeof rgCoolOffSchema>,
    @Req() req: AppRequest,
  ): Promise<RgDto> {
    return this.rg.coolOff(user.id, body.hours, clientIp(req));
  }

  @Post('responsible-gaming/self-exclude')
  @HttpCode(200)
  rgSelfExclude(
    @CurrentUser() user: User,
    @Body(new ZodPipe(rgSelfExcludeSchema)) body: z.output<typeof rgSelfExcludeSchema>,
    @Req() req: AppRequest,
  ): Promise<RgDto> {
    return this.rg.selfExclude(user.id, body.months, clientIp(req));
  }
}
