import { describe, expect, it } from 'vitest';

import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PlanLimitError,
  RateLimitError,
  UnauthorizedError,
  isAppError,
  toErrorResponse,
} from './index';

describe('error hierarchy', () => {
  it('maps each error to the right HTTP status + code', () => {
    expect(new BadRequestError().statusCode).toBe(400);
    expect(new UnauthorizedError().statusCode).toBe(401);
    expect(new PlanLimitError().statusCode).toBe(402);
    expect(new ForbiddenError().statusCode).toBe(403);
    expect(new NotFoundError().statusCode).toBe(404);
    expect(new ConflictError().statusCode).toBe(409);
    expect(new RateLimitError().statusCode).toBe(429);
    expect(new ForbiddenError().code).toBe('FORBIDDEN');
  });

  it('preserves the prototype chain for instanceof checks', () => {
    const err = new ForbiddenError('nope');
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('ForbiddenError');
  });

  it('RateLimitError carries a retry-after hint', () => {
    const err = new RateLimitError('slow down', { retryAfterSeconds: 42 });
    expect(err.retryAfterSeconds).toBe(42);
  });

  it('isAppError narrows only AppError instances', () => {
    expect(isAppError(new NotFoundError())).toBe(true);
    expect(isAppError(new Error('plain'))).toBe(false);
    expect(isAppError('nope')).toBe(false);
  });

  it('toErrorResponse surfaces AppError detail and masks everything else', () => {
    expect(toErrorResponse(new NotFoundError('missing'))).toEqual({
      status: 404,
      code: 'NOT_FOUND',
      message: 'missing',
    });
    expect(toErrorResponse(new Error('secret internal detail'))).toEqual({
      status: 500,
      code: 'INTERNAL',
      message: 'Internal server error',
    });
  });
});
