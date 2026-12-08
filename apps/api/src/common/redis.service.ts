import { Global, Injectable, Logger, Module, type OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppError } from './errors.js';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger('Redis');
  readonly client = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: 2,
    lazyConnect: false,
  });

  constructor() {
    this.client.on('error', (err) => this.logger.warn(`redis error: ${err.message}`));
  }

  /**
   * Fixed-window rate limit. Throws 429 once `limit` hits occur within `windowSec`.
   * Fails open if Redis is unavailable, so an outage does not lock everyone out.
   */
  async rateLimit(key: string, limit: number, windowSec: number): Promise<void> {
    let count: number;
    try {
      const results = await this.client.multi().incr(`rl:${key}`).expire(`rl:${key}`, windowSec, 'NX').exec();
      count = Number(results?.[0]?.[1] ?? 0);
    } catch (err) {
      this.logger.warn(`rate limit skipped (${(err as Error).message})`);
      return;
    }
    if (count > limit) throw AppError.tooMany();
  }

  /** JSON cache helper with a short TTL; recomputes on miss or Redis failure. */
  async cached<T>(key: string, ttlSec: number, compute: () => Promise<T>): Promise<T> {
    try {
      const hit = await this.client.get(`cache:${key}`);
      if (hit) return JSON.parse(hit) as T;
    } catch {
      return compute();
    }
    const value = await compute();
    this.client.set(`cache:${key}`, JSON.stringify(value), 'EX', ttlSec).catch(() => undefined);
    return value;
  }

  /** Best-effort lock so periodic jobs run on one instance at a time. */
  async tryLock(key: string, ttlSec: number): Promise<boolean> {
    try {
      return (await this.client.set(`lock:${key}`, '1', 'EX', ttlSec, 'NX')) === 'OK';
    } catch {
      return true;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit().catch(() => undefined);
  }
}

@Global()
@Module({ providers: [RedisService], exports: [RedisService] })
export class RedisModule {}
