/**
 * @file Tracing interface for AI calls, with a no-op implementation.
 * Owns: the `Tracer` contract and `NoopTracer`.
 * Does not: record prompt or user text (only ids, hashes, lengths, model, latency, usage and outcome).
 * Why: observability must never become a data leak; Langfuse plugs in behind this interface when configured.
 */

/** One recorded model call. */
export interface GenerationRecord {
  promptId: string;
  promptVersion: number;
  model: string | undefined;
  latencyMs: number;
  inputTokens: number | undefined;
  outputTokens: number | undefined;
  /** ok | cache | disabled | budget | quota | timeout | schema_fail | grounding_fail | upstream */
  outcome: string;
  inputHash: string;
  inputLength: number;
}

/** Records AI calls. */
export interface Tracer {
  recordGeneration: (record: GenerationRecord) => void;
  /** Flushes pending data before a serverless response ends. */
  flush: () => Promise<void>;
}

/** Tracer used when Langfuse keys are absent. */
export const noopTracer: Tracer = {
  recordGeneration: () => undefined,
  flush: () => Promise.resolve(),
};
