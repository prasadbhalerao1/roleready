/**
 * @file Key pool and model chain with cooldowns (AI_ORCHESTRATION step 4).
 * Owns: picking (model, key) pairs, cooling down exhausted pairs, and the overall deadline.
 * Does not: build prompts or validate output.
 * Why: free-tier quotas are per key and per model; rotating keys and falling back to a lighter model keeps
 * AI available longer, while a hard deadline keeps the request fast. Keys are only ever logged as `key#i`.
 */
import { LlmFailure, type LlmReply, type LlmRequest, type LlmTransport } from "./transport.js";

/** Successful pooled call. */
export interface PooledReply extends LlmReply {
  model: string;
  keyIndex: number;
  attempts: number;
}

/** Cooldown when a provider gives no hint for a per-minute quota. */
const DEFAULT_COOLDOWN_MS = 60_000;
/** Invalid keys are parked for an hour. */
const AUTH_COOLDOWN_MS = 60 * 60_000;

/**
 * Milliseconds until the next UTC midnight (daily quotas reset then).
 * @param now - Current time in ms.
 * @returns Milliseconds.
 */
function untilUtcMidnight(now: number): number {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  return next.getTime() - now;
}

/** Time budget for one prompt run. */
export interface PoolTimeouts {
  totalMs: number;
  attemptMs: number;
}

/** Rotates keys and models with cooldowns. */
export class GeminiPool {
  private readonly coolUntil = new Map<string, number>();
  /** Overrides the default budget (local models are slower; see providers.ts). */
  timeouts: PoolTimeouts | undefined;

  /**
   * @param transport - Performs single calls.
   * @param keys - API keys (order = preference).
   * @param models - Model chain (order = preference).
   * @param now - Clock.
   */
  constructor(
    private readonly transport: LlmTransport,
    private readonly keys: readonly string[],
    private readonly models: readonly string[],
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * Calls the first available (model, key) pair, moving on per failure class until success or the deadline.
   * @param request - Request without key, model and signal.
   * @param deadlineMs - Total time budget.
   * @param attemptTimeoutMs - Per-attempt timeout.
   * @returns The reply and which model/key answered.
   * @throws {LlmFailure} "quota" when every pair is cooling down; "timeout" when the deadline passes; otherwise the last failure.
   */
  async call(
    request: Omit<LlmRequest, "apiKey" | "model" | "signal">,
    deadlineMs: number,
    attemptTimeoutMs: number,
  ): Promise<PooledReply> {
    const started = this.now();
    let last: LlmFailure = new LlmFailure("quota");
    let attempts = 0;
    for (const model of this.models) {
      for (const [keyIndex, apiKey] of this.keys.entries()) {
        if ((this.coolUntil.get(`${model}#${keyIndex}`) ?? 0) > this.now()) continue;
        const remaining = deadlineMs - (this.now() - started);
        if (remaining <= 0) throw new LlmFailure("timeout");
        attempts += 1;
        const signal = AbortSignal.timeout(Math.min(attemptTimeoutMs, remaining));
        const outcome = await this.transport
          .generate({ ...request, apiKey, model, signal })
          .catch((error: unknown) =>
            error instanceof LlmFailure ? error : new LlmFailure("upstream"),
          );
        if (!(outcome instanceof LlmFailure)) return { ...outcome, model, keyIndex, attempts };
        last = outcome;
        if (this.react(outcome, model, keyIndex) === "next-model") break;
      }
    }
    throw last;
  }

  /**
   * Applies cooldowns for a failure and says where to go next.
   * @param failure - Classified failure.
   * @param model - Model that failed.
   * @param keyIndex - Key that failed.
   * @returns "next-key" to try another key on the same model, "next-model" to move down the chain.
   */
  private react(failure: LlmFailure, model: string, keyIndex: number): "next-key" | "next-model" {
    const now = this.now();
    if (failure.kind === "quota") {
      const wait = failure.daily
        ? untilUtcMidnight(now)
        : (failure.retryAfterSeconds ?? 0) * 1000 || DEFAULT_COOLDOWN_MS;
      this.coolUntil.set(`${model}#${keyIndex}`, now + wait);
      return "next-key";
    }
    if (failure.kind === "auth") {
      for (const m of this.models) this.coolUntil.set(`${m}#${keyIndex}`, now + AUTH_COOLDOWN_MS);
      return "next-key";
    }
    return "next-model";
  }
}
