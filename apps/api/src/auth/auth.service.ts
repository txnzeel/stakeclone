import { Injectable } from '@nestjs/common';
import { Prisma, type User } from '@stakeclone/database';
import { generateClientSeed, generateServerSeed, hashServerSeed } from '@stakeclone/game-engines';
import { type MeDto, type UserDto, type loginSchema, type registerSchema, vipProgress } from '@stakeclone/shared';
import type { z } from 'zod';
import { AuditService } from '../common/audit.service.js';
import { AppError } from '../common/errors.js';
import { PrismaService } from '../common/prisma.service.js';
import { NotificationsService } from '../engagement/notifications.service.js';
import { LedgerService } from '../wallet/ledger.service.js';
import { dummyHash, hashPassword, verifyPassword } from './password.js';

/** Every new demo account starts with 1,000.00 play-money credits. */
export const WELCOME_CREDIT = 1_000_00n;

export const toUserDto = (u: User): UserDto => ({
  id: u.id,
  email: u.email,
  username: u.username,
  role: u.role,
  status: u.status,
  createdAt: u.createdAt.toISOString(),
});

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async register(input: z.output<typeof registerSchema>, ip: string): Promise<User> {
    const taken = await this.prisma.db.user.findFirst({
      where: {
        OR: [{ email: input.email }, { username: { equals: input.username, mode: 'insensitive' } }],
      },
      select: { email: true },
    });
    if (taken) {
      throw taken.email === input.email
        ? AppError.conflict('EMAIL_TAKEN', 'An account with this email already exists', { email: 'Already registered' })
        : AppError.conflict('USERNAME_TAKEN', 'That username is taken', { username: 'Already taken' });
    }
    const passwordHash = await hashPassword(input.password);
    const serverSeed = generateServerSeed();
    try {
      return await this.prisma.db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: input.email,
            username: input.username,
            passwordHash,
            dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00Z`),
            wallet: { create: {} },
            stats: { create: {} },
            responsibleGaming: { create: {} },
            seeds: {
              create: { serverSeed, serverSeedHash: hashServerSeed(serverSeed), clientSeed: generateClientSeed() },
            },
          },
        });
        await this.ledger.apply(tx, {
          userId: user.id,
          amount: WELCOME_CREDIT,
          type: 'WELCOME_CREDIT',
          description: 'Welcome demo credits',
        });
        await this.notifications.notify(
          user.id,
          {
            kind: 'welcome',
            title: 'Welcome to Verdant',
            body: 'Your account has 1,000 demo credits to explore every game. Demo credits have no cash value.',
            href: '/casino',
          },
          tx,
        );
        await this.audit.log({ actorId: user.id, action: 'auth.registered', targetType: 'user', targetId: user.id, ip }, tx);
        return user;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw AppError.conflict('ACCOUNT_EXISTS', 'An account with these details already exists');
      }
      throw err;
    }
  }

  async login(input: z.output<typeof loginSchema>, ip: string): Promise<User> {
    const identifier = input.identifier.trim();
    const user = await this.prisma.db.user.findFirst({
      where: identifier.includes('@')
        ? { email: identifier.toLowerCase() }
        : { username: { equals: identifier, mode: 'insensitive' } },
    });
    const ok = await verifyPassword(input.password, user?.passwordHash ?? (await dummyHash()));
    if (!user || !ok) {
      await this.audit.log({ actorId: user?.id, action: 'auth.login_failed', metadata: { identifier: identifier.slice(0, 64) }, ip });
      throw AppError.unauthenticated('Incorrect email/username or password');
    }
    if (user.status === 'SUSPENDED' || user.status === 'CLOSED') {
      throw AppError.forbidden('ACCOUNT_DISABLED', 'This account has been disabled. Contact support.');
    }
    await this.prisma.db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await this.audit.log({ actorId: user.id, action: 'auth.login', targetType: 'user', targetId: user.id, ip });
    return user;
  }

  async me(user: User): Promise<MeDto> {
    const [wallet, stats, unread] = await Promise.all([
      this.prisma.db.wallet.findUniqueOrThrow({ where: { userId: user.id } }),
      this.prisma.db.userStats.findUnique({ where: { userId: user.id } }),
      this.notifications.unreadCount(user.id),
    ]);
    const vip = vipProgress(stats?.totalWagered ?? 0n);
    return {
      user: toUserDto(user),
      balance: wallet.balance.toString(),
      vip: { key: vip.tier.key, name: vip.tier.name, progressBp: vip.progressBp, nextName: vip.next?.name ?? null },
      unreadNotifications: unread,
    };
  }

  async changePassword(user: User, currentPassword: string, newPassword: string, ip: string): Promise<void> {
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw AppError.badRequest('WRONG_PASSWORD', 'Current password is incorrect', { currentPassword: 'Incorrect password' });
    }
    await this.prisma.db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPassword) } });
    await this.audit.log({ actorId: user.id, action: 'auth.password_changed', targetType: 'user', targetId: user.id, ip });
  }

  async updateUsername(user: User, username: string, ip: string): Promise<User> {
    if (username === user.username) return user;
    const taken = await this.prisma.db.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' }, id: { not: user.id } },
    });
    if (taken) throw AppError.conflict('USERNAME_TAKEN', 'That username is taken', { username: 'Already taken' });
    const updated = await this.prisma.db.user.update({ where: { id: user.id }, data: { username } });
    await this.audit.log({ actorId: user.id, action: 'account.username_changed', targetType: 'user', targetId: user.id, metadata: { from: user.username, to: username }, ip });
    return updated;
  }
}
