/**
 * @file Bounded LRU cache with per-entry time-to-live.
 * Owns: capacity eviction (least recently used) and expiry.
 * Does not: persist across serverless instances (each warm instance has its own cache).
 * Why: unchanged repositories (key `owner/name@pushedAt`) should cost zero GitHub calls on a warm instance,
 * without unbounded memory growth.
 */

/** LRU + TTL cache. */
export class LruCache<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  /**
   * @param capacity - Maximum entries kept.
   * @param ttlMs - Lifetime of each entry.
   * @param now - Clock (injectable for tests).
   */
  constructor(
    private readonly capacity: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * Reads a value and marks it recently used.
   * @param key - Cache key.
   * @returns The value, or undefined when missing or expired.
   */
  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    if (entry.expiresAt <= this.now()) return undefined;
    this.entries.set(key, entry);
    return entry.value;
  }

  /**
   * Stores a value, evicting the least recently used entry when full.
   * @param key - Cache key.
   * @param value - Value.
   */
  set(key: string, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
    if (this.entries.size > this.capacity) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
  }

  /**
   * Removes an entry.
   * @param key - Cache key.
   */
  delete(key: string): void {
    this.entries.delete(key);
  }

  /**
   * Number of stored entries (including expired ones not yet touched).
   * @returns Entry count.
   */
  get size(): number {
    return this.entries.size;
  }
}
