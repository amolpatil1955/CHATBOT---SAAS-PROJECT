interface CacheEntry<T> {
  value: T;
  expires: number;
}

/**
 * Storage seam for cached values. The default is the in-process
 * {@link TtlLruCache}; swapping in a Redis-backed implementation (so the cache
 * survives across instances in a horizontally scaled deploy) means providing
 * another `CacheStore<T>` with the same three methods — no caller changes.
 */
export interface CacheStore<T> {
  get(key: string): T | undefined;
  set(key: string, value: T): void;
  clear(): void;
}

/** Small LRU cache with per-entry TTL (search-result caching). */
export class TtlLruCache<T> implements CacheStore<T> {
  private readonly entries = new Map<string, CacheEntry<T>>();

  constructor(
    private readonly maxSize: number,
    private readonly ttlMs: number,
  ) {}

  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expires) {
      this.entries.delete(key);
      return undefined;
    }
    // Refresh recency.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T): void {
    this.entries.set(key, { value, expires: Date.now() + this.ttlMs });
    if (this.entries.size > this.maxSize) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
  }

  clear(): void {
    this.entries.clear();
  }
}
