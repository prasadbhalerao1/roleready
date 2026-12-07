/**
 * @file Tests for bring-your-own-key providers: allowlisted endpoints, request shapes, JSON extraction, guards.
 * Owns: OpenAI-compatible and Anthropic transports (fetch mocked with MSW), byokPool rules, BYOK headers on routes.
 * Does not: call real providers.
 * Why: a student's key must reach only the provider they chose, and every reply still passes our checks.
 */
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../../app.js";
import { buildConfig } from "../../../platform/config/env.js";
import { createLogger } from "../../../platform/lib/logger.js";
import { AnthropicTransport, extractJson, OpenAiCompatibleTransport } from "./http-transports.js";
import { byokPool } from "./providers.js";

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

const request = {
  apiKey: "user-key",
  model: "m",
  system: "sys",
  user: "hello",
  jsonSchema: { type: "object" },
  maxOutputTokens: 50,
  signal: AbortSignal.timeout(5_000),
};

describe("transports", () => {
  it("calls OpenAI-compatible chat completions with the bearer key and extracts JSON", async () => {
    let auth: string | null = null;
    server.use(
      http.post("https://api.groq.com/openai/v1/chat/completions", ({ request: req }) => {
        auth = req.headers.get("authorization");
        return HttpResponse.json({
          choices: [{ message: { content: '```json\n{"ok":true}\n```' } }],
          usage: { prompt_tokens: 3, completion_tokens: 2 },
        });
      }),
    );
    const reply = await new OpenAiCompatibleTransport("https://api.groq.com/openai/v1").generate(
      request,
    );
    expect(reply).toEqual({ text: '{"ok":true}', inputTokens: 3, outputTokens: 2 });
    expect(auth).toBe("Bearer user-key");
  });

  it("calls Anthropic messages with x-api-key", async () => {
    let key: string | null = null;
    server.use(
      http.post("https://api.anthropic.com/v1/messages", ({ request: req }) => {
        key = req.headers.get("x-api-key");
        return HttpResponse.json({
          content: [{ type: "text", text: 'Here: {"ok":1}' }],
          usage: { input_tokens: 4, output_tokens: 1 },
        });
      }),
    );
    expect(await new AnthropicTransport().generate(request)).toEqual({
      text: '{"ok":1}',
      inputTokens: 4,
      outputTokens: 1,
    });
    expect(key).toBe("user-key");
  });

  it.each([
    [429, "quota"],
    [401, "auth"],
    [503, "overloaded"],
  ])("classifies HTTP %i as %s", async (status, kind) => {
    server.use(
      http.post(
        "https://api.openai.com/v1/chat/completions",
        () => new HttpResponse("nope", { status }),
      ),
    );
    await expect(
      new OpenAiCompatibleTransport("https://api.openai.com/v1").generate(request),
    ).rejects.toMatchObject({ kind });
  });

  it("treats unexpected payloads as upstream failures", async () => {
    server.use(
      http.post("https://api.openai.com/v1/chat/completions", () =>
        HttpResponse.json({ choices: [] }),
      ),
    );
    await expect(
      new OpenAiCompatibleTransport("https://api.openai.com/v1").generate(request),
    ).rejects.toMatchObject({ kind: "upstream" });
    server.use(
      http.post("https://api.anthropic.com/v1/messages", () => HttpResponse.json({ content: [] })),
    );
    await expect(new AnthropicTransport().generate(request)).rejects.toMatchObject({
      kind: "upstream",
    });
  });

  it("extracts the JSON object from surrounding text", () => {
    expect(extractJson('noise {"a":{"b":1}} trailing')).toBe('{"a":{"b":1}}');
    expect(extractJson("  plain  ")).toBe("plain");
  });
});

describe("byokPool", () => {
  it("refuses Ollama on a hosted server and missing keys for cloud providers", () => {
    expect(() => byokPool({ provider: "ollama", model: "qwen2.5:7b" }, false, Date.now)).toThrow(
      /run RoleReady locally/,
    );
    expect(() => byokPool({ provider: "openai", model: "gpt-4o-mini" }, false, Date.now)).toThrow(
      /Add an API key/,
    );
  });

  it("gives local models a longer budget and cloud providers the default", () => {
    expect(
      byokPool({ provider: "ollama", model: "qwen2.5:7b" }, true, Date.now).timeouts?.totalMs,
    ).toBe(90_000);
    expect(
      byokPool({ provider: "anthropic", model: "c", apiKey: "k" }, false, Date.now).timeouts,
    ).toBeUndefined();
    expect(
      byokPool({ provider: "gemini", model: "g", apiKey: "k" }, false, Date.now),
    ).toBeDefined();
  });
});

describe("BYOK on /api/ai/jd", () => {
  const ORIGIN = "https://roleready-web.vercel.app";
  const app = createApp({
    config: buildConfig({ ALLOWED_ORIGINS: ORIGIN, APP_URL: ORIGIN, NODE_ENV: "production" }),
    logger: createLogger("error", () => undefined),
    now: Date.now,
  });
  const post = (headers: Record<string, string>) =>
    app.request("/api/ai/jd", {
      method: "POST",
      body: JSON.stringify({
        roleId: "backend-developer",
        text: "You must have strong Node.js and Redis experience for this role.",
      }),
      headers: { "content-type": "application/json", origin: ORIGIN, ...headers },
    });

  it("uses the student's provider and still validates the reply", async () => {
    server.use(
      http.post("https://api.openai.com/v1/chat/completions", () =>
        HttpResponse.json({
          choices: [
            {
              message: { content: JSON.stringify({ requirements: [], unmapped: ["kubernetes"] }) },
            },
          ],
        }),
      ),
    );
    const res = await post({
      "x-llm-provider": "openai",
      "x-llm-model": "gpt-4o-mini",
      "x-llm-key": "sk-user",
    });
    expect(await res.json()).toMatchObject({ mode: "ai", unmapped: ["kubernetes"] });
  });

  it("rejects bad BYOK headers and hosted Ollama with 400", async () => {
    expect((await post({ "x-llm-provider": "skynet", "x-llm-model": "x" })).status).toBe(400);
    expect(
      (await post({ "x-llm-provider": "openai", "x-llm-model": "bad model!", "x-llm-key": "k" }))
        .status,
    ).toBe(400);
    expect((await post({ "x-llm-provider": "ollama", "x-llm-model": "qwen2.5:7b" })).status).toBe(
      400,
    );
  });
});
