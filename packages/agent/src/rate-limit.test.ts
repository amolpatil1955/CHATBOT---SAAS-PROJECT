import { describe, expect, it } from 'vitest';

import { checkRateLimit } from './rate-limit';

/** A unique key per test so the shared global window doesn't cross-contaminate. */
let counter = 0;
const uniqueKey = () => `test:${Date.now()}:${counter++}`;

describe('checkRateLimit', () => {
  it('allows requests up to the limit, then blocks', () => {
    const key = uniqueKey();
    const opts = { limit: 3, windowMs: 60_000 };
    expect(checkRateLimit(key, opts).allowed).toBe(true);
    expect(checkRateLimit(key, opts).allowed).toBe(true);
    expect(checkRateLimit(key, opts).allowed).toBe(true);
    const blocked = checkRateLimit(key, opts);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it('reports the remaining budget as it is consumed', () => {
    const key = uniqueKey();
    const opts = { limit: 2, windowMs: 60_000 };
    expect(checkRateLimit(key, opts).remaining).toBe(1);
    expect(checkRateLimit(key, opts).remaining).toBe(0);
  });

  it('isolates independent keys', () => {
    const a = uniqueKey();
    const b = uniqueKey();
    const opts = { limit: 1, windowMs: 60_000 };
    expect(checkRateLimit(a, opts).allowed).toBe(true);
    expect(checkRateLimit(b, opts).allowed).toBe(true);
    expect(checkRateLimit(a, opts).allowed).toBe(false);
  });

  it('frees the window after it elapses', () => {
    const key = uniqueKey();
    const opts = { limit: 1, windowMs: 1 };
    expect(checkRateLimit(key, opts).allowed).toBe(true);
    // A zero-length busy wait past the 1ms window.
    const until = Date.now() + 5;
    while (Date.now() < until) {
      /* spin */
    }
    expect(checkRateLimit(key, opts).allowed).toBe(true);
  });
});
