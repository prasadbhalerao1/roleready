/**
 * @file Langfuse tracer using the public ingestion REST API, plus a log-backed tracer.
 * Owns: buffering generation records and flushing them to Langfuse before the response ends.
 * Does not: send prompt or user text - records carry ids, hashes, lengths, model, latency, usage and outcome.
 * Why: D-047 - the ingestion endpoint needs only `fetch`, so tracing adds no dependencies and no cold-start
 * cost; when keys are absent the app uses the log tracer, which still records every outcome as JSON.
 */
import { randomUUID } from "node:crypto";
import type { Logger } from "../lib/logger.js";
import type { GenerationRecord, Tracer } from "./tracer.js";

/** Flush budget: tracing must never slow a response noticeably. */
const FLUSH_TIMEOUT_MS = 1_500;

/** Langfuse credentials and endpoint. */
export interface LangfuseOptions {
  publicKey: string;
  secretKey: string;
  baseUrl: string;
}

/**
 * Converts a record into Langfuse ingestion events (one trace + one generation).
 * @param record - Generation record.
 * @param at - ISO timestamp.
 * @returns Ingestion batch entries.
 */
export function toIngestionEvents(record: GenerationRecord, at: string): unknown[] {
  const traceId = randomUUID();
  const metadata = {
    outcome: record.outcome,
    promptVersion: record.promptVersion,
    inputHash: record.inputHash,
    inputLength: record.inputLength,
  };
  return [
    {
      id: randomUUID(),
      type: "trace-create",
      timestamp: at,
      body: { id: traceId, name: record.promptId, timestamp: at, metadata },
    },
    {
      id: randomUUID(),
      type: "generation-create",
      timestamp: at,
      body: {
        id: randomUUID(),
        traceId,
        name: `${record.promptId}.v${record.promptVersion}`,
        model: record.model,
        startTime: new Date(Date.parse(at) - record.latencyMs).toISOString(),
        endTime: at,
        usage: { input: record.inputTokens, output: record.outputTokens },
        level: record.outcome === "ok" || record.outcome === "cache" ? "DEFAULT" : "WARNING",
        metadata,
      },
    },
  ];
}

/** Buffers records and sends them to Langfuse on flush. */
export class LangfuseTracer implements Tracer {
  private batch: unknown[] = [];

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
    this.batch.push(...toIngestionEvents(record, new Date().toISOString()));
  }

  /** Sends buffered events; failures are logged and swallowed. */
  async flush(): Promise<void> {
    if (this.batch.length === 0) return;
    const batch = this.batch;
    this.batch = [];
    const auth = Buffer.from(`${this.options.publicKey}:${this.options.secretKey}`).toString(
      "base64",
    );
    try {
      const response = await this.fetchImpl(`${this.options.baseUrl}/api/public/ingestion`, {
        method: "POST",
        headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
        body: JSON.stringify({ batch }),
        signal: AbortSignal.timeout(FLUSH_TIMEOUT_MS),
      });
      if (!response.ok)
        this.logger.warn("tracing.rejected", { status: response.status, events: batch.length });
    } catch {
      this.logger.warn("tracing.unreachable", { events: batch.length });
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
