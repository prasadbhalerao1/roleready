/**
 * @file Langfuse tracer that sends OpenTelemetry (OTLP/HTTP JSON) spans, plus a log-backed tracer.
 * Owns: buffering generation records and flushing them to Langfuse before the response ends.
 * Does not: send prompt or user text - records carry ids, hashes, lengths, model, latency, usage and outcome.
 * Why: D-047 - posting to the endpoint needs only `fetch`, so tracing adds no dependencies and no cold-start cost.
 * D-064: Langfuse Cloud removed the legacy /api/public/ingestion API on 2026-11-16 (it answers 410), so spans go
 * to the OTLP endpoint. Without keys the app uses the log tracer, which still records every outcome as JSON.
 */
import { randomBytes } from "node:crypto";
import type { Logger } from "../lib/logger.js";
import type { GenerationRecord, Tracer } from "./tracer.js";

/**
 * Flush budget. A first request pays a TLS handshake to Langfuse (about 1 s measured from India), so 1.5 s dropped
 * traces; 2.5 s still caps the worst case when Langfuse is down.
 */
const FLUSH_TIMEOUT_MS = 2_500;
/** Langfuse's OTLP/HTTP trace endpoint (relative to the base URL). */
const OTLP_PATH = "/api/public/otel/v1/traces";
const NANOS_PER_MS = 1_000_000n;

/** Langfuse credentials and endpoint. */
export interface LangfuseOptions {
  publicKey: string;
  secretKey: string;
  baseUrl: string;
}

/** One OTLP key/value attribute. */
interface OtlpAttribute {
  key: string;
  value: { stringValue: string } | { intValue: string };
}

/**
 * Builds OTLP attributes, skipping undefined values.
 * @param entries - Attribute names and values.
 * @returns OTLP attribute list.
 */
function attributes(entries: Record<string, string | number | undefined>): OtlpAttribute[] {
  return Object.entries(entries).flatMap(([key, value]): OtlpAttribute[] => {
    if (value === undefined) return [];
    return [
      {
        key,
        value: typeof value === "number" ? { intValue: String(value) } : { stringValue: value },
      },
    ];
  });
}

/**
 * Converts a record into one OTLP span that Langfuse reads as a generation inside its own trace.
 * @param record - Generation record.
 * @param endMs - End time in epoch milliseconds.
 * @returns OTLP span.
 * @example toOtlpSpan(record, Date.now()).name // "jd-extract.v1"
 */
export function toOtlpSpan(record: GenerationRecord, endMs: number): Record<string, unknown> {
  const failed = record.outcome !== "ok" && record.outcome !== "cache";
  return {
    traceId: randomBytes(16).toString("hex"),
    spanId: randomBytes(8).toString("hex"),
    name: `${record.promptId}.v${String(record.promptVersion)}`,
    kind: 1,
    startTimeUnixNano: String(BigInt(Math.round(endMs - record.latencyMs)) * NANOS_PER_MS),
    endTimeUnixNano: String(BigInt(Math.round(endMs)) * NANOS_PER_MS),
    attributes: attributes({
      "langfuse.observation.type": "generation",
      "langfuse.trace.name": record.promptId,
      "langfuse.observation.level": failed ? "WARNING" : "DEFAULT",
      "gen_ai.request.model": record.model,
      "gen_ai.usage.input_tokens": record.inputTokens,
      "gen_ai.usage.output_tokens": record.outputTokens,
      "langfuse.observation.metadata.outcome": record.outcome,
      "langfuse.observation.metadata.promptVersion": record.promptVersion,
      "langfuse.observation.metadata.inputHash": record.inputHash,
      "langfuse.observation.metadata.inputLength": record.inputLength,
    }),
  };
}

/** Buffers records and sends them to Langfuse on flush. */
export class LangfuseTracer implements Tracer {
  private spans: Record<string, unknown>[] = [];

  /**
   * @param options - Keys and base URL.
   * @param logger - Logger for delivery failures (never blocks the request).
   * @param fetchImpl - Injectable fetch.
   */
  constructor(
    private readonly options: LangfuseOptions,
    private readonly logger: Logger,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  /**
   * Buffers one record.
   * @param record - Generation record.
   */
  recordGeneration(record: GenerationRecord): void {
    this.spans.push(toOtlpSpan(record, Date.now()));
  }

  /** Sends buffered events; failures are logged and swallowed. */
  async flush(): Promise<void> {
    if (this.spans.length === 0) return;
    const spans = this.spans;
    this.spans = [];
    const auth = Buffer.from(`${this.options.publicKey}:${this.options.secretKey}`).toString(
      "base64",
    );
    try {
      const response = await this.fetchImpl(`${this.options.baseUrl}${OTLP_PATH}`, {
        method: "POST",
        headers: {
          authorization: `Basic ${auth}`,
          "content-type": "application/json",
          "x-langfuse-ingestion-version": "4",
        },
        body: JSON.stringify({
          resourceSpans: [
            {
              resource: { attributes: attributes({ "service.name": "roleready-api" }) },
              scopeSpans: [{ scope: { name: "roleready" }, spans }],
            },
          ],
        }),
        signal: AbortSignal.timeout(FLUSH_TIMEOUT_MS),
      });
      if (!response.ok)
        this.logger.warn("tracing.rejected", { status: response.status, events: spans.length });
    } catch {
      this.logger.warn("tracing.unreachable", { events: spans.length });
    }
  }
}

/**
 * Tracer that writes each generation as a structured log line (used without Langfuse keys).
 * @param logger - Structured logger.
 * @returns Tracer.
 */
export function logTracer(logger: Logger): Tracer {
  return {
    recordGeneration: (record) => {
      logger.info("ai.generation", { ...record });
    },
    flush: () => Promise.resolve(),
  };
}
