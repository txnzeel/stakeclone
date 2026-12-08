import { Injectable } from '@nestjs/common';
import type { Session, User } from '@stakeclone/database';
import type { Response } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../common/prisma.service.js';

export const SESSION_COOKIE = 'vd_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Opaque random session tokens. Only the SHA-256 hash is stored, so a DB leak cannot hijack sessions. */
@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, meta: { userAgent?: string; ip?: string }): Promise<{ token: string; session: Session }> {
    const token = randomBytes(32).toString('base64url');
    const session = await this.prisma.db.session.create({
      data: {
        userId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        userAgent: meta.userAgent?.slice(0, 300),
        ip: meta.ip,
      },
    });
    return { token, session };
  }

  async resolve(token: string | undefined): Promise<{ session: Session; user: User } | null> {
    if (!token || token.length > 100) return null;
    const found = await this.prisma.db.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!found) return null;
    if (found.expiresAt.getTime() <= Date.now()) {
      await this.prisma.db.session.delete({ where: { id: found.id } }).catch(() => undefined);
      return null;
    }
    if (Date.now() - found.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
      await this.prisma.db.session.update({ where: { id: found.id }, data: { lastSeenAt: new Date() } });
    }
    const { user, ...session } = found;
    return { session, user };
  }

  async revoke(sessionId: string): Promise<void> {
    await this.prisma.db.session.deleteMany({ where: { id: sessionId } });
  }

  async revokeAll(userId: string, exceptSessionId?: string): Promise<number> {
    const { count } = await this.prisma.db.session.deleteMany({
      where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
    });
    return count;
  }

  async purgeExpired(): Promise<number> {
    const { count } = await this.prisma.db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return count;
  }

  setCookie(res: Response, token: string): void {
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_TTL_MS,
    });
  }

  clearCookie(res: Response): void {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }
}
