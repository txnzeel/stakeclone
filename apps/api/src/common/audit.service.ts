import { Global, Injectable, Logger, Module } from '@nestjs/common';
import type { Prisma } from '@stakeclone/database';
import { PrismaService } from './prisma.service.js';

export interface AuditEntry {
  actorId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Prisma.InputJsonValue;
  ip?: string;
}

/** Append-only audit trail for security-relevant and administrative actions. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntry, tx?: Prisma.TransactionClient): Promise<void> {
    const db = tx ?? this.prisma.db;
    try {
      await db.auditLog.create({ data: { ...entry, actorId: entry.actorId ?? null } });
    } catch (err) {
      // Inside a transaction the error must propagate so the whole change rolls back.
      if (tx) throw err;
      this.logger.error(`failed to write audit entry ${entry.action}: ${(err as Error).message}`);
    }
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
