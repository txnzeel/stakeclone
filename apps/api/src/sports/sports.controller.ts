import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import type { User } from '@stakeclone/database';
import {
  placeSportsBetSchema,
  type SportDto,
  type SportEventDto,
  sportsBetsQuerySchema,
  type SportsBetDto,
  sportsEventsQuerySchema,
} from '@stakeclone/shared';
import type { z } from 'zod';
import { Authenticated, CurrentUser } from '../auth/guards.js';
import { type AppRequest, clientIp } from '../common/http.js';
import { RedisService } from '../common/redis.service.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { SportsService } from './sports.service.js';

@Controller('v1/sports')
export class SportsController {
  constructor(
    private readonly sports: SportsService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  list(): Promise<SportDto[]> {
    return this.sports.sports();
  }

  @Get('events')
  events(@Query(new ZodPipe(sportsEventsQuerySchema)) q: z.output<typeof sportsEventsQuerySchema>): Promise<SportEventDto[]> {
    return this.sports.events(q);
  }

  @Get('events/:id')
  event(@Param('id', ParseUUIDPipe) id: string): Promise<SportEventDto> {
    return this.sports.event(id);
  }

  @Post('bets')
  @HttpCode(200)
  @Authenticated()
  async place(
    @CurrentUser() user: User,
    @Body(new ZodPipe(placeSportsBetSchema)) body: z.output<typeof placeSportsBetSchema>,
    @Req() req: AppRequest,
  ): Promise<{ bet: SportsBetDto; balance: string }> {
    await this.redis.rateLimit(`sportsbet:${user.id}`, 10, 10);
    return this.sports.placeBet(user, body.stake, body.selectionIds, clientIp(req));
  }

  @Get('bets')
  @Authenticated()
  bets(
    @CurrentUser() user: User,
    @Query(new ZodPipe(sportsBetsQuerySchema)) q: z.output<typeof sportsBetsQuerySchema>,
  ): Promise<SportsBetDto[]> {
    return this.sports.bets(user.id, q.status);
  }
}
