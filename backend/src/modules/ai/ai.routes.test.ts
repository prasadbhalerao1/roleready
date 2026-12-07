/**
 * @file Route tests for `/api/ai/jd` and `/api/ai/briefing` with a fake LLM transport.
 * Owns: keyword/template fallbacks without keys, AI merge (keyword wins ties), grounding rejection, body limit.
 * Does not: call a real model.
 * Why: Gate 3 - with no key the endpoints still answer, labelled with their mode.
 */
import { describe, expect, it } from "vitest";
import { BriefingResponseSchema, JdResponseSchema } from "@roleready/shared/schemas/ai";
import { createApp } from "../../app.js";
import { buildConfig } from "../../platform/config/env.js";
import { createLogger } from "../../platform/lib/logger.js";
import type { LlmTransport } from "./llm/transport.js";

const ORIGIN = "https://roleready-web.vercel.app";
const JD =
  "Backend intern. You must have strong Node.js and PostgreSQL experience. You will also own our caching layer with Redis. Kafka is a plus.";

/**
 * App with an optional scripted transport.
 * @param replies - Model replies in order (undefined → no API keys configured).
 * @returns POST helper.
 */
function setup(replies?: string[]) {
  const config = buildConfig({
    ALLOWED_ORIGINS: ORIGIN,
    APP_URL: ORIGIN,
    ...(replies ? { GEMINI_API_KEYS: "k1" } : {}),
  });
  const transport: LlmTransport = {
    generate: () =>
      Promise.resolve({ text: replies?.shift() ?? "{}", inputTokens: 1, outputTokens: 1 }),
  };
  const app = createApp({
    config,
    logger: createLogger("error", () => undefined),
    now: Date.now,
    llmTransport: transport,
  });
  return (path: string, body: unknown) =>
    app.request(path, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", origin: ORIGIN },
    });
}

describe("POST /api/ai/jd", () => {
  it("uses keyword matching with a labelled note when no key is configured", async () => {
    const res = JdResponseSchema.parse(
      await (await setup()("/api/ai/jd", { roleId: "backend-developer", text: JD })).json(),
    );
    expect(res.mode).toBe("keyword");
    expect(res.note).toMatch(/not configured/);
    expect(res.requirements.map((r) => [r.skillId, r.emphasis])).toEqual(
      expect.arrayContaining([
        ["nodejs", "must"],
        ["postgresql", "must"],
        ["redis", "mentioned"],
      ]),
    );
    expect(res.unmapped).toContain("kafka");
  });

  it("adds AI-only requirements but keeps keyword results on ties", async () => {
    const ai = JSON.stringify({
      requirements: [
        { skillId: "redis", emphasis: "must", quote: "own our caching layer with Redis" },
        { skillId: "system-design", emphasis: "mentioned", quote: "own our caching layer" },
      ],
      unmapped: ["internship"],
    });
    const res = JdResponseSchema.parse(
      await (await setup([ai])("/api/ai/jd", { roleId: "backend-developer", text: JD })).json(),
    );
    expect(res.mode).toBe("ai");
    expect(res.requirements.find((r) => r.skillId === "redis")).toMatchObject({
      emphasis: "mentioned",
      origin: "keyword",
    });
    expect(res.requirements.find((r) => r.skillId === "system-design")).toMatchObject({
      origin: "ai",
    });
    expect(res.unmapped).toEqual(expect.arrayContaining(["kafka", "internship"]));
  });

  it("validates input and rejects unknown roles", async () => {
    const post = setup();
    expect(
      (await post("/api/ai/jd", { roleId: "backend-developer", text: "too short" })).status,
    ).toBe(400);
    expect((await post("/api/ai/jd", { roleId: "pilot", text: JD })).status).toBe(400);
    expect(
      (await post("/api/ai/jd", { roleId: "backend-developer", text: "x".repeat(12_001) })).status,
    ).toBe(400);
    expect(
      (await post("/api/ai/jd", { roleId: "backend-developer", text: "x".repeat(40_000) })).status,
    ).toBe(413);
  });
});

describe("POST /api/ai/briefing", () => {
  const body = {
    roleId: "backend-developer",
    weeklyHours: 6,
    topGaps: [{ skillId: "testing", band: "critical", reasons: ["Core for Backend Developer"] }],
    strengths: [
      {
        skillId: "express",
        level: "implementation",
        evidenceId: "express-routes:api:src/routes.js",
      },
    ],
    nextSkillId: "testing",
    recommendedProjectId: "be-url-shortener",
  };

  it("returns the template without a key", async () => {
    const res = BriefingResponseSchema.parse(
      await (await setup()("/api/ai/briefing", body)).json(),
    );
    expect(res.mode).toBe("template");
    expect(res.citations).toEqual(["express-routes:api:src/routes.js"]);
    expect(res.paragraphs.join(" ")).toContain("Production-Style URL Shortener");
  });

  it("returns grounded AI paragraphs and falls back when grounding fails", async () => {
    const good = JSON.stringify({
      paragraphs: [
        "Your Express routes show real API work [E:express-routes:api:src/routes.js].",
        "Testing is the next step for you.",
      ],
    });
    const ok = BriefingResponseSchema.parse(
      await (await setup([good])("/api/ai/briefing", body)).json(),
    );
    expect(ok).toMatchObject({ mode: "ai", citations: ["express-routes:api:src/routes.js"] });
    const bad = JSON.stringify({ paragraphs: ["You are 95% job-ready.", "Guaranteed offer."] });
    const fallback = BriefingResponseSchema.parse(
      await (await setup([bad])("/api/ai/briefing", body)).json(),
    );
    expect(fallback.mode).toBe("template");
  });

  it("rejects personal text fields and unknown roles", async () => {
    const post = setup();
    expect((await post("/api/ai/briefing", { ...body, resumeText: "my resume" })).status).toBe(400);
    expect((await post("/api/ai/briefing", { ...body, roleId: "pilot" })).status).toBe(400);
  });
});
