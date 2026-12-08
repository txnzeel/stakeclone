import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import type { User } from '@stakeclone/database';
import {
  demoTransferSchema,
  type LedgerEntryDto,
  ledgerQuerySchema,
  type Page,
  parseCredits,
  type WalletSummaryDto,
} from '@stakeclone/shared';
import type { z } from 'zod';
import { RedisService } from '../common/redis.service.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { Authenticated, CurrentUser } from '../auth/guards.js';
import { WalletService } from './wallet.service.js';

@Controller('v1/wallet')
@Authenticated()
export class WalletController {
  constructor(
    private readonly wallet: WalletService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  summary(@CurrentUser() user: User): Promise<WalletSummaryDto> {
    return this.wallet.summary(user.id);
  }

  @Post('deposit')
  @HttpCode(200)
  async deposit(
    @CurrentUser() user: User,
    @Body(new ZodPipe(demoTransferSchema)) body: z.output<typeof demoTransferSchema>,
  ): Promise<WalletSummaryDto> {
    await this.redis.rateLimit(`wallet:${user.id}`, 20, 60);
    return this.wallet.demoDeposit(user, parseCredits(body.amount));
  }

  @Post('withdraw')
  @HttpCode(200)
  async withdraw(
    @CurrentUser() user: User,
    @Body(new ZodPipe(demoTransferSchema)) body: z.output<typeof demoTransferSchema>,
  ): Promise<WalletSummaryDto> {
    await this.redis.rateLimit(`wallet:${user.id}`, 20, 60);
    return this.wallet.demoWithdraw(user, parseCredits(body.amount));
  }

  @Get('transactions')
  history(
    @CurrentUser() user: User,
    @Query(new ZodPipe(ledgerQuerySchema)) q: z.output<typeof ledgerQuerySchema>,
  ): Promise<Page<LedgerEntryDto>> {
    return this.wallet.history(user.id, q);
  }
}
