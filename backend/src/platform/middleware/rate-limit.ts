/**
 * @file Per-client rate limiting for expensive route groups.
 * Owns: deriving a privacy-preserving client key and returning 429 with Retry-After.
 * Does not: store raw IP addresses (only a hash prefix) or share counts across instances.
 * Why: GitHub and Gemini quotas are shared by every user; one client must not exhaust them.
 */
import type { MiddlewareHandler } from "hono";
import { AppError } from "../lib/app-error.js";
import { sha256 } from "../lib/hash.js";
import type { RateLimiter } from "../lib/rate-limiter.js";
import type { AppEnv } from "../http/types.js";

/**
 * Best-effort client address: first `x-forwarded-for` hop (set by Vercel), else `x-real-ip`, else a constant.
 * @param header - Header reader.
 * @returns Client address string.
 */
export function clientAddress(header: (name: string) => string | undefined): string {
  const forwarded = header("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded ?? header("x-real-ip") ?? "local";
}

/**
 * Creates a rate-limit middleware for one route group.
 * @param limiter - Token bucket for the group.
 * @param group - Group name included in the key (e.g. "github", "ai").
 * @returns Middleware that throws RATE_LIMITED with Retry-After when the bucket is empty.
 */
export function rateLimit(limiter: RateLimiter, group: string): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    // Hash the address so it is never kept in memory or logs in clear text.
    const key = `${group}:${sha256(clientAddress((name) => c.req.header(name))).slice(0, 32)}`;
    const decision = limiter.take(key);
    if (!decision.allowed)
      throw new AppError("RATE_LIMITED", { retryAfterSeconds: decision.retryAfterSeconds });
    await next();
  };
}
