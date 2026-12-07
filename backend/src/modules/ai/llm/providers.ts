/**
 * @file Fixed endpoint allowlist for bring-your-own-key providers, and per-request transport selection.
 * Owns: provider → endpoint mapping, the local-only rule for Ollama, and building a one-request pool.
 * Does not: accept any URL from the client (no SSRF surface) or keep keys after the request.
 * Why: SECURITY.md — the server only ever calls these hosts; a student's key lives for one request.
 */
import { BYOK_PROVIDER_INFO, type Byok } from "@roleready/shared/schemas/byok";
import { AppError } from "../../../platform/lib/app-error.js";
import { GeminiPool } from "./gemini-pool.js";
import { AnthropicTransport, OpenAiCompatibleTransport } from "./http-transports.js";
import { GeminiTransport, type LlmTransport } from "./transport.js";

/** OpenAI-compatible base URLs. Ollama is the local default port and is refused in production. */
const OPENAI_COMPATIBLE: Readonly<Record<string, string>> = {
  openai: "https://api.openai.com/v1",
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
  ollama: "http://127.0.0.1:11434/v1",
};

/** A local 7B model on a laptop CPU/GPU can take tens of seconds; cloud providers keep the strict default. */
const LOCAL_TIMEOUTS = { totalMs: 90_000, attemptMs: 90_000 } as const;

/**
 * Transport for a provider.
 * @param provider - Chosen provider.
 * @returns Transport bound to the allowlisted endpoint.
 */
function transportFor(provider: Byok["provider"]): LlmTransport {
  if (provider === "gemini") return new GeminiTransport();
  if (provider === "anthropic") return new AnthropicTransport();
  return new OpenAiCompatibleTransport(OPENAI_COMPATIBLE[provider] ?? "");
}

/**
 * Builds a single-key, single-model pool for one request.
 * @param byok - Validated provider, model and key.
 * @param allowLocal - True only when the server runs on the student's machine (not in production).
 * @param now - Clock.
 * @returns A pool usable by the orchestrator.
 * @throws {AppError} VALIDATION_FAILED when a key is missing or Ollama is requested on a hosted server.
 */
export function byokPool(byok: Byok, allowLocal: boolean, now: () => number): GeminiPool {
  if (byok.provider === "ollama" && !allowLocal) {
    throw new AppError("VALIDATION_FAILED", {
      message: "Ollama runs on your own computer, so it works only when you run RoleReady locally.",
    });
  }
  if (BYOK_PROVIDER_INFO[byok.provider].needsKey && !byok.apiKey) {
    throw new AppError("VALIDATION_FAILED", {
      message: "Add an API key for this provider, or switch back to the built-in AI.",
    });
  }
  const pool = new GeminiPool(transportFor(byok.provider), [byok.apiKey ?? ""], [byok.model], now);
  if (byok.provider === "ollama") pool.timeouts = LOCAL_TIMEOUTS;
  return pool;
}
