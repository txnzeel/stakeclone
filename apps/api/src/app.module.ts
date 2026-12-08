import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AccountController } from './account/account.controller.js';
import { AdminController } from './admin/admin.controller.js';
import { AdminService } from './admin/admin.service.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthService } from './auth/auth.service.js';
import { AdminGuard, AuthGuard } from './auth/guards.js';
import { SessionService } from './auth/session.service.js';
import { JobsService } from './bootstrap/jobs.service.js';
import { AuditModule } from './common/audit.service.js';
import { AllExceptionsFilter } from './common/exceptions.filter.js';
import { LoggingInterceptor } from './common/logging.interceptor.js';
import { OriginGuard } from './common/origin.guard.js';
import { PrismaModule } from './common/prisma.service.js';
import { RedisModule } from './common/redis.service.js';
import { AchievementsService } from './engagement/achievements.service.js';
import { EngagementController } from './engagement/engagement.controller.js';
import { NotificationsService } from './engagement/notifications.service.js';
import { CasinoService } from './games/casino.service.js';
import { FairnessService } from './games/fairness.service.js';
import { FairnessController, GamesController } from './games/games.controller.js';
import { RoundRunner } from './games/round-runner.service.js';
import { HealthModule } from './health/health.module.js';
import { RgService } from './rg/rg.service.js';
import { SportsController } from './sports/sports.controller.js';
import { SportsService } from './sports/sports.service.js';
import { LedgerService } from './wallet/ledger.service.js';
import { WalletController } from './wallet/wallet.controller.js';
import { WalletService } from './wallet/wallet.service.js';

@Module({
  imports: [PrismaModule, RedisModule, AuditModule, HealthModule],
  controllers: [
    AppController,
    AuthController,
    AccountController,
    WalletController,
    GamesController,
    FairnessController,
    SportsController,
    EngagementController,
    AdminController,
  ],
  providers: [
    AppService,
    SessionService,
    AuthService,
    AuthGuard,
    AdminGuard,
    LedgerService,
    WalletService,
    RgService,
    NotificationsService,
    AchievementsService,
    RoundRunner,
    CasinoService,
    FairnessService,
    SportsService,
    AdminService,
    JobsService,
    // Global: CSRF origin check on every state-changing request, request logging, uniform errors.
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
