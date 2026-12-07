/**
 * @file CSRF defence for state-changing requests: Origin allowlist plus a JSON-only body rule.
 * Owns: rejecting non-GET requests from foreign origins (403) and non-JSON bodies (415).
 * Does not: handle CORS (none is emitted; the SPA reaches the API through a same-origin rewrite).
 * Why: SECURITY.md - SameSite=Lax cookies plus an Origin check; Hono's built-in csrf() only inspects form
 * content types, so a cross-site JSON POST would pass it.
 */
import type { MiddlewareHandler } from "hono";
import { AppError } from "../lib/app-error.js";
import type { AppEnv } from "../http/types.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const BODY_METHODS = new Set(["POST", "PUT", "PATCH"]);

/**
 * Creates the origin and content-type guard.
 * @param allowedOrigins - Exact origins allowed to send state-changing requests.
 * @returns Middleware.
 * @example app.use("/api/*", originCheck(["https://roleready-web.vercel.app"]))
 */
export function originCheck(allowedOrigins: readonly string[]): MiddlewareHandler<AppEnv> {
  const allowed = new Set(allowedOrigins);
  return async (c, next) => {
    const method = c.req.method;
    if (SAFE_METHODS.has(method)) return next();
    // Browsers always send Origin on cross-site POSTs; non-browser clients (smoke tests) may omit it and are
    // still bound by rate limits and validation.
    const origin = c.req.header("origin");
    if (origin !== undefined && !allowed.has(origin)) throw new AppError("FORBIDDEN_ORIGIN");
    const type = c.req.header("content-type") ?? "";
    if (BODY_METHODS.has(method) && !type.toLowerCase().startsWith("application/json")) {
      throw new AppError("UNSUPPORTED_MEDIA_TYPE");
    }
    return next();
  };
}
