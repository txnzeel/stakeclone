import {
  applyDecorators,
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import type { User } from '@stakeclone/database';
import { AppError } from '../common/errors.js';
import { type AppRequest, parseCookies } from '../common/http.js';
import { SESSION_COOKIE, SessionService } from './session.service.js';

/** Requires a valid session. Suspended or closed accounts are rejected and signed out. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AppRequest>();
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    const resolved = await this.sessions.resolve(token);
    if (!resolved) throw AppError.unauthenticated();
    if (resolved.user.status === 'SUSPENDED' || resolved.user.status === 'CLOSED') {
      await this.sessions.revoke(resolved.session.id);
      throw AppError.forbidden('ACCOUNT_DISABLED', 'This account has been disabled. Contact support.');
    }
    req.user = resolved.user;
    req.sessionId = resolved.session.id;
    return true;
  }
}

/** Role check enforced on the server. Must run after AuthGuard. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AppRequest>();
    if (req.user?.role !== 'ADMIN') throw AppError.forbidden('ADMIN_ONLY', 'Administrator access required');
    return true;
  }
}

export const Authenticated = () => applyDecorators(UseGuards(AuthGuard));
export const AdminOnly = () => applyDecorators(UseGuards(AuthGuard, AdminGuard));

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): User => {
  const user = ctx.switchToHttp().getRequest<AppRequest>().user;
  if (!user) throw AppError.unauthenticated();
  return user;
});
