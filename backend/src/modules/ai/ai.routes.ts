/**
 * @file HTTP routes for AI features (`/api/ai/jd`, `/api/ai/briefing`).
 * Owns: validation, the AI rate-limit group and flushing traces before the response ends.
 * Does not: call models (AiService and the orchestrator do).
 * Why: serverless functions freeze after responding, so traces must be flushed inside the request.
 */
import { Hono } from "hono";
import { BriefingRequestSchema, JdRequestSchema } from "@roleready/shared/schemas/ai";
import type { AppEnv } from "../../platform/http/types.js";
import type { RateLimiter } from "../../platform/lib/rate-limiter.js";
import { rateLimit } from "../../platform/middleware/rate-limit.js";
import type { Tracer } from "../../platform/observability/tracer.js";
import type { AiService } from "./ai.service.js";

/**
 * Builds the AI router (mounted at `/api/ai`).
 * @param service - AI service.
 * @param limiter - Rate limiter for AI routes.
 * @param tracer - Tracer to flush after each call.
 * @returns Router.
 */
export function aiRoutes(service: AiService, limiter: RateLimiter, tracer: Tracer): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", rateLimit(limiter, "ai"));

  router.post("/jd", async (c) => {
    const body = JdRequestSchema.parse(await c.req.json());
    const result = await service.extractJd(body);
    await tracer.flush();
    return c.json(result);
  });

  router.post("/briefing", async (c) => {
    const body = BriefingRequestSchema.parse(await c.req.json());
    const result = await service.briefing(body);
    await tracer.flush();
    return c.json(result);
  });

  return router;
}
