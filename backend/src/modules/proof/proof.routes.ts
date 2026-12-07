/**
 * @file HTTP route for Proof Check (`POST /api/github/proof`).
 * Owns: validation with the shared ProofRequest schema and rate limiting.
 * Does not: evaluate anything (ProofService does).
 * Why: thin routes keep HTTP concerns out of use cases and make both easy to test.
 */
import { Hono } from "hono";
import { ProofRequestSchema } from "@roleready/shared/schemas/proof";
import type { AppEnv } from "../../platform/http/types.js";
import type { RateLimiter } from "../../platform/lib/rate-limiter.js";
import { rateLimit } from "../../platform/middleware/rate-limit.js";
import type { ProofService } from "./proof.service.js";

/**
 * Builds the proof router (mounted at `/api/github`).
 * @param service - Proof service.
 * @param limiter - Rate limiter shared with the GitHub group.
 * @returns Router.
 */
export function proofRoutes(service: ProofService, limiter: RateLimiter): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.post("/proof", rateLimit(limiter, "github"), async (c) => {
    const body = ProofRequestSchema.parse(await c.req.json());
    return c.json(await service.check(body));
  });
  return router;
}
