/**
 * In-process sliding-window rate limiter. Keyed by an arbitrary string (store id,
 * visitor id, IP). Suitable for a single-node dashboard; swap for a shared store
 * (Redis) when horizontally scaling.
 */

interface Window {
  timestamps: number[];
}

const globalForRateLimit = globalThis as unknown as {
  __chatRateLimiter?: Map<string, Window>;
};

function store(): Map<string, Window> {
  if (!globalForRateLimit.__chatRateLimiter) {
    globalForRateLimit.__chatRateLimiter = new Map();
  }
  return globalForRateLimit.__chatRateLimiter;
}

export interface RateLimitOptions {
  /** Max requests allowed within the window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Milliseconds until the window frees up (0 when allowed). */
  retryAfterMs: number;
}

/** Record an attempt for `key` and report whether it is within the limit. */
export function checkRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const windowStart = now - options.windowMs;
  const map = store();

  const entry = map.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

  if (entry.timestamps.length >= options.limit) {
    map.set(key, entry);
    const oldest = entry.timestamps[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.max(0, oldest + options.windowMs - now),
    };
  }

  entry.timestamps.push(now);
  map.set(key, entry);
  return { allowed: true, remaining: options.limit - entry.timestamps.length, retryAfterMs: 0 };
}
