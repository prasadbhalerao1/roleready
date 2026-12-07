/**
 * @file Long-running Node entry point for local development and the Docker image.
 * Owns: listening on PORT and graceful shutdown on SIGTERM/SIGINT.
 * Does not: add routes or middleware.
 * Why: the same app must run outside Vercel so the backend is portable and testable end to end.
 */
import { serve } from "@hono/node-server";
import { app } from "./app.js";

/** Default port when PORT is unset; the Vite dev proxy targets this value. */
const DEFAULT_PORT = 8787;
/** Upper bound for draining in-flight requests before exiting. */
const SHUTDOWN_GRACE_MS = 10_000;

const port = Number(process.env["PORT"] ?? DEFAULT_PORT);
const server = serve({ fetch: app.fetch, port });

/** Stops accepting connections, then exits once in-flight requests finish or the grace period ends. */
function shutdown(): void {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), SHUTDOWN_GRACE_MS).unref();
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
