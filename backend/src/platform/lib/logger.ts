/**
 * @file Structured JSON logger.
 * Owns: one JSON line per event with level, event name and safe fields.
 * Does not: log request bodies, README/JD/resume text, tokens or raw IP addresses (callers pass only safe fields).
 * Why: logs are searchable on Vercel and never become a data leak.
 */

type Level = "debug" | "info" | "warn" | "error";
const ORDER: Readonly<Record<Level, number>> = { debug: 10, info: 20, warn: 30, error: 40 };

/** Field names that must never be logged even if a caller passes them by mistake. */
const REDACTED_KEYS = /token|secret|password|authorization|cookie|key|text|body|resume|readme/i;

/** Safe log fields. */
export type LogFields = Record<string, string | number | boolean | null | undefined>;

/** A logger bound to a minimum level and an output sink. */
export interface Logger {
  debug: (event: string, fields?: LogFields) => void;
  info: (event: string, fields?: LogFields) => void;
  warn: (event: string, fields?: LogFields) => void;
  error: (event: string, fields?: LogFields) => void;
}

/**
 * Creates a logger.
 * @param minLevel - Lowest level written.
 * @param sink - Where lines go (stdout by default; tests capture).
 * @returns Logger.
 * @example createLogger("info").info("analysis.done", { repos: 6, ms: 1840 })
 */
export function createLogger(
  minLevel: Level,
  sink: (line: string) => void = (line) => process.stdout.write(`${line}\n`),
): Logger {
  const write =
    (level: Level) =>
    (event: string, fields: LogFields = {}) => {
      if (ORDER[level] < ORDER[minLevel]) return;
      const safe = Object.fromEntries(
        Object.entries(fields).map(([k, v]) => [k, REDACTED_KEYS.test(k) ? "[redacted]" : v]),
      );
      sink(JSON.stringify({ time: new Date().toISOString(), level, event, ...safe }));
    };
  return { debug: write("debug"), info: write("info"), warn: write("warn"), error: write("error") };
}
