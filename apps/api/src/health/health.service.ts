import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { createPrismaClient, type PrismaClient } from '@stakeclone/database';
import type { DependencyHealth, HealthReport } from '@stakeclone/shared';
import { Redis } from 'ioredis';

const TIMEOUT_MS = 2000;

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${TIMEOUT_MS}ms`)), TIMEOUT_MS),
    ),
  ]);
}

async function probe(label: string, fn: () => Promise<unknown>): Promise<DependencyHealth> {
  const started = performance.now();
  try {
    await withTimeout(fn(), label);
    return { status: 'up', latencyMs: Math.round(performance.now() - started) };
  } catch (err) {
    // Report the error class/message only; connection strings are never echoed.
    const message = err instanceof Error ? err.message : String(err);
    return { status: 'down', error: message.replace(/postgres(ql)?:\/\/\S+/gi, '[redacted-url]') };
  }
}

@Injectable()
export class HealthService implements OnModuleDestroy {
  private prisma?: PrismaClient;
  private redis?: Redis;

  private getPrisma(): PrismaClient {
    this.prisma ??= createPrismaClient();
    return this.prisma;
  }

  private getRedis(): Redis {
    this.redis ??= new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    return this.redis;
  }

  async check(): Promise<HealthReport> {
    const [postgres, redis] = await Promise.all([
      probe('postgres', () => this.getPrisma().$queryRaw`SELECT 1`),
      probe('redis', async () => {
        const client = this.getRedis();
        if (client.status === 'wait' || client.status === 'end') await client.connect();
        // ping() resolves to 'PONG' or rejects; there is no other success value.
        await client.ping();
      }),
    ]);
    const healthy = postgres.status === 'up' && redis.status === 'up';
    return {
      service: 'api',
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      checks: { postgres, redis },
    };
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([this.prisma?.$disconnect(), this.redis?.quit()]);
  }
}
