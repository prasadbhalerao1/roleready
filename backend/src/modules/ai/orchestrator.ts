/**
 * @file Guarded AI pipeline: guard → cache → prompt → call → parse → validate → ground → result or reason.
 * Owns: the daily budget, the JD cache, schema validation, grounding and tracing of every call.
 * Does not: fall back by itself - callers use the deterministic path when `ok` is false (AI_ORCHESTRATION.md).
 * Why: principle 1 - model output is untrusted; it reaches a student only after it is valid and grounded.
 */
import { z } from "zod";
import {
  AI_ATTEMPT_TIMEOUT_MS,
  AI_DEADLINE_MS,
  JD_CACHE_TTL_MS,
} from "../../platform/config/limits.js";
import { sha256 } from "../../platform/lib/hash.js";
import { LruCache } from "../../platform/lib/lru-cache.js";
import type { Tracer } from "../../platform/observability/tracer.js";
import type { GeminiPool } from "./llm/gemini-pool.js";
import { LlmFailure } from "./llm/transport.js";
import type { PromptModule } from "./prompts/prompt-module.js";

/** Why the deterministic path was used. */
export type FallbackReason =
  "disabled" | "budget" | "quota" | "timeout" | "schema_fail" | "grounding_fail" | "upstream";

/** Orchestrator outcome. */
export type RunResult<O> =
  { ok: true; data: O; model: string; cached: boolean } | { ok: false; reason: FallbackReason };

/** Model and token usage of one call. */
interface Usage {
  model: string;
  inputTokens?: number | undefined;
  outputTokens?: number | undefined;
}

/** Records an outcome. */
type TraceFn = (outcome: string, usage?: Usage) => void;

/**
 * Records a fallback outcome and returns it.
 * @param trace - Trace function.
 * @param reason - Fallback reason.
 * @param usage - Usage when a model answered.
 * @returns The failure result.
 */
function fail(
  trace: TraceFn,
  reason: FallbackReason,
  usage?: Usage,
): { ok: false; reason: FallbackReason } {
  trace(reason, usage);
  return { ok: false, reason };
}

/** Cached results kept per instance. */
const CACHE_SIZE = 200;

/** Runs prompt modules through the key pool with all guards. */
export class AiOrchestrator {
  private readonly cache: LruCache<{ data: unknown; model: string }>;
  private day = "";
  private used = 0;

  /**
   * @param pool - Key/model pool, or undefined when no key is configured.
   * @param tracer - Tracer (no-op without Langfuse keys).
   * @param dailyLimit - Maximum real model calls per UTC day on this instance.
   * @param now - Clock.
   */
  constructor(
    private readonly pool: GeminiPool | undefined,
    private readonly tracer: Tracer,
    private readonly dailyLimit: number,
    private readonly now: () => number = Date.now,
  ) {
    this.cache = new LruCache(CACHE_SIZE, JD_CACHE_TTL_MS, now);
  }

  /**
   * Runs one prompt.
   * @param prompt - Versioned prompt module.
   * @param input - Server-built input.
   * @returns Validated, grounded data or the reason to fall back.
   */
  async run<I, O>(prompt: PromptModule<I, O>, input: I): Promise<RunResult<O>> {
    const user = prompt.buildUser(input);
    const trace = this.tracerFor(prompt, user);
    if (!this.pool) return fail(trace, "disabled");
    const key = prompt.cacheKey?.(input);
    const schema = prompt.schema(input);
    const hit = this.fromCache(key, schema);
    if (hit) {
      trace("cache", { model: hit.model });
      return hit;
    }
    if (!this.consumeBudget()) return fail(trace, "budget");
    const outcome = await this.callModel(this.pool, { prompt, user, schema, input });
    if (!outcome.ok) return fail(trace, outcome.reason, outcome.usage);
    if (key) this.cache.set(key, { data: outcome.data, model: outcome.usage.model });
    trace("ok", outcome.usage);
    return { ok: true, data: outcome.data, model: outcome.usage.model, cached: false };
  }

