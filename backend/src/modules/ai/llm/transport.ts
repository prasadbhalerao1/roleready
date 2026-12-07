/**
 * @file LLM transport: one structured-output call to one model with one key.
 * Owns: the `LlmTransport` interface and the Gemini implementation (`@google/genai`, imported lazily).
 * Does not: choose keys or models (gemini-pool.ts), validate output (orchestrator) or log prompt text.
 * Why: the orchestrator is tested with a fake transport; the SDK is loaded only when AI is actually used,
 * so it adds nothing to cold start for requests that never call a model (EFFICIENCY.md).
 */

/** One structured-output request. */
export interface LlmRequest {
  apiKey: string;
  model: string;
  system: string;
  user: string;
  jsonSchema: unknown;
  maxOutputTokens: number;
  signal: AbortSignal;
}

/** Raw model reply. */
export interface LlmReply {
  text: string;
  inputTokens: number | undefined;
  outputTokens: number | undefined;
}

/** Failure classes the pool reacts to. */
export type LlmFailureKind =
  "quota" | "overloaded" | "timeout" | "auth" | "bad-request" | "upstream";

/** A classified transport failure. */
export class LlmFailure extends Error {
  /**
   * @param kind - Failure class.
   * @param retryAfterSeconds - Provider hint for quota failures.
   * @param daily - True when the quota is a per-day limit.
   */
  constructor(
    readonly kind: LlmFailureKind,
    readonly retryAfterSeconds?: number,
    readonly daily = false,
  ) {
    super(`LLM call failed: ${kind}`);
    this.name = "LlmFailure";
  }
}

/** Something that can perform one call. */
export interface LlmTransport {
  generate: (request: LlmRequest) => Promise<LlmReply>;
}

/** HTTP status → failure class (429 is handled separately because it carries quota details). */
const STATUS_KIND: Readonly<Record<number, LlmFailureKind>> = {
  500: "overloaded",
  503: "overloaded",
  504: "overloaded",
  401: "auth",
  403: "auth",
  400: "bad-request",
  404: "bad-request",
};

/**
 * HTTP status carried by an SDK error, or 0.
 * @param error - Thrown value.
 * @returns Status code.
 */
function statusOf(error: unknown): number {
  return typeof error === "object" && error !== null && "status" in error
    ? Number(error.status)
    : 0;
}

/**
 * Builds a quota failure from a provider message ("retry in 21.5s", "PerDay").
 * @param message - Error message.
 * @returns Quota failure.
 */
function quotaFailure(message: string): LlmFailure {
  const retry = /retry in (\d+(?:\.\d+)?)s/i.exec(message)?.[1];
  return new LlmFailure(
    "quota",
    retry === undefined ? undefined : Math.ceil(Number(retry)),
    /per ?day/i.test(message),
  );
}

/**
 * Maps an SDK error to a failure class.
 * @param error - Thrown value.
 * @returns Classified failure.
 */
export function classifyError(error: unknown): LlmFailure {
  if (error instanceof LlmFailure) return error;
  if (!(error instanceof Error)) return new LlmFailure("upstream");
  if (error.name === "AbortError" || error.name === "TimeoutError")
    return new LlmFailure("timeout");
  const status = statusOf(error);
  if (status === 429) return quotaFailure(error.message);
  return new LlmFailure(STATUS_KIND[status] ?? "upstream");
}

/** Gemini transport using `@google/genai` JSON mode with `responseJsonSchema`. */
export class GeminiTransport implements LlmTransport {
  /**
   * Performs one call.
   * @param request - Call parameters.
   * @returns Model text and token usage.
   * @throws {LlmFailure} Classified failure.
   */
  async generate(request: LlmRequest): Promise<LlmReply> {
    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: request.apiKey });
      const response = await ai.models.generateContent({
        model: request.model,
        contents: request.user,
        config: {
          systemInstruction: request.system,
          temperature: 0.2,
          topP: 0.9,
          maxOutputTokens: request.maxOutputTokens,
          responseMimeType: "application/json",
          responseJsonSchema: request.jsonSchema,
          abortSignal: request.signal,
        },
      });
      return {
        text: response.text ?? "",
        inputTokens: response.usageMetadata?.promptTokenCount,
        outputTokens: response.usageMetadata?.candidatesTokenCount,
      };
    } catch (error) {
      throw classifyError(error);
    }
  }
}
