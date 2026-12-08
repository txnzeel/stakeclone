import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from './errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie-authenticated requests: state-changing requests must come from an allowed
 * origin. Works alongside SameSite=Lax session cookies.
 *
 * Allowed: an origin listed in WEB_ORIGIN, or the site's own origin. The web app proxies /v1 to this
 * API and passes the browser's Host as X-Forwarded-Host, so a request whose Origin host equals that
 * header is same-site. A cross-site page cannot set X-Forwarded-Host on a victim's browser request
 * (custom headers need a CORS preflight, which this API does not grant to other origins).
 */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowed = new Set(
    (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',').map((o) => o.trim()),
  );
  private readonly requireHttps = process.env.NODE_ENV === 'production';

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method)) return true;
    const origin = req.headers.origin ?? refererOrigin(req.headers.referer);
    if (origin && (this.allowed.has(origin) || this.isOwnSite(origin, req.headers['x-forwarded-host']))) return true;
    throw AppError.forbidden('BAD_ORIGIN', 'Request origin not allowed');
  }

  private isOwnSite(origin: string, forwardedHost: string | string[] | undefined): boolean {
    if (typeof forwardedHost !== 'string' || !forwardedHost) return false;
    try {
      const url = new URL(origin);
      if (this.requireHttps && url.protocol !== 'https:') return false;
      return url.host.toLowerCase() === forwardedHost.split(',')[0]!.trim().toLowerCase();
    } catch {
      return false;
    }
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