  /**
   * Returns a still-valid cached result.
   * @param key - Cache key, if the prompt is cacheable.
   * @param schema - Output schema (cached data is re-validated).
   * @returns Cached success, or undefined.
   */
  private fromCache<O>(
    key: string | undefined,
    schema: z.ZodType<O>,
  ): { ok: true; data: O; model: string; cached: true } | undefined {
    const hit = key ? this.cache.get(key) : undefined;
    const parsed = hit ? schema.safeParse(hit.data) : undefined;
    return hit && parsed?.success
      ? { ok: true, data: parsed.data, model: hit.model, cached: true }
      : undefined;
  }

  /**
   * Calls the pool, then parses, validates and grounds the reply.
   * @param pool - Key/model pool.
   * @param call - Prompt module, built user message, output schema and input (for grounding).
   * @param call.prompt - Prompt module.
   * @param call.user - Built user message.
   * @param call.schema - Output schema.
   * @param call.input - Prompt input.
   * @returns Grounded data or a failure reason, with usage when a model answered.
   */
  private async callModel<I, O>(
    pool: GeminiPool,
    {
      prompt,
      user,
      schema,
      input,
    }: { prompt: PromptModule<I, O>; user: string; schema: z.ZodType<O>; input: I },
  ): Promise<
    { ok: true; data: O; usage: Usage } | { ok: false; reason: FallbackReason; usage?: Usage }
  > {
    const request = {
      system: prompt.system,
      user,
      jsonSchema: z.toJSONSchema(prompt.modelSchema),
      maxOutputTokens: prompt.maxOutputTokens,
    };
    const reply = await pool
      .call(
        request,
        pool.timeouts?.totalMs ?? AI_DEADLINE_MS,
        pool.timeouts?.attemptMs ?? AI_ATTEMPT_TIMEOUT_MS,
      )
      .catch((error: unknown) =>
        error instanceof LlmFailure ? error : new LlmFailure("upstream"),
      );
    if (reply instanceof LlmFailure) {
      return {
        ok: false,
        reason: reply.kind === "quota" || reply.kind === "timeout" ? reply.kind : "upstream",
      };
    }
    const usage: Usage = {
      model: reply.model,
      inputTokens: reply.inputTokens,
      outputTokens: reply.outputTokens,
    };
    const parsed = schema.safeParse(safeJson(reply.text));
    if (!parsed.success) return { ok: false, reason: "schema_fail", usage };
    const grounded = prompt.ground(parsed.data, input);
    return grounded === null
      ? { ok: false, reason: "grounding_fail", usage }
      : { ok: true, data: grounded, usage };
  }

  /**
   * Returns a function that records one generation outcome for this call.
   * @param prompt - Prompt module.
   * @param user - User message (only its hash and length are recorded).
   * @returns Trace function.
   */
  private tracerFor<I, O>(prompt: PromptModule<I, O>, user: string): TraceFn {
    const started = this.now();
    return (outcome, usage) => {
      this.tracer.recordGeneration({
        promptId: prompt.id,
        promptVersion: prompt.version,
        model: usage?.model,
        latencyMs: this.now() - started,
        inputTokens: usage?.inputTokens,
        outputTokens: usage?.outputTokens,
        outcome,
        inputHash: sha256(user).slice(0, 16),
        inputLength: user.length,
      });
    };
  }

  /**
   * Counts one call against the per-UTC-day budget.
   * @returns False when the budget is spent.
   */
  private consumeBudget(): boolean {
    const today = new Date(this.now()).toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.used = 0;
    }
    if (this.used >= this.dailyLimit) return false;
    this.used += 1;
    return true;
  }
}

/**
 * Parses JSON without throwing.
 * @param text - Model text.
 * @returns Parsed value or undefined.
 */
function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
