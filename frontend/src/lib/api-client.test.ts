/**
 * @file Tests for the API client: schema validation of replies, error mapping, NDJSON streaming and BYOK headers.
 * Owns: the contract between the SPA and the API as seen from the browser.
 * Does not: test server behaviour (backend route tests do).
 * Why: every network reply is untrusted; these tests prove malformed or hostile replies become designed errors.
 */
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { api, ApiError, errorMessage } from "./api-client.ts";

const server = setupServer();
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const analysis = {
  username: "octocat",
  roleId: "backend-developer",
  analyzedAt: "2026-12-08T03:00:00.000Z",
  repos: [],
  evidence: [],
  partial: false,
  notes: [],
};

describe("api client", () => {
  it("parses a valid reply", async () => {
    server.use(
      http.post("*/api/github/repos", () =>
        HttpResponse.json({ username: "octocat", repos: [], suggested: [] }),
      ),
    );
    await expect(api.repos({ username: "octocat" })).resolves.toEqual({
      username: "octocat",
      repos: [],
      suggested: [],
    });
  });

  it("maps server errors to their code, message and retry hint", async () => {
    server.use(
      http.post("*/api/github/repos", () =>
        HttpResponse.json(
          {
            error: {
              code: "GITHUB_RATE_LIMITED",
              message: "GitHub is limiting requests.",
              requestId: "r1",
              retryAfterSeconds: 90,
            },
          },
          { status: 429 },
        ),
      ),
    );
    const error = await api.repos({ username: "octocat" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      code: "GITHUB_RATE_LIMITED",
      details: { status: 429, requestId: "r1", retryAfterSeconds: 90 },
    });
    expect(errorMessage(error)).toBe("GitHub is limiting requests.");
  });

  it("rejects replies that do not match the schema", async () => {
    server.use(http.post("*/api/github/proof", () => HttpResponse.json({ unexpected: true })));
    await expect(
      api.proof({ username: "octocat", projectId: "p", repoUrl: "https://github.com/octocat/p" }),
    ).rejects.toMatchObject({ code: "BAD_RESPONSE" });
    server.use(http.post("*/api/github/repos", () => new HttpResponse("<html>", { status: 502 })));
    await expect(api.repos({ username: "octocat" })).rejects.toMatchObject({
      code: "BAD_RESPONSE",
      details: { status: 502 },
    });
  });

  it("reports network failures with a friendly message", async () => {
    server.use(http.post("*/api/github/repos", () => HttpResponse.error()));
    await expect(api.repos({ username: "octocat" })).rejects.toMatchObject({ code: "NETWORK" });
    expect(errorMessage(new Error("x"))).toBe("Something went wrong. Please try again.");
  });

  it("streams analysis progress and returns the result", async () => {
    const lines = [
      { type: "progress", stage: "fetching", done: 1, total: 2 },
      { type: "result", data: analysis },
    ]
      .map((l) => JSON.stringify(l))
      .join("\n");
    server.use(
      http.post(
        "*/api/github/analyze",
        // Mirrors the server: only an NDJSON Accept header gets the progress stream.
        ({ request }) =>
          new HttpResponse(
            request.headers.get("accept") === "application/x-ndjson" ? lines : "{}",
            {
              headers: { "content-type": "application/x-ndjson" },
            },
          ),
      ),
    );
    const onProgress = vi.fn();
    await expect(
      api.analyze(
        { username: "octocat", roleId: "backend-developer", repoNames: ["a"] },
        onProgress,
      ),
    ).resolves.toEqual(analysis);
    expect(onProgress).toHaveBeenCalledWith({
      type: "progress",
      stage: "fetching",
      done: 1,
      total: 2,
    });
  });

  it("turns a streamed error line or a missing result into ApiError", async () => {
    server.use(
      http.post(
        "*/api/github/analyze",
        () =>
          new HttpResponse(
            `${JSON.stringify({ type: "error", code: "GITHUB_UNAVAILABLE", message: "GitHub could not be reached." })}\n`,
          ),
      ),
    );
    await expect(
      api.analyze({ username: "octocat", roleId: "backend-developer", repoNames: ["a"] }, vi.fn()),
    ).rejects.toMatchObject({ code: "GITHUB_UNAVAILABLE" });
    server.use(
      http.post(
        "*/api/github/analyze",
        () =>
          new HttpResponse(
            `${JSON.stringify({ type: "progress", stage: "reading", done: 0, total: 1 })}\n`,
          ),
      ),
    );
    await expect(
      api.analyze({ username: "octocat", roleId: "backend-developer", repoNames: ["a"] }, vi.fn()),
    ).rejects.toMatchObject({ code: "BAD_RESPONSE" });
    server.use(
      http.post("*/api/github/analyze", () => new HttpResponse("<html>gateway timeout</html>\n")),
    );
    await expect(
      api.analyze({ username: "octocat", roleId: "backend-developer", repoNames: ["a"] }, vi.fn()),
    ).rejects.toMatchObject({ code: "BAD_RESPONSE" });
  });

  it("sends BYOK headers only when configured", async () => {
    const seen: (string | null)[] = [];
    server.use(
      http.post("*/api/ai/jd", ({ request }) => {
        seen.push(request.headers.get("x-llm-provider"), request.headers.get("x-llm-key"));
        return HttpResponse.json({ requirements: [], unmapped: [], mode: "keyword" });
      }),
      http.get("*/api/health", () =>
        HttpResponse.json({
          status: "ok",
          version: "1",
          github: true,
          ai: true,
          tracing: false,
        }),
      ),
    );
    await api.jd(
      { roleId: "backend-developer", text: "x".repeat(50) },
      { byok: { provider: "groq", model: "llama", apiKey: "k" } },
    );
    await api.jd({ roleId: "backend-developer", text: "x".repeat(50) });
    expect(seen).toEqual(["groq", "k", null, null]);
    await expect(api.health()).resolves.toMatchObject({ status: "ok" });
  });

  it("maps a malformed health reply to BAD_RESPONSE like every other call", async () => {
    server.use(http.get("*/api/health", () => HttpResponse.json({ status: "ok" })));
    await expect(api.health()).rejects.toMatchObject({
      code: "BAD_RESPONSE",
      details: { status: 200 },
    });
  });
});
