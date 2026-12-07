/**
 * @file Composes the Hono application: middleware order and module routers.
 * Owns: `createApp(deps)` (used by tests with injected config/clock) and the default `app` for the entry points.
 * Does not: start a server, contain business logic or read secrets beyond passing config to modules.
 * Why: one composition root keeps serverless and container deployments behaviourally identical (D-044).
 */
import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import type { HealthResponse } from "@roleready/shared/schemas/health";
import { getConfig, type Config } from "./platform/config/env.js";
import { BODY_LIMIT_BYTES } from "./platform/config/limits.js";
import type { AppEnv } from "./platform/http/types.js";
import { AppError } from "./platform/lib/app-error.js";
import { createLogger, type Logger } from "./platform/lib/logger.js";
import { errorHandler, notFoundHandler } from "./platform/middleware/error-handler.js";
import { originCheck } from "./platform/middleware/origin-check.js";
import { RateLimiter } from "./platform/lib/rate-limiter.js";
import type { DemoReachability } from "./platform/lib/safe-head.js";
import { GithubClient } from "./modules/github/adapter/github-client.js";
import { GithubService } from "./modules/github/github.service.js";
import { githubRoutes } from "./modules/github/github.routes.js";
import { ProofService } from "./modules/proof/proof.service.js";
import { proofRoutes } from "./modules/proof/proof.routes.js";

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
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      strictTransportSecurity: "max-age=63072000; includeSubDomains; preload",
      referrerPolicy: "strict-origin-when-cross-origin",
    }),
  );
  app.use("/api/*", originCheck(deps.config.allowedOrigins));
  app.use(
    "/api/*",
    bodyLimit({
      maxSize: BODY_LIMIT_BYTES,
      onError: () => {
        throw new AppError("PAYLOAD_TOO_LARGE");
      },
    }),
  );

  app.get("/api/health", (c) => {
    const { features } = deps.config;
    const body: HealthResponse = {
      status: "ok",
      version: API_VERSION,
      github: features.github,
      ai: features.ai,
      db: features.db,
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
