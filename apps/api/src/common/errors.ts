/** Domain error with a stable machine-readable code. Rendered by AllExceptionsFilter. */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }

  static badRequest(code: string, message: string, fields?: Record<string, string>) {
    return new AppError(400, code, message, fields);
  }
  static unauthenticated(message = 'Sign in to continue') {
    return new AppError(401, 'UNAUTHENTICATED', message);
  }
  static forbidden(code: string, message: string) {
    return new AppError(403, code, message);
  }
  static notFound(what = 'Resource') {
    return new AppError(404, 'NOT_FOUND', `${what} not found`);
  }
  static conflict(code: string, message: string, fields?: Record<string, string>) {
    return new AppError(409, code, message, fields);
  }
  static tooMany(message = 'Too many requests. Please slow down.') {
    return new AppError(429, 'RATE_LIMITED', message);
  }
}
