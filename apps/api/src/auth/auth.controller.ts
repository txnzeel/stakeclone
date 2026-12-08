import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { User } from '@stakeclone/database';
import { loginSchema, type MeDto, registerSchema } from '@stakeclone/shared';
import type { Response } from 'express';
import type { z } from 'zod';
import { type AppRequest, clientIp, parseCookies } from '../common/http.js';
import { RedisService } from '../common/redis.service.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { AuthService } from './auth.service.js';
import { Authenticated, CurrentUser } from './guards.js';
import { SESSION_COOKIE, SessionService } from './session.service.js';

@Controller('v1/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly redis: RedisService,
  ) {}

  @Post('register')
  @HttpCode(201)
  async register(
    @Body(new ZodPipe(registerSchema)) body: z.output<typeof registerSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeDto> {
    const ip = clientIp(req);
    await this.redis.rateLimit(`register:${ip}`, 10, 3600);
    const user = await this.auth.register(body, ip);
    const { token } = await this.sessions.create(user.id, { userAgent: req.headers['user-agent'], ip });
    this.sessions.setCookie(res, token);
    return this.auth.me(user);
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(loginSchema)) body: z.output<typeof loginSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeDto> {
    const ip = clientIp(req);
    await this.redis.rateLimit(`login:ip:${ip}`, 30, 900);
    await this.redis.rateLimit(`login:id:${body.identifier.toLowerCase()}`, 10, 900);
    const user = await this.auth.login(body, ip);
    const { token } = await this.sessions.create(user.id, { userAgent: req.headers['user-agent'], ip });
    this.sessions.setCookie(res, token);
    return this.auth.me(user);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response): Promise<void> {
    const resolved = await this.sessions.resolve(parseCookies(req.headers.cookie)[SESSION_COOKIE]);
    if (resolved) await this.sessions.revoke(resolved.session.id);
    this.sessions.clearCookie(res);
  }

  @Get('me')
  @Authenticated()
  me(@CurrentUser() user: User): Promise<MeDto> {
    return this.auth.me(user);
  }

  /**
   * Like /me but answers 200 with `{ me: null }` for visitors, so the web app can check the session
   * on every page load without logging an error. Disabled accounts read as signed out.
   */
  @Get('session')
  async session(@Req() req: AppRequest): Promise<{ me: MeDto | null }> {
    const resolved = await this.sessions.resolve(parseCookies(req.headers.cookie)[SESSION_COOKIE]);
    if (!resolved || resolved.user.status === 'SUSPENDED' || resolved.user.status === 'CLOSED') return { me: null };
    return { me: await this.auth.me(resolved.user) };
  }
}
