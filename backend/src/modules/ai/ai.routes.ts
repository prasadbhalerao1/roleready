/**
 * @file HTTP routes for AI features (`/api/ai/jd`, `/api/ai/briefing`), with optional bring-your-own-key.
 * Owns: validation, the AI rate-limit group, BYOK header parsing and flushing traces before responding.
 * Does not: call models (AiService and the orchestrator do) or log, cache or store a student's key.
 * Why: serverless functions freeze after responding, so traces are flushed inside the request; a BYOK key lives
 * only for the request that carries it.
 */
import { Hono, type Context } from "hono";
import { BriefingRequestSchema, JdRequestSchema } from "@roleready/shared/schemas/ai";
import { BYOK_HEADERS, ByokSchema, type Byok } from "@roleready/shared/schemas/byok";
import type { AppEnv } from "../../platform/http/types.js";
import type { RateLimiter } from "../../platform/lib/rate-limiter.js";
import { rateLimit } from "../../platform/middleware/rate-limit.js";
import type { Tracer } from "../../platform/observability/tracer.js";
import type { AiService } from "./ai.service.js";

/** What the router needs. */
export interface AiRouteDeps {
  /** Service backed by the server's own key pool. */
  service: AiService;
  /** Builds a one-request service for a student's own provider and key. */
  byokService: (byok: Byok) => AiService;
  limiter: RateLimiter;
  tracer: Tracer;
}

/**
 * Picks the service for this request: BYOK when the provider header is present, otherwise the server pool.
 * @param c - Request context.
 * @param deps - Router dependencies.
 * @returns AI service.
 * @throws {z.ZodError} When BYOK headers are malformed (mapped to 400).
 */
function serviceFor(c: Context<AppEnv>, deps: AiRouteDeps): AiService {
  const provider = c.req.header(BYOK_HEADERS.provider);
  if (!provider) return deps.service;
  const apiKey = c.req.header(BYOK_HEADERS.key);
  return deps.byokService(
    ByokSchema.parse({
      provider,
      model: c.req.header(BYOK_HEADERS.model) ?? "",
      ...(apiKey ? { apiKey } : {}),
    }),
  );
}

/**
 * Builds the AI router (mounted at `/api/ai`).
 * @param deps - Services, rate limiter and tracer.
 * @returns Router.
 */
export function aiRoutes(deps: AiRouteDeps): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", rateLimit(deps.limiter, "ai"));

  router.post("/jd", async (c) => {
    const body = JdRequestSchema.parse(await c.req.json());
    const result = await serviceFor(c, deps).extractJd(body);
    await deps.tracer.flush();
    return c.json(result);
  });

  router.post("/briefing", async (c) => {
    const body = BriefingRequestSchema.parse(await c.req.json());
    const result = await serviceFor(c, deps).briefing(body);
    await deps.tracer.flush();
    return c.json(result);
  });

  return router;
}
