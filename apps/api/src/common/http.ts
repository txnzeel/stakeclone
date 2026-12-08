import type { User } from '@stakeclone/database';
import type { Request } from 'express';

export interface AppRequest extends Request {
  requestId: string;
  user?: User;
  sessionId?: string;
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (!key || key in out) continue;
    try {
      out[key] = decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      out[key] = part.slice(idx + 1).trim();
    }
  }
  return out;
}

/** Client IP as seen by Express (`trust proxy` is enabled for the Next.js rewrite hop). */
export function clientIp(req: Request): string {
  return (req.ip ?? req.socket.remoteAddress ?? 'unknown').replace(/^::ffff:/, '');
}

export const toIso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);
