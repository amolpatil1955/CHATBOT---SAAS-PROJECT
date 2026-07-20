/**
 * Minimal circuit breaker guarding provider calls. After `failureThreshold`
 * consecutive failures it opens for `cooldownMs`, short-circuiting calls; a
 * single trial (half-open) then decides whether to close again. Instances are
 * cached per key on `globalThis` so state survives hot-reloads.
 */

type BreakerState = 'closed' | 'open' | 'half-open';

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  cooldownMs?: number;
}

export class CircuitBreaker {
  private state: BreakerState = 'closed';
  private failures = 0;
  private openedAt = 0;

  private readonly failureThreshold: number;
  private readonly cooldownMs: number;

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = options.failureThreshold ?? 5;
    this.cooldownMs = options.cooldownMs ?? 30_000;
  }

  /** Whether a call may proceed right now. */
  canRequest(): boolean {
    if (this.state === 'open') {
      if (Date.now() - this.openedAt >= this.cooldownMs) {
        this.state = 'half-open';
        return true;
      }
      return false;
    }
    return true;
  }

  recordSuccess(): void {
    this.failures = 0;
    this.state = 'closed';
  }

  recordFailure(): void {
    this.failures += 1;
    if (this.state === 'half-open' || this.failures >= this.failureThreshold) {
      this.state = 'open';
      this.openedAt = Date.now();
    }
  }

  get status(): BreakerState {
    return this.state;
  }
}

const globalForBreaker = globalThis as unknown as {
  __chatBreakers?: Map<string, CircuitBreaker>;
};

/** Shared breaker for a provider (keyed by name). */
export function getCircuitBreaker(key: string): CircuitBreaker {
  if (!globalForBreaker.__chatBreakers) globalForBreaker.__chatBreakers = new Map();
  let breaker = globalForBreaker.__chatBreakers.get(key);
  if (!breaker) {
    breaker = new CircuitBreaker();
    globalForBreaker.__chatBreakers.set(key, breaker);
  }
  return breaker;
}
