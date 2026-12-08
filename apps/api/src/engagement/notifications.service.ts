import { Injectable } from '@nestjs/common';
import type { Notification, Prisma } from '@stakeclone/database';
import type { NotificationDto } from '@stakeclone/shared';
import { toIso } from '../common/http.js';
import { PrismaService } from '../common/prisma.service.js';

export const toNotificationDto = (n: Notification): NotificationDto => ({
  id: n.id,
  kind: n.kind,
  title: n.title,
  body: n.body,
  href: n.href,
  readAt: toIso(n.readAt),
  createdAt: n.createdAt.toISOString(),
});

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async notify(
    userId: string,
    n: { kind: string; title: string; body: string; href?: string },
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    await (tx ?? this.prisma.db).notification.create({ data: { userId, ...n } });
  }

  async list(userId: string): Promise<NotificationDto[]> {
    const rows = await this.prisma.db.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map(toNotificationDto);
  }

  unreadCount(userId: string): Promise<number> {
    return this.prisma.db.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, id?: string): Promise<void> {
    await this.prisma.db.notification.updateMany({
      where: { userId, readAt: null, ...(id ? { id } : {}) },
      data: { readAt: new Date() },
    });
  }
}
