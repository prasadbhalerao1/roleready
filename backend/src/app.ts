/**
 * @file Composes the Hono application: middleware order and module routers.
 * Owns: `createApp(deps)` (used by tests with injected config/clock) and the default `app` for the entry points.
 * Does not: start a server, contain business logic or read secrets beyond passing config to modules.
 * Why: one composition root keeps serverless and container deployments behaviourally identical (D-044).
 */
import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import type { HealthResponse } from "@roleready/shared/schemas/health";
import { getConfig, type Config } from "./platform/config/env.js";
import type { AppEnv } from "./platform/http/types.js";
import { createLogger, type Logger } from "./platform/lib/logger.js";
import { errorHandler, notFoundHandler } from "./platform/middleware/error-handler.js";
import { originCheck } from "./platform/middleware/origin-check.js";
import { bodyLimits } from "./platform/middleware/body-limits.js";
import { RateLimiter } from "./platform/lib/rate-limiter.js";
import type { DemoReachability } from "./platform/lib/safe-head.js";
import { GithubClient } from "./modules/github/adapter/github-client.js";
import { GithubService } from "./modules/github/github.service.js";
import { githubRoutes } from "./modules/github/github.routes.js";
import { ProofService } from "./modules/proof/proof.service.js";
import { proofRoutes } from "./modules/proof/proof.routes.js";
import { apiIndexRoutes, INDEX_STYLE_HASH } from "./modules/meta/api-index.js";
import { aiRoutes } from "./modules/ai/ai.routes.js";
import { AiService } from "./modules/ai/ai.service.js";
import { GeminiPool } from "./modules/ai/llm/gemini-pool.js";
import { GeminiTransport, type LlmTransport } from "./modules/ai/llm/transport.js";
import { AiOrchestrator } from "./modules/ai/orchestrator.js";
import { byokPool } from "./modules/ai/llm/providers.js";
import { LangfuseTracer, logTracer } from "./platform/observability/langfuse-tracer.js";
import type { Tracer } from "./platform/observability/tracer.js";

/**
 * Model calls allowed per BYOK orchestrator. Each request builds its own orchestrator and runs exactly one prompt,
 * so this is a backstop: a future code path can never loop on a student's own (paid) key.
 */
const BYOK_CALL_LIMIT = 2;

/** API version reported by the health check; bumped with breaking contract changes. */
const API_VERSION = "0.2.0";

/** Dependencies a test can replace. */
export interface AppDeps {
  config: Config;
  logger: Logger;
  now: () => number;
  /** GitHub adapter; defaults to one built from GITHUB_TOKEN. */
  githubClient?: GithubClient;
  /** Demo URL check; defaults to the SSRF-safe HEAD check. */
  demoCheck?: (url: string) => Promise<DemoReachability>;
  /** LLM transport; defaults to Gemini. */
  llmTransport?: LlmTransport;
}

/**
 * Tracer for this deployment: Langfuse when both keys are set, otherwise structured logs.
 * @param deps - App dependencies.
 * @returns Tracer.
 */
function buildTracer(deps: AppDeps): Tracer {
  const {
    LANGFUSE_PUBLIC_KEY: publicKey,
    LANGFUSE_SECRET_KEY: secretKey,
    LANGFUSE_BASE_URL: baseUrl,
  } = deps.config;
  return publicKey && secretKey
    ? new LangfuseTracer({ publicKey, secretKey, baseUrl }, deps.logger)
    : logTracer(deps.logger);
}

/**
 * The guarded AI pipeline for the server's own key pool (undefined pool → deterministic fallbacks).
 * @param deps - App dependencies.
 * @param tracer - Tracer.
 * @returns Orchestrator.
 */
function buildOrchestrator(deps: AppDeps, tracer: Tracer): AiOrchestrator {
  const { GEMINI_API_KEYS: keys, GEMINI_MODELS: models, AI_DAILY_CALL_LIMIT: limit } = deps.config;
  const pool = keys.length
    ? new GeminiPool(deps.llmTransport ?? new GeminiTransport(), keys, models, deps.now)
    : undefined;
  return new AiOrchestrator(pool, tracer, limit, deps.now);
}

/**
 * Mounts the AI routes: the server's own Gemini pool, plus per-request bring-your-own-key services.
 * @param app - App under construction.
 * @param deps - App dependencies.
 */
function mountAi(app: Hono<AppEnv>, deps: AppDeps): void {
  const tracer = buildTracer(deps);
  const aiLimiter = new RateLimiter(deps.config.RATE_LIMIT_AI_PER_MIN, deps.now);
  app.route(
    "/api/ai",
    aiRoutes({
      service: new AiService(buildOrchestrator(deps, tracer)),
      // A student's own key lives only for this request; Ollama is allowed only off production (local runs).
      byokService: (byok) =>
        new AiService(
          new AiOrchestrator(
            byokPool(byok, !deps.config.isProduction, deps.now),
            tracer,
            BYOK_CALL_LIMIT,
            deps.now,
          ),
        ),
      limiter: aiLimiter,
      tracer,
    }),
  );
}

/**
 * Builds the API.
 * @param deps - Configuration, logger and clock.
 * @returns A Hono app with every route under `/api`.
 * @example createApp({ config: buildConfig({}), logger: createLogger("error"), now: Date.now })
 */
export function createApp(deps: AppDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  app.use("*", requestId({ generator: () => randomUUID() }));
  app.use(
    "*",
    secureHeaders({
      // The API serves JSON only; nothing it returns should ever execute or be framed.
      contentSecurityPolicy: {
        defaultSrc: ["'none'"],
        styleSrc: [INDEX_STYLE_HASH],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
      strictTransportSecurity: "max-age=63072000; includeSubDomains; preload",
      referrerPolicy: "strict-origin-when-cross-origin",
    }),
  );
  app.use("/api/*", originCheck(deps.config.allowedOrigins));
  app.use("/api/*", bodyLimits());

  app.get("/api/health", (c) => {
    const { features } = deps.config;
    const body: HealthResponse = {
      status: "ok",
      version: API_VERSION,
      github: features.github,
      ai: features.ai,
      tracing: features.tracing,
    };
    c.header("Cache-Control", "no-store");
    return c.json(body);
  });

  const github = new GithubService(
    deps.githubClient ?? new GithubClient(deps.config.GITHUB_TOKEN),
    deps.now,
  );
  const githubLimiter = new RateLimiter(deps.config.RATE_LIMIT_GITHUB_PER_MIN, deps.now);
  app.route("/api/github", githubRoutes(github, githubLimiter));
  app.route(
    "/api/github",
    proofRoutes(new ProofService(github, deps.demoCheck, deps.now), githubLimiter),
  );

  mountAi(app, deps);

  app.route("/", apiIndexRoutes(deps.config.APP_URL));
  app.onError(errorHandler(deps.logger));
  app.notFound(notFoundHandler);
  return app;
}

/** The production app, configured from `process.env`. */
export const app = createApp({
  config: getConfig(),
  logger: createLogger(getConfig().LOG_LEVEL),
  now: Date.now,
});
