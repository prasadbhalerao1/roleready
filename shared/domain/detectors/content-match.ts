/**
 * @file Searches sampled file contents for a rule's literal tokens.
 * Owns: finding the first sampled file (within the rule's path globs) that contains any token on a code line,
 * and its line number.
 * Does not: keep file contents (callers keep only path + line) or evaluate regexes from data.
 * Why: literal tokens are predictable and cannot be abused for catastrophic backtracking, unlike regexes from data.
 * Tokens on comment lines are skipped: `// add jwt.sign later` is an intention, not an implementation (D-066).
 */
import { matchesAny } from "./globs.ts";

/** Where a content token was found. */
export interface ContentHit {
  path: string;
  line: number;
  token: string;
}

/**
 * Line starts that mark a comment in the languages we sample: `//`, `#` (not `#!` or `#[`/`#include`),
 * block-comment lines (`/*`, ` *`), HTML comments and SQL `-- `. An optional `"` covers notebook JSON lines.
 */
const COMMENT_LINE = /^\s*"?\s*(?:\/\/|#(?![![]|include)|\/?\*|<!--|--\s)/;

/**
 * Finds the first occurrence of a token that sits on a code line (not a comment line).
 * @param text - File text.
 * @param token - Literal token.
 * @returns The character index, or -1.
 */
function indexOnCodeLine(text: string, token: string): number {
  let index = text.indexOf(token);
  while (index !== -1) {
    const lineStart = text.lastIndexOf("\n", index - 1) + 1;
    if (!COMMENT_LINE.test(text.slice(lineStart, index + token.length))) return index;
    index = text.indexOf(token, index + token.length);
  }
  return -1;
}

/**
 * Finds the first sample whose path matches the globs and whose code contains any token.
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
      const index = indexOnCodeLine(sample.text, token);
      if (index === -1) continue;
      const line = sample.text.slice(0, index).split("\n").length;
      return { path: sample.path, line, token };
    }
  }
  return null;
}
