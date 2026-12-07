/**
 * @file Maps every thrown error to the API error body and logs it safely.
 * Owns: AppError → status, ZodError → 400 VALIDATION_FAILED, anything else → 500 without details; 404 for
 * unknown routes.
 * Does not: include stack traces, upstream bodies or request content in responses or logs.
 * Why: one exit path for failures keeps errors predictable for the UI and leak-free.
 */
import type { Context, ErrorHandler, NotFoundHandler } from "hono";
import { ZodError } from "zod";
import type { ErrorBody } from "@roleready/shared/schemas/common";
import { AppError } from "../lib/app-error.js";
import type { Logger } from "../lib/logger.js";
import type { AppEnv } from "../http/types.js";

/**
 * Builds the JSON error response.
 * @param c - Request context.
 * @param error - Application error.
 * @returns JSON response with status, body and Retry-After when relevant.
 */
function respond(c: Context<AppEnv>, error: AppError): Response {
  const retry = error.options.retryAfterSeconds;
  const body: ErrorBody = {
    error: {
      code: error.code,
      message: error.message,
      requestId: c.get("requestId"),
      ...(retry === undefined ? {} : { retryAfterSeconds: retry }),
    },
  };
  if (retry !== undefined) c.header("Retry-After", String(retry));
  c.header("Cache-Control", "no-store");
  return c.json(body, error.status);
}

/**
 * Creates the global error handler.
 * @param logger - Structured logger.
 * @returns Hono error handler.
 */
export function errorHandler(logger: Logger): ErrorHandler<AppEnv> {
  return (err, c) => {
    if (err instanceof AppError) {
      logger.info("request.rejected", {
        code: err.code,
        status: err.status,
        route: c.req.path,
        requestId: c.get("requestId"),
      });
      return respond(c, err);
    }
    // Malformed JSON bodies and schema failures are the client's error, never a 500.
    if (err instanceof ZodError || err instanceof SyntaxError)
      return respond(c, new AppError("VALIDATION_FAILED"));
    logger.error("request.failed", {
      name: err.name,
      route: c.req.path,
      requestId: c.get("requestId"),
    });
    return respond(c, new AppError("INTERNAL"));
  };
}

/**
 * 404 handler for unknown API routes.
 * @param c - Request context.
 * @returns JSON 404.
 */
export const notFoundHandler: NotFoundHandler<AppEnv> = (c) =>
  respond(
    c,
    new AppError("NOT_FOUND", {
      message: `No endpoint at ${c.req.method} ${c.req.path}. See /api for the list of endpoints.`,
    }),
  );
