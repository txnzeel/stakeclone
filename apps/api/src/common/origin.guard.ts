import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from './errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie-authenticated requests: state-changing requests must come from an allowed
 * origin. Works alongside SameSite=Lax session cookies.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowed = new Set(
    (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',').map((o) => o.trim()),
  );

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method)) return true;
    const origin = req.headers.origin ?? refererOrigin(req.headers.referer);
    if (origin && this.allowed.has(origin)) return true;
    throw AppError.forbidden('BAD_ORIGIN', 'Request origin not allowed');
  }
}

function refererOrigin(referer: string | undefined): string | undefined {
  if (!referer) return undefined;
  try {
    return new URL(referer).origin;
  } catch {
    return undefined;
  }
}
