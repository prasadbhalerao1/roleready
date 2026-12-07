/**
 * @file Integration test for the health route.
 * Owns: asserting the health contract through the composed app.
 * Does not: start a network server (uses app.request).
 * Why: the deploy smoke check depends on this response shape.
 */
import { describe, expect, it } from "vitest";
import { HealthResponseSchema } from "@roleready/shared/schemas/health";
import { app } from "./app.js";

describe("GET /api/health", () => {
  it("returns a valid health body", async () => {
    const response = await app.request("/api/health");
    expect(response.status).toBe(200);
    expect(HealthResponseSchema.safeParse(await response.json()).success).toBe(true);
  });

  it("returns 404 for unknown API routes", async () => {
    const response = await app.request("/api/nope");
    expect(response.status).toBe(404);
  });
});
