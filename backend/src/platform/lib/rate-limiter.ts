/**
 * @file Token-bucket rate limiter keyed by client, with a bounded number of tracked clients.
 * Owns: refill arithmetic, consumption and the Retry-After estimate.
 * Does not: identify clients (the middleware does) or share state across instances.
 * Why: protects GitHub and Gemini quotas from floods; an LRU bound means an attacker rotating IPs cannot
 * exhaust memory.
 */
import { LruCache } from "./lru-cache.js";

/** Outcome of one attempt. */
export interface RateDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

/** Clients tracked per instance (SECURITY.md: bounded LRU of IPs). */
const MAX_CLIENTS = 5_000;
const MINUTE_MS = 60_000;

/** Per-key token bucket: `capacity` requests, refilled evenly over one minute. */
export class RateLimiter {
  private readonly buckets: LruCache<{ tokens: number; updatedAt: number }>;

  /**
   * @param perMinute - Requests allowed per minute (also the burst size).
   * @param now - Clock (injectable for tests).
   */
  constructor(
    private readonly perMinute: number,
    private readonly now: () => number = Date.now,
  ) {
    this.buckets = new LruCache(MAX_CLIENTS, MINUTE_MS * 10, now);
  }

  /**
   * Consumes one token for `key`.
   * @param key - Client key (e.g. hashed IP + route group).
   * @returns Whether the request may proceed and, if not, seconds until a token is available.
   */
  take(key: string): RateDecision {
    const time = this.now();
    const refillPerMs = this.perMinute / MINUTE_MS;
    const bucket = this.buckets.get(key) ?? { tokens: this.perMinute, updatedAt: time };
    const tokens = Math.min(
      this.perMinute,
      bucket.tokens + (time - bucket.updatedAt) * refillPerMs,
    );
    if (tokens < 1) {
      this.buckets.set(key, { tokens, updatedAt: time });
      return { allowed: false, retryAfterSeconds: Math.ceil((1 - tokens) / refillPerMs / 1000) };
    }
    this.buckets.set(key, { tokens: tokens - 1, updatedAt: time });
    return { allowed: true, retryAfterSeconds: 0 };
  }
}
