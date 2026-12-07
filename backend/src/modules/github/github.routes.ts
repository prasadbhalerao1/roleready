/**
 * @file HTTP routes for repository listing and analysis (`/api/github/repos`, `/api/github/analyze`).
 * Owns: request validation with shared schemas, rate limiting, and NDJSON streaming of analysis progress.
 * Does not: call GitHub or evaluate evidence (GithubService does).
 * Why: streaming the real stages lets the UI show what is happening instead of a spinner (DESIGN.md §Loading).
 */
import { Hono } from "hono";
import { stream } from "hono/streaming";
import {
  AnalyzeRequestSchema,
  ReposRequestSchema,
  type AnalysisEvent,
} from "@roleready/shared/schemas/github";
import type { AppEnv } from "../../platform/http/types.js";
import { AppError } from "../../platform/lib/app-error.js";
import type { RateLimiter } from "../../platform/lib/rate-limiter.js";
import { rateLimit } from "../../platform/middleware/rate-limit.js";
import type { GithubService } from "./github.service.js";

/**
 * Serialises one NDJSON line.
 * @param event - Analysis event.
 * @returns JSON followed by a newline.
 */
function line(event: AnalysisEvent): string {
  return `${JSON.stringify(event)}\n`;
}

/**
 * Builds the GitHub router (mounted at `/api/github`).
 * @param service - GitHub service.
 * @param limiter - Rate limiter for this route group.
 * @returns Router.
 */
export function githubRoutes(service: GithubService, limiter: RateLimiter): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", rateLimit(limiter, "github"));

  router.post("/repos", async (c) => {
    const body = ReposRequestSchema.parse(await c.req.json());
    return c.json(await service.listRepos(body.username, body.roleId));
  });

  router.post("/analyze", async (c) => {
    const body = AnalyzeRequestSchema.parse(await c.req.json());
    if ((c.req.header("accept") ?? "").includes("application/json"))
      return c.json(await service.analyze(body));
    c.header("content-type", "application/x-ndjson; charset=utf-8");
    c.header("cache-control", "no-store");
    return stream(c, async (out) => {
      try {
        const data = await service.analyze(
          body,
          (stage, done, total) => void out.write(line({ type: "progress", stage, done, total })),
        );
        await out.write(line({ type: "result", data }));
      } catch (error) {
        // Headers are already sent, so failures travel as a final NDJSON line with a safe message.
        const appError = error instanceof AppError ? error : new AppError("INTERNAL");
        await out.write(line({ type: "error", code: appError.code, message: appError.message }));
      }
    });
  });

  return router;
}
