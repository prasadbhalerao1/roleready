/**
 * @file HTTP transports for bring-your-own-key providers: OpenAI-compatible chat APIs and Anthropic Messages.
 * Owns: request shapes, JSON extraction from replies and status-based failure classification.
 * Does not: choose endpoints (providers.ts holds the fixed allowlist) or log keys and prompt text.
 * Why: one OpenAI-compatible transport covers OpenAI, Groq, OpenRouter and Ollama; Anthropic needs its own shape.
 * The JSON schema is described in the prompt because providers differ in structured-output support; the reply is
 * still validated by zod and grounded like Gemini output.
 */
import {
  classifyError,
  LlmFailure,
  type LlmReply,
  type LlmRequest,
  type LlmTransport,
} from "./transport.js";

/**
 * Appends the expected JSON shape to the system prompt.
 * @param request - LLM request.
 * @returns System text with the schema.
 */
function systemWithSchema(request: LlmRequest): string {
  return `${request.system}\nReply with one JSON object matching this JSON Schema, and nothing else:\n${JSON.stringify(request.jsonSchema)}`;
}

/**
 * Extracts a JSON object from model text (tolerates code fences and surrounding prose).
 * @param text - Model text.
 * @returns The JSON substring, or the trimmed text when no braces are found.
 */
export function extractJson(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  return start !== -1 && end > start ? text.slice(start, end + 1) : text.trim();
}

/**
 * Sends a JSON POST and classifies HTTP failures.
 * @param url - Provider endpoint (from the allowlist).
 * @param headers - Auth and content headers.
 * @param body - Request body.
 * @param signal - Abort signal (per-attempt timeout).
 * @returns Parsed JSON body.
 * @throws {LlmFailure} Classified failure.
 */
async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal: AbortSignal,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    throw classifyError(error);
  }
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw classifyError(
      Object.assign(new Error(message.slice(0, 300)), { status: response.status }),
    );
  }
  const parsed: unknown = await response.json().catch(() => undefined);
  return parsed;
}

/**
 * Reads a nested property from unknown JSON without trusting its shape.
 * @param value - Parsed JSON.
 * @param path - Property names or array indexes.
 * @returns The value, or undefined when any step is missing.
 */
function pick(value: unknown, ...path: (string | number)[]): unknown {
  let current: unknown = value;
  for (const key of path) {
    if (typeof current !== "object" || current === null) return undefined;
    const next: unknown = Object.getOwnPropertyDescriptor(current, String(key))?.value;
    current = next;
  }
  return current;
}

/** OpenAI-compatible `/chat/completions` (OpenAI, Groq, OpenRouter, Ollama). */
export class OpenAiCompatibleTransport implements LlmTransport {
  /**
   * @param baseUrl - Provider base URL ending in `/v1` (from the allowlist).
   */
  constructor(private readonly baseUrl: string) {}

  /**
   * Performs one call.
   * @param request - Call parameters (apiKey may be empty for local Ollama).
   * @returns Model text and usage.
   */
  async generate(request: LlmRequest): Promise<LlmReply> {
    const body = await postJson(
      `${this.baseUrl}/chat/completions`,
      request.apiKey ? { authorization: `Bearer ${request.apiKey}` } : {},
      {
        model: request.model,
        temperature: 0.2,
        max_tokens: request.maxOutputTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemWithSchema(request) },
          { role: "user", content: request.user },
        ],
      },
      request.signal,
    );
    const text = pick(body, "choices", 0, "message", "content");
    if (typeof text !== "string") throw new LlmFailure("upstream");
    const input = pick(body, "usage", "prompt_tokens");
    const output = pick(body, "usage", "completion_tokens");
    return {
      text: extractJson(text),
      inputTokens: typeof input === "number" ? input : undefined,
      outputTokens: typeof output === "number" ? output : undefined,
    };
  }
}

/** Anthropic Messages API. */
export class AnthropicTransport implements LlmTransport {
  /**
   * Performs one call.
   * @param request - Call parameters.
   * @returns Model text and usage.
   */
  async generate(request: LlmRequest): Promise<LlmReply> {
    const body = await postJson(
      "https://api.anthropic.com/v1/messages",
      { "x-api-key": request.apiKey, "anthropic-version": "2023-06-01" },
      {
        model: request.model,
        max_tokens: request.maxOutputTokens,
        temperature: 0.2,
        system: systemWithSchema(request),
        messages: [{ role: "user", content: request.user }],
      },
      request.signal,
    );
    const text = pick(body, "content", 0, "text");
    if (typeof text !== "string") throw new LlmFailure("upstream");
    const input = pick(body, "usage", "input_tokens");
    const output = pick(body, "usage", "output_tokens");
    return {
      text: extractJson(text),
      inputTokens: typeof input === "number" ? input : undefined,
      outputTokens: typeof output === "number" ? output : undefined,
    };
  }
}
