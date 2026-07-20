import { checkRateLimit, type RateLimitOptions, type RateLimitResult } from '@chatbot-pro/agent';
import { RateLimitError } from '@chatbot-pro/shared/errors';

/**
 * Throw-based rate limiting for API route handlers. On denial it raises a
 * `RateLimitError`, which {@link handleApiError} turns into a 429 with a
 * `Retry-After` header. `RATE_LIMIT_DISABLED=true` bypasses it (local/dev only).
 *
 * Backed by the in-process sliding-window limiter in `@chatbot-pro/agent`;
 * see that module for the single-node caveat / Redis migration path.
 */
export function enforceRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  if (process.env.RATE_LIMIT_DISABLED === 'true') {
    return { allowed: true, remaining: options.limit, retryAfterMs: 0 };
  }

  const result = checkRateLimit(key, options);
  if (!result.allowed) {
    throw new RateLimitError('Too many requests. Please slow down and try again shortly.', {
      retryAfterSeconds: Math.max(1, Math.ceil(result.retryAfterMs / 1000)),
    });
  }
  return result;
}
