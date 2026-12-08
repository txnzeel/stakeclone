import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const HEADER = 'x-verdant-proxy-key';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * When PROXY_SECRET is set, the API is publicly reachable (Render free plan) and must only serve
 * requests forwarded by the web app's proxy, which adds this key. Without it a client could call the
 * API directly and spoof X-Forwarded-For to dodge per-IP rate limits. Health probes stay open so the
 * platform can check the service. Without PROXY_SECRET (local dev, private service) this is a no-op.
 */
export function proxyKeyMiddleware(secret: string | undefined) {
  if (!secret) return (_req: Request, _res: Response, next: NextFunction) => next();
  const expected = digest(secret);
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health' || req.path.startsWith('/health/')) return next();
    const sent = req.headers[HEADER];
    if (typeof sent === 'string' && timingSafeEqual(digest(sent), expected)) return next();
    res.status(403).json({ error: { code: 'DIRECT_ACCESS', message: 'Use the website' } });
  };
}
