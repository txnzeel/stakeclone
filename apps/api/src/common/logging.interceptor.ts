import { type CallHandler, type ExecutionContext, Injectable, Logger, type NestInterceptor } from '@nestjs/common';
import type { Response } from 'express';
import { randomUUID } from 'node:crypto';
import { finalize, type Observable } from 'rxjs';
import type { AppRequest } from './http.js';

/** Assigns a request id and logs one line per request: method, path, status, duration, user. */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<AppRequest>();
    const res = http.getResponse<Response>();
    const incoming = req.headers['x-request-id'];
    req.requestId = typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
    res.setHeader('x-request-id', req.requestId);
    const started = performance.now();
    return next.handle().pipe(
      finalize(() => {
        if (req.originalUrl.startsWith('/health')) return;
        const ms = Math.round(performance.now() - started);
        this.logger.log(
          `${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms user=${req.user?.id ?? '-'} req=${req.requestId}`,
        );
      }),
    );
  }
}
