import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { GameRuleError } from '@stakeclone/game-engines';
import type { ApiErrorBody } from '@stakeclone/shared';
import type { Request, Response } from 'express';
import { AppError } from './errors.js';

/** Renders every error as { error: { code, message, fields? } } and logs server faults. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { requestId?: string }>();

    let status = 500;
    let body: ApiErrorBody = { error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } };

    if (exception instanceof AppError) {
      status = exception.status;
      body = { error: { code: exception.code, message: exception.message, fields: exception.fields } };
    } else if (exception instanceof GameRuleError) {
      status = 400;
      body = { error: { code: 'GAME_RULE', message: exception.message } };
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const message = status === 404 ? 'Not found' : exception.message;
      body = { error: { code: status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR', message } };
    }

    if (status >= 500) {
      this.logger.error(
        `${req.method} ${req.originalUrl} [${req.requestId ?? '-'}] ${exception instanceof Error ? (exception.stack ?? exception.message) : String(exception)}`,
      );
    }
    res.status(status).json(body);
  }
}
