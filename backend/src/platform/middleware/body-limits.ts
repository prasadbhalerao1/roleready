/**
 * @file Request body size limits per route.
 * Owns: the default 16 KB cap and the larger cap for job-description extraction.
 * Does not: parse bodies.
 * Why: SECURITY.md (DoS) - every body we accept is small; only a 12,000-character JD needs more room.
 */
import type { MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { BODY_LIMIT_BYTES, JD_BODY_LIMIT_BYTES } from "../config/limits.js";
import { AppError } from "../lib/app-error.js";
import type { AppEnv } from "../http/types.js";

/** Route that accepts the larger body. */
const LARGE_BODY_PATH = "/api/ai/jd";

/**
 * Throws the catalogued 413 (never returns).
 */
function tooLarge(): never {
  throw new AppError("PAYLOAD_TOO_LARGE");
}

/**
 * Applies the right body limit for the request path.
 * @returns Middleware returning 413 for oversize bodies.
 */
export function bodyLimits(): MiddlewareHandler<AppEnv> {
  const small: MiddlewareHandler<AppEnv> = bodyLimit({
    maxSize: BODY_LIMIT_BYTES,
    onError: tooLarge,
  });
  const large: MiddlewareHandler<AppEnv> = bodyLimit({
    maxSize: JD_BODY_LIMIT_BYTES,
    onError: tooLarge,
  });
  return (c, next) => (c.req.path === LARGE_BODY_PATH ? large(c, next) : small(c, next));
}
