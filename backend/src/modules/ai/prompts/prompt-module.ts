/**
 * @file Contract every versioned prompt module implements.
 * Owns: the `PromptModule` interface used by the orchestrator.
 * Does not: contain prompt text.
 * Why: prompts are code with a version; the orchestrator treats every prompt the same way (PROMPTS.md).
 */
import type { z } from "zod";

/** A versioned prompt with its own output schema and grounding rule. */
export interface PromptModule<Input, Output> {
  id: string;
  version: number;
  maxOutputTokens: number;
  system: string;
  /** Builds the user message; untrusted text must be fenced in `<untrusted_input>`. */
  buildUser: (input: Input) => string;
  /** Output schema, possibly narrowed by the input (e.g. allowed skill ids). */
  schema: (input: Input) => z.ZodType<Output>;
  /** Drops or rejects anything not supported by the input; null means "use the fallback". */
  ground: (output: Output, input: Input) => Output | null;
  /** Cache key for cacheable prompts (JD extraction); undefined disables caching (briefings). */
  cacheKey?: (input: Input) => string;
}
