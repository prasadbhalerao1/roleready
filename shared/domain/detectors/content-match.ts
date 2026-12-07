/**
 * @file Searches sampled file contents for a rule's literal tokens.
 * Owns: finding the first sampled file (within the rule's path globs) that contains any token, and its line.
 * Does not: keep file contents (callers keep only path + line) or evaluate regexes from data.
 * Why: literal tokens are predictable and cannot be abused for catastrophic backtracking, unlike regexes from data.
 */
import { matchesAny } from "./globs.ts";

/** Where a content token was found. */
export interface ContentHit {
  path: string;
  line: number;
  token: string;
}

/**
 * Finds the first sample whose path matches the globs and whose text contains any token.
 * @param samples - Sampled files of one repository.
 * @param pathPatterns - Rule path globs restricting where tokens count.
 * @param tokens - Literal tokens (case-sensitive, as written in code).
 * @returns The first hit with a 1-based line number, or null.
 * @example findContent([{ path: "src/a.ts", text: "app.use(x)" }], ["src/**"], ["app.use("]) // { line: 1, ... }
 */
export function findContent(
  samples: readonly { path: string; text: string }[],
  pathPatterns: readonly string[],
  tokens: readonly string[],
): ContentHit | null {
  for (const sample of samples) {
    if (!matchesAny(sample.path, pathPatterns)) continue;
    for (const token of tokens) {
      const index = sample.text.indexOf(token);
      if (index === -1) continue;
      const line = sample.text.slice(0, index).split("\n").length;
      return { path: sample.path, line, token };
    }
  }
  return null;
}
