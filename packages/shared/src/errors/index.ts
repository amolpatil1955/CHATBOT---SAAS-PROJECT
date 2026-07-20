/**
 * Shared error hierarchy. Domain packages extend `AppError` so the API layer
 * can map errors to HTTP responses consistently.
 */

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'PLAN_LIMIT_EXCEEDED'
  | 'INTERNAL';

/** Base application error carrying a machine-readable code + HTTP status. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;
  override readonly cause?: unknown;

  constructor(
    code: ErrorCode,
    message: string,
    options: { statusCode?: number; cause?: unknown } = {},
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = options.statusCode ?? statusForCode(code);
    this.cause = options.cause;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', cause?: unknown) {
    super('BAD_REQUEST', message, { cause });
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', cause?: unknown) {
    super('NOT_FOUND', message, { cause });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', cause?: unknown) {
    super('UNAUTHORIZED', message, { cause });
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', cause?: unknown) {
    super('FORBIDDEN', message, { cause });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflict', cause?: unknown) {
    super('CONFLICT', message, { cause });
  }
}

export class RateLimitError extends AppError {
  /** Seconds the client should wait before retrying (for a `Retry-After` header). */
  readonly retryAfterSeconds?: number;

  constructor(
    message = 'Too many requests',
    options: { retryAfterSeconds?: number; cause?: unknown } = {},
  ) {
    super('RATE_LIMITED', message, { cause: options.cause });
    if (options.retryAfterSeconds !== undefined) this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export class PlanLimitError extends AppError {
  constructor(message = 'Plan limit exceeded', cause?: unknown) {
    super('PLAN_LIMIT_EXCEEDED', message, { cause });
  }
}

/** Narrow an unknown thrown value to an `AppError`. */
export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}

/**
 * Map any thrown value to a safe `{ status, code, message }` shape for an HTTP
 * response. `AppError`s expose their message; everything else is masked as a
 * generic 500 so internal details never leak to clients.
 */
export function toErrorResponse(error: unknown): {
  status: number;
  code: ErrorCode;
  message: string;
} {
  if (isAppError(error)) {
    return { status: error.statusCode, code: error.code, message: error.message };
  }
  return { status: 500, code: 'INTERNAL', message: 'Internal server error' };
}

function statusForCode(code: ErrorCode): number {
  switch (code) {
    case 'BAD_REQUEST':
      return 400;
    case 'UNAUTHORIZED':
      return 401;
    case 'FORBIDDEN':
      return 403;
    case 'NOT_FOUND':
      return 404;
    case 'CONFLICT':
      return 409;
    case 'RATE_LIMITED':
      return 429;
    case 'PLAN_LIMIT_EXCEEDED':
      return 402;
    case 'INTERNAL':
      return 500;
  }
}
