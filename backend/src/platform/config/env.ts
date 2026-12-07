/**
 * @file Validated server configuration derived from environment variables.
 * Owns: parsing process.env with zod, defaults, and feature flags {github, ai, db, auth, tracing}.
 * Does not: read files or print values (secrets never leave this module except to the adapters that need them).
 * Why: the API must fail fast on malformed config but keep working in documented degraded modes when optional
 * secrets are absent (CLAUDE.md §8).
 */
import { z } from "zod";

/** Comma-separated list → trimmed, non-empty entries. */
const csv = z
  .string()
  .default("")
  .transform((value) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );

/** Empty strings count as "not set" so `KEY=` in an env file behaves like an absent key. */
const optionalSecret = z
  .string()
  .optional()
  .transform((value) => (value?.trim() ? value.trim() : undefined));

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  GITHUB_TOKEN: optionalSecret,
  GEMINI_API_KEYS: csv,
  GEMINI_MODELS: csv.transform((models) =>
    models.length ? models : ["gemini-3.5-flash", "gemini-3.5-flash-lite"],
  ),
  AI_DAILY_CALL_LIMIT: z.coerce.number().int().positive().default(500),
  DATABASE_URL: optionalSecret,
  GITHUB_CLIENT_ID: optionalSecret,
  GITHUB_CLIENT_SECRET: optionalSecret,
  SESSION_SECRET: optionalSecret.refine(
    (v) => v === undefined || v.length >= 32,
    "SESSION_SECRET must be at least 32 characters",
  ),
  APP_URL: z.url().default("http://localhost:5173"),
  ALLOWED_ORIGINS: csv,
  LANGFUSE_PUBLIC_KEY: optionalSecret,
  LANGFUSE_SECRET_KEY: optionalSecret,
  LANGFUSE_BASE_URL: z.url().default("https://cloud.langfuse.com"),
  RATE_LIMIT_GITHUB_PER_MIN: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_AI_PER_MIN: z.coerce.number().int().positive().default(8),
});

/** Typed configuration. */
export type Config = ReturnType<typeof buildConfig>;

/**
 * Parses an environment record into configuration and feature flags.
 * @param env - Usually `process.env`; tests pass a plain object.
 * @returns Validated config.
 * @throws {z.ZodError} When a present variable is malformed.
 * @example buildConfig({ GITHUB_TOKEN: "x" }).features.github // true
 */
export function buildConfig(env: Record<string, string | undefined>) {
  const parsed = EnvSchema.parse(env);
  const allowedOrigins = [...new Set([...parsed.ALLOWED_ORIGINS, new URL(parsed.APP_URL).origin])];
  return {
    ...parsed,
    allowedOrigins,
    isProduction: parsed.NODE_ENV === "production",
    features: {
      github: parsed.GITHUB_TOKEN !== undefined,
      ai: parsed.GEMINI_API_KEYS.length > 0,
      db: parsed.DATABASE_URL !== undefined,
      auth: Boolean(
        parsed.DATABASE_URL &&
        parsed.GITHUB_CLIENT_ID &&
        parsed.GITHUB_CLIENT_SECRET &&
        parsed.SESSION_SECRET,
      ),
      tracing: Boolean(parsed.LANGFUSE_PUBLIC_KEY && parsed.LANGFUSE_SECRET_KEY),
    },
  };
}

let current: Config | undefined;

/**
 * Configuration for this process, parsed once from `process.env`.
 * @returns The cached config.
 */
export function getConfig(): Config {
  current ??= buildConfig(process.env);
  return current;
}
