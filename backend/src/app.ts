/**
 * @file Composes the Hono application: middleware order and route mounting.
 * Owns: the single `app` instance shared by the Vercel and Node entry points.
 * Does not: start a server, read secrets directly or contain business logic.
 * Why: one composition root keeps serverless and container deployments behaviourally identical.
 */
import { Hono } from "hono";
import type { HealthResponse } from "@roleready/shared/schemas/health";

/** API version reported by the health check; bumped with breaking contract changes. */
const API_VERSION = "0.1.0";

/** The RoleReady API. All routes live under `/api`. */
export const app = new Hono().basePath("/api");

app.get("/health", (c) => {
  const body: HealthResponse = {
    status: "ok",
    version: API_VERSION,
    github: false,
    ai: false,
    db: false,
    tracing: false,
  };
  return c.json(body);
});
