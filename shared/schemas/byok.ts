/**
 * @file Bring-your-own-key (BYOK) contract: which providers a student may use for AI features.
 * Owns: the provider list, model-name and key validation, and the request header names.
 * Does not: hold endpoints (the backend allowlist does) or store keys anywhere.
 * Why: students without access to our quota can still get AI help with their own key; the key travels per
 * request in headers, is never logged or stored, and every reply is validated and grounded the same way.
 */
import { z } from "zod";

/** Providers a student can choose. Ollama works only when RoleReady runs on the student's own machine. */
export const BYOK_PROVIDERS = [
  "gemini",
  "openai",
  "anthropic",
  "groq",
  "openrouter",
  "ollama",
] as const;

/** Human labels and example models for the settings UI. */
export const BYOK_PROVIDER_INFO: Readonly<
  Record<
    (typeof BYOK_PROVIDERS)[number],
    { label: string; exampleModel: string; needsKey: boolean }
  >
> = {
  gemini: { label: "Google Gemini", exampleModel: "gemini-3.5-flash-lite", needsKey: true },
  openai: { label: "OpenAI", exampleModel: "gpt-4o-mini", needsKey: true },
  anthropic: { label: "Anthropic Claude", exampleModel: "claude-haiku-5-5", needsKey: true },
  groq: { label: "Groq", exampleModel: "llama-3.3-70b-versatile", needsKey: true },
  openrouter: { label: "OpenRouter", exampleModel: "openai/gpt-4o-mini", needsKey: true },
  ollama: { label: "Ollama (local only)", exampleModel: "qwen2.5:7b", needsKey: false },
};

/** Request headers carrying BYOK settings (headers, not the body, so bodies stay free of secrets). */
export const BYOK_HEADERS = {
  provider: "x-llm-provider",
  model: "x-llm-model",
  key: "x-llm-key",
} as const;

/** Validated BYOK settings. */
export const ByokSchema = z.strictObject({
  provider: z.enum(BYOK_PROVIDERS),
  model: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[\w.:/-]+$/, "Model names use letters, digits and . : / - _"),
  apiKey: z.string().trim().max(400).optional(),
});

/** Inferred type of {@link ByokSchema}. */
export type Byok = z.infer<typeof ByokSchema>;
