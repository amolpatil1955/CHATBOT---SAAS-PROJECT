import { RateLimitError } from '@chatbot-pro/shared/errors';
import { describe, expect, it } from 'vitest';

import { enforceRateLimit } from './rate-limit';

let n = 0;
const key = () => `dash-test:${Date.now()}:${n++}`;

describe('enforceRateLimit', () => {
  it('returns a result while within the limit', () => {
    const result = enforceRateLimit(key(), { limit: 2, windowMs: 60_000 });
    expect(result.allowed).toBe(true);
  });

  it('throws RateLimitError with a retry-after hint once exceeded', () => {
    const k = key();
    const opts = { limit: 1, windowMs: 60_000 };
    enforceRateLimit(k, opts);
    try {
      enforceRateLimit(k, opts);
      throw new Error('expected RateLimitError');
    } catch (err) {
      expect(err).toBeInstanceOf(RateLimitError);
      expect((err as RateLimitError).statusCode).toBe(429);
      expect((err as RateLimitError).retryAfterSeconds).toBeGreaterThanOrEqual(1);
    }
  });

  it('bypasses when RATE_LIMIT_DISABLED=true', () => {
    const prev = process.env.RATE_LIMIT_DISABLED;
    process.env.RATE_LIMIT_DISABLED = 'true';
    try {
      const k = key();
      const opts = { limit: 1, windowMs: 60_000 };
      expect(enforceRateLimit(k, opts).allowed).toBe(true);
      expect(enforceRateLimit(k, opts).allowed).toBe(true); // would throw if enforced
    } finally {
      if (prev === undefined) delete process.env.RATE_LIMIT_DISABLED;
      else process.env.RATE_LIMIT_DISABLED = prev;
    }
  });
});
