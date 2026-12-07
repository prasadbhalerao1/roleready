/**
 * @file Composition tests: the app wires tracing, AI and GitHub modules correctly for each configuration.
 * Owns: Langfuse vs log tracer selection, AI disabled without keys, health flags.
 * Does not: test individual modules.
 * Why: configuration mistakes only show up when the app is assembled, so assemble it in every mode.
 */
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { buildConfig } from "./platform/config/env.js";
import { createLogger } from "./platform/lib/logger.js";

const ORIGIN = "https://roleready-web.vercel.app";

describe("createApp", () => {
  it("reports configured integrations on /api/health", async () => {
    const config = buildConfig({
      APP_URL: ORIGIN,
      GITHUB_TOKEN: "t",
      GEMINI_API_KEYS: "k",
      LANGFUSE_PUBLIC_KEY: "pk",
      LANGFUSE_SECRET_KEY: "sk",
      DATABASE_URL: "postgres://x",
    });
    const app = createApp({
      config,
      logger: createLogger("error", () => undefined),
      now: Date.now,
    });
    expect(await (await app.request("/api/health")).json()).toMatchObject({
      github: true,
      ai: true,
      db: true,
      tracing: true,
    });
  });

  it("logs AI generations when Langfuse is not configured", async () => {
    const lines: string[] = [];
    const config = buildConfig({ APP_URL: ORIGIN, GEMINI_API_KEYS: "k" });
    const app = createApp({
      config,
      logger: createLogger("info", (l) => lines.push(l)),
      now: Date.now,
      llmTransport: {
        generate: () => Promise.resolve({ text: "{}", inputTokens: 1, outputTokens: 1 }),
      },
    });
    await app.request("/api/ai/jd", {
      method: "POST",
      body: JSON.stringify({
        roleId: "backend-developer",
        text: "You must know Node.js and PostgreSQL for this backend role.",
      }),
      headers: { "content-type": "application/json", origin: ORIGIN },
    });
    expect(lines.some((l) => l.includes('"ai.generation"') && l.includes('"schema_fail"'))).toBe(
      true,
    );
  });
});
