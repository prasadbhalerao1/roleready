/**
 * @file Tests for the API index (`/`, `/api`) and the helpful 404.
 * Owns: HTML vs JSON negotiation, the CSP hash for the page stylesheet, and that every listed route exists.
 * Does not: test the routes' behaviour.
 * Why: the index is the first thing a reviewer sees on the API host; it must render and must not drift from reality.
 */
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildConfig } from "../../platform/config/env.js";
import { createLogger } from "../../platform/lib/logger.js";
import { ENDPOINTS, INDEX_STYLE_HASH } from "./api-index.js";

const app = createApp({
  config: buildConfig({ APP_URL: "https://roleready-web.vercel.app" }),
  logger: createLogger("error", () => undefined),
  now: Date.now,
});

describe("API index", () => {
  it("serves an HTML guide to browsers with a hash-allowed stylesheet and no scripts", async () => {
    const res = await app.request("/", { headers: { accept: "text/html" } });
    const html = await res.text();
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(html).toContain("RoleReady API");
    expect(html).not.toContain("<script");
    expect(res.headers.get("content-security-policy")).toContain(INDEX_STYLE_HASH);
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
  });

  it("serves JSON to tools on /api", async () => {
    const body: unknown = await (await app.request("/api")).json();
    expect(body).toMatchObject({ name: "RoleReady API", endpoints: ENDPOINTS });
  });

  it("documents only endpoints that exist", async () => {
    for (const endpoint of ENDPOINTS) {
      const res = await app.request(endpoint.path, {
        method: endpoint.method,
        headers: { "content-type": "application/json" },
        body: endpoint.method === "GET" ? null : "{}",
      });
      expect(res.status, endpoint.path).not.toBe(404);
    }
  });

  it("points unknown routes to the index", async () => {
    const body: unknown = await (await app.request("/api/nope")).json();
    expect(JSON.stringify(body)).toContain("See /api for the list of endpoints");
  });
});
