/**
 * @file Tests for the Langfuse and log tracers.
 * Owns: event shape, batching, flush failure handling and the no-text guarantee.
 * Does not: reach Langfuse (fetch is injected).
 * Why: observability must never leak user text or break a request when the tracing backend is down.
 */
import { describe, expect, it } from "vitest";
import { createLogger } from "../lib/logger.js";
import { LangfuseTracer, logTracer, toIngestionEvents } from "./langfuse-tracer.js";
import { noopTracer, type GenerationRecord } from "./tracer.js";

const record: GenerationRecord = {
  promptId: "jd-extract",
  promptVersion: 1,
  model: "gemini-3.5-flash",
  latencyMs: 820,
  inputTokens: 900,
  outputTokens: 120,
  outcome: "ok",
  inputHash: "abcd1234abcd1234",
  inputLength: 2400,
};

describe("Langfuse tracer", () => {
  it("builds a trace and a generation with metadata only", () => {
    const events = toIngestionEvents(record, "2026-12-08T00:00:01.000Z");
    expect(events).toHaveLength(2);
    expect(JSON.stringify(events)).toContain('"name":"jd-extract.v1"');
    expect(JSON.stringify(events)).toContain('"startTime":"2026-12-08T00:00:00.180Z"');
    expect(
      JSON.stringify(
        toIngestionEvents({ ...record, outcome: "quota" }, "2026-12-08T00:00:01.000Z"),
      ),
    ).toContain("WARNING");
  });

  it("batches records and sends them with basic auth on flush", async () => {
    const sent: { url: string; auth: string | null; body: string }[] = [];
    const fakeFetch: typeof fetch = (url, init) => {
      sent.push({
        url: url instanceof URL ? url.href : typeof url === "string" ? url : url.url,
        auth: new Headers(init?.headers).get("authorization"),
        body: typeof init?.body === "string" ? init.body : "",
      });
      return Promise.resolve(new Response(null, { status: 207 }));
    };
    const tracer = new LangfuseTracer(
      { publicKey: "pk", secretKey: "sk", baseUrl: "https://lf.example" },
      createLogger("error", () => undefined),
      fakeFetch,
    );
    await tracer.flush();
    tracer.recordGeneration(record);
    tracer.recordGeneration(record);
    await tracer.flush();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe("https://lf.example/api/public/ingestion");
    expect(sent[0]?.auth).toBe(`Basic ${Buffer.from("pk:sk").toString("base64")}`);
    const payload: unknown = JSON.parse(sent[0]?.body ?? "{}");
    expect(payload).toHaveProperty("batch.length", 4);
  });

  it("logs and swallows delivery failures", async () => {
    const lines: string[] = [];
    const logger = createLogger("warn", (l) => lines.push(l));
    const rejecting = new LangfuseTracer(
      { publicKey: "p", secretKey: "s", baseUrl: "https://x" },
      logger,
      () => Promise.resolve(new Response(null, { status: 401 })),
    );
    rejecting.recordGeneration(record);
    await rejecting.flush();
    const unreachable = new LangfuseTracer(
      { publicKey: "p", secretKey: "s", baseUrl: "https://x" },
      logger,
      () => Promise.reject(new Error("down")),
    );
    unreachable.recordGeneration(record);
    await unreachable.flush();
    expect(lines.join(" ")).toContain("tracing.rejected");
    expect(lines.join(" ")).toContain("tracing.unreachable");
  });
});

describe("log and noop tracers", () => {
  it("writes generation records as structured logs", async () => {
    const lines: string[] = [];
    const tracer = logTracer(createLogger("info", (l) => lines.push(l)));
    tracer.recordGeneration(record);
    await tracer.flush();
    expect(JSON.parse(lines[0] ?? "{}")).toMatchObject({
      event: "ai.generation",
      outcome: "ok",
      model: "gemini-3.5-flash",
    });
    noopTracer.recordGeneration(record);
    await expect(noopTracer.flush()).resolves.toBeUndefined();
  });
});
