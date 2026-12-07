/**
 * @file Integration and unit tests for the platform layer: config, errors, logging, cache, limiter, middleware.
 * Owns: headers, origin/content-type guard, body limit, rate limit, error mapping, request ids, health.
 * Does not: test feature modules.
 * Why: every module inherits these protections; they must hold before any feature is mounted.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ErrorBodySchema } from "@roleready/shared/schemas/common";
import { createApp } from "../app.js";
import { buildConfig } from "./config/env.js";
import { AppError } from "./lib/app-error.js";
import { safeEqual, sha256 } from "./lib/hash.js";
import { createLogger } from "./lib/logger.js";
import { LruCache } from "./lib/lru-cache.js";
import { RateLimiter } from "./lib/rate-limiter.js";
import { clientAddress, rateLimit } from "./middleware/rate-limit.js";

const ORIGIN = "https://roleready-web.vercel.app";
const config = buildConfig({ ALLOWED_ORIGINS: ORIGIN, APP_URL: ORIGIN, NODE_ENV: "test" });
const lines: string[] = [];
const logger = createLogger("debug", (line) => lines.push(line));

/**
 * Fresh app with a few probe routes for middleware behaviour.
 * @returns App instance.
 */
function testApp() {
  const app = createApp({ config, logger, now: Date.now });
  const limiter = new RateLimiter(2);
  app.post("/api/echo", async (c) => c.json(await c.req.json()));
  app.get("/api/limited", rateLimit(limiter, "test"), (c) => c.json({ ok: true }));
  app.get("/api/boom", () => {
    throw new Error("secret internal detail");
  });
  app.get("/api/zod", (c) => c.json(z.string().parse(1)));
  return app;
}

const post = (body: string, headers: Record<string, string> = {}) =>
  testApp().request("/api/echo", {
    method: "POST",
    body,
    headers: { "content-type": "application/json", origin: ORIGIN, ...headers },
  });

describe("config", () => {
  it("derives feature flags and treats empty secrets as absent", () => {
    const c = buildConfig({
      GITHUB_TOKEN: "",
      GEMINI_API_KEYS: "a, b ,",
      APP_URL: "https://x.example/path",
    });
    expect(c.features).toEqual({ github: false, ai: true, db: false, auth: false, tracing: false });
    expect(c.GEMINI_API_KEYS).toEqual(["a", "b"]);
    expect(c.GEMINI_MODELS).toEqual(["gemini-3.5-flash", "gemini-3.5-flash-lite"]);
    expect(c.allowedOrigins).toEqual(["https://x.example"]);
  });

  it("enables auth only with database, app credentials and a long session secret", () => {
    const full = {
      DATABASE_URL: "postgres://x",
      GITHUB_CLIENT_ID: "id",
      GITHUB_CLIENT_SECRET: "s",
      SESSION_SECRET: "x".repeat(32),
    };
    expect(buildConfig(full).features.auth).toBe(true);
    expect(() => buildConfig({ ...full, SESSION_SECRET: "short" })).toThrow();
    expect(() => buildConfig({ NODE_ENV: "staging" })).toThrow();
  });
});

describe("security middleware", () => {
  it("sets security headers and echoes a request id", async () => {
    const res = await testApp().request("/api/health");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("strict-transport-security")).toContain("max-age=63072000");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("reports health with feature flags", async () => {
    const res = await testApp().request("/api/health");
    expect(await res.json()).toMatchObject({
      status: "ok",
      github: false,
      ai: false,
      db: false,
      tracing: false,
    });
  });

  it("accepts same-origin JSON and requests without an Origin header", async () => {
    expect((await post('{"a":1}')).status).toBe(200);
    const noOrigin = await testApp().request("/api/echo", {
      method: "POST",
      body: "{}",
      headers: { "content-type": "application/json" },
    });
    expect(noOrigin.status).toBe(200);
  });

  it("rejects a foreign origin with 403", async () => {
    const res = await post("{}", { origin: "https://evil.example" });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "FORBIDDEN_ORIGIN" } });
  });

  it("rejects form posts with 415", async () => {
    const res = await post("a=1", { "content-type": "application/x-www-form-urlencoded" });
    expect(res.status).toBe(415);
  });

  it("rejects oversize bodies with 413", async () => {
    const res = await post(JSON.stringify({ x: "a".repeat(20_000) }));
    expect(res.status).toBe(413);
  });

  it("rate limits with 429 and Retry-After", async () => {
    const app = testApp();
    const hit = () =>
      app.request("/api/limited", { headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" } });
    expect((await hit()).status).toBe(200);
    expect((await hit()).status).toBe(200);
    const limited = await hit();
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(
      (await app.request("/api/limited", { headers: { "x-forwarded-for": "198.51.100.1" } }))
        .status,
    ).toBe(200);
  });
});

describe("error handling", () => {
  it("returns 500 without leaking the message or a stack, and logs safely", async () => {
    const res = await testApp().request("/api/boom");
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(text).not.toContain("secret internal detail");
    expect(text).not.toContain("at ");
    const body = ErrorBodySchema.parse(JSON.parse(text));
    expect(body.error.code).toBe("INTERNAL");
    expect(body.error.requestId).toBe(res.headers.get("x-request-id"));
    expect(lines.some((l) => l.includes('"request.failed"'))).toBe(true);
  });

  it("maps zod errors and malformed JSON to 400 and unknown routes to 404", async () => {
    expect((await testApp().request("/api/zod")).status).toBe(400);
    expect((await post("{not json")).status).toBe(400);
    const missing = await testApp().request("/api/nope");
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("builds AppErrors from the catalogue", () => {
    const error = new AppError("GITHUB_RATE_LIMITED", { retryAfterSeconds: 30 });
    expect(error.status).toBe(429);
    expect(error.message).toMatch(/GitHub/);
    expect(new AppError("INTERNAL", { message: "custom" }).message).toBe("custom");
  });
});

describe("platform libraries", () => {
  it("logs JSON at or above the level and redacts sensitive keys", () => {
    const out: string[] = [];
    const log = createLogger("info", (l) => out.push(l));
    log.debug("hidden");
    log.warn("visible", { token: "fake-token-value", repos: 3, readmeText: "x" });
    expect(out).toHaveLength(1);
    expect(JSON.parse(out[0] ?? "{}")).toMatchObject({
      level: "warn",
      event: "visible",
      token: "[redacted]",
      repos: 3,
      readmeText: "[redacted]",
    });
  });

  it("evicts least recently used entries and expires old ones", () => {
    let time = 0;
    const cache = new LruCache<number>(2, 100, () => time);
    cache.set("a", 1);
    cache.set("b", 2);
    expect(cache.get("a")).toBe(1);
    cache.set("c", 3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.size).toBe(2);
    time = 150;
    expect(cache.get("a")).toBeUndefined();
  });

  it("refills tokens over time", () => {
    let time = 0;
    const limiter = new RateLimiter(60, () => time);
    for (let i = 0; i < 60; i += 1) expect(limiter.take("k").allowed).toBe(true);
    expect(limiter.take("k")).toEqual({ allowed: false, retryAfterSeconds: 1 });
    time = 1_000;
    expect(limiter.take("k").allowed).toBe(true);
  });

  it("hashes and compares safely, and picks the client address", () => {
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(safeEqual("a", "a")).toBe(true);
    expect(safeEqual("a", "ab")).toBe(false);
    expect(clientAddress(() => undefined)).toBe("local");
    expect(clientAddress((n) => (n === "x-real-ip" ? "1.2.3.4" : undefined))).toBe("1.2.3.4");
  });
});
