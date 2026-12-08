import { Controller, Get, HttpCode, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { HealthReport } from '@stakeclone/shared';
import { HealthService } from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** Liveness: the API process is up. Never touches dependencies. */
  @Get('live')
  @HttpCode(HttpStatus.OK)
  live(): HealthReport {
    return { service: 'api', status: 'ok', timestamp: new Date().toISOString(), checks: {} };
  }

  /** Readiness: PostgreSQL and Redis. Returns 503 when any dependency is down. */
  @Get()
  async ready(@Res({ passthrough: true }) res: Response): Promise<HealthReport> {
    const report = await this.health.check();
    res.status(report.status === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return report;
  }
}
