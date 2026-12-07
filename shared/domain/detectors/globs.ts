/**
 * @file Minimal glob matching for repository paths.
 * Owns: compiling `*`, `**` and `?` globs to anchored regular expressions, with gitignore-style basename rules.
 * Does not: touch the filesystem or support brace/negation syntax (rules never need them).
 * Why: rules are data; a tiny, tested glob compiler avoids a dependency and runs in the browser and the API.
 */
import { escapeRegExp } from "../skills/normalize.ts";

const cache = new Map<string, RegExp>();

/**
 * Compiles a glob. Patterns without a slash match a file name at any depth (like .gitignore).
 * @param glob - Pattern such as `src/**`, `*.test.*` or `Dockerfile`.
 * @returns Anchored, case-insensitive RegExp over `/`-separated paths.
 * @example globToRegExp("**\/*.py").test("app/train.py") // true
 */
export function globToRegExp(glob: string): RegExp {
  const cached = cache.get(glob);
  if (cached) return cached;
  const anchored = glob.includes("/") ? glob : `**/${glob}`;
  let source = "";
  for (let i = 0; i < anchored.length; i += 1) {
    const char = anchored.charAt(i);
    if (anchored.startsWith("**/", i)) {
      source += "(?:.*/)?";
      i += 2;
    } else if (anchored.startsWith("**", i)) {
      source += ".*";
      i += 1;
    } else if (char === "*") source += "[^/]*";
    else if (char === "?") source += "[^/]";
    else source += escapeRegExp(char);
  }
  const compiled = new RegExp(`^${source}$`, "i");
  cache.set(glob, compiled);
  return compiled;
}

/**
 * Whether a path matches any of the globs.
 * @param path - Repository-relative path.
 * @param globs - Glob patterns.
 * @returns True on the first match.
 */
export function matchesAny(path: string, globs: readonly string[]): boolean {
  return globs.some((glob) => globToRegExp(glob).test(path));
}
