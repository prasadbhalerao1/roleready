/**
 * @file Chooses which source files to fetch for content rules, within a fixed budget.
 * Owns: candidate filtering (size, binary, vendored folders) and round-robin selection across rules.
 * Does not: fetch files (the backend adapter does) or match content (content-match.ts does).
 * Why: IMPLEMENTATION §3.3 - at most 12 files of 30 KB per repo; round-robin gives every content rule a chance
 * at its most likely file instead of spending the budget on one rule's matches.
 */
import type { EvidenceRule } from "../../schemas/knowledge.ts";
import { SAMPLED_FILES_PER_REPO, SAMPLED_FILE_MAX_BYTES } from "../../constants/limits.ts";
import { matchesAny } from "./globs.ts";

/** Folders that never contain the student's own application source. */
const VENDORED =
  /(?:^|\/)(?:node_modules|vendor|\.venv|venv|dist|build|\.next|coverage|site-packages|__pycache__|\.agents|\.claude|\.vscode|\.idea)\//;
/** Extensions we never read as text. */
const BINARY =
  /\.(?:png|jpe?g|gif|webp|ico|pdf|zip|gz|tar|jar|exe|dll|so|bin|pt|pth|onnx|pkl|joblib|h5|parquet|lock|min\.js|map)$/i;
/** Files that prove more when present in a conventional location rank first. */
const PREFERRED =
  /(?:^|\/)(?:src|app|server|api|routes|services|middleware|lib|workers|tests?|__tests__)\/|train|serve|pipeline/i;
/** Tool configuration files are sampled last so application code gets the budget first. */
const CONFIG_FILE = /(?:^|\/)[^/]+\.config\.[^/]+$/i;

/**
 * Whether a repository path belongs to vendored, build, or editor/agent directories.
 * @param path - Repository-relative path.
 * @returns True when the path should never count as the student's own source code.
 */
export function isIgnoredPath(path: string): boolean {
  return VENDORED.test(path);
}

/**
 * Whether a tree entry may be sampled.
 * @param entry - Path and size from the git tree.
 * @param entry.path - Repository-relative path.
 * @param entry.size - Size in bytes.
 * @returns True for non-empty, bounded, non-binary, non-vendored files.
 */
export function isSampleable(entry: { path: string; size: number }): boolean {
  return (
    entry.size > 0 &&
    entry.size <= SAMPLED_FILE_MAX_BYTES &&
    !isIgnoredPath(entry.path) &&
    !BINARY.test(entry.path)
  );
}

/**
 * Ranks sampleable files: conventional source/test paths first, tool configs last.
 * @param path - Repository-relative path.
 * @returns Priority tier (higher ranks first).
 */
function sampleRank(path: string): number {
  if (PREFERRED.test(path)) return 2;
  return CONFIG_FILE.test(path) ? 0 : 1;
}

/** Rule types that demonstrate building something (D-037). */
export const IMPLEMENTATION_TYPES: ReadonlySet<string> = new Set([
  "implementation",
  "artifact",
  "workflow",
]);

/** Prose files: writing about a skill is a claim (readme.ts), never implementation (D-066). */
const DOC_FILE = /\.(?:md|mdx|markdown|txt|rst|adoc)$/i;

/** Test files and folders: code here exercises a skill; it is not where the skill is implemented (D-066). */
const TEST_FILE =
  /(?:^|\/)(?:tests?|__tests__|spec)\/|\.(?:test|spec)\.[^/]+$|(?:^|\/)test_[^/]+\.py$|_test\.(?:py|go)$/i;

/**
 * Whether a rule may inspect a path: outside vendored folders and the rule's exclusions, never prose unless
 * the rule targets docs, and never a test file for an implementation-type rule. Shared by sampler and engine.
 * @param path - Repository-relative path.
 * @param rule - Evidence rule.
 * @returns True when the rule may inspect this path.
 */
export function isRulePathAllowed(path: string, rule: EvidenceRule): boolean {
  if (isIgnoredPath(path)) return false;
  if (DOC_FILE.test(path) && !rule.pathPatterns?.some((glob) => DOC_FILE.test(glob))) return false;
  if (IMPLEMENTATION_TYPES.has(rule.evidenceType) && TEST_FILE.test(path)) return false;
  const excluded = rule.excludePathPatterns;
  return !excluded?.length || !matchesAny(path, excluded);
}

/** Token words too common in paths to say anything about a file (e.g. `app`, `src`, `data`). */
const HINT_STOP_WORDS = new Set(
  "app use req res src the from import async await const def new get set run npm for and with self data env node error next print status pool process module exports value name type".split(
    " ",
  ),
);

/**
 * Words from a rule's tokens that, found in a path, suggest the file holds what the rule looks for
 * (`jwt.sign` → `jwt`, so `core/security/jwt.js` is read before `index.js`).
 * @param rule - Evidence rule with content patterns.
 * @returns Lower-case hint words (3+ characters, common words removed).
 */
function pathHints(rule: EvidenceRule): string[] {
  const words = (rule.contentPatterns ?? []).flatMap((token) =>
    token.toLowerCase().split(/[^a-z0-9]+/),
  );
  return [...new Set(words.filter((word) => word.length >= 3 && !HINT_STOP_WORDS.has(word)))];
}

/**
 * Candidate files for one content rule, files whose path names a hint first (stable within each group).
 * @param sampleable - Sampleable files in global rank order.
 * @param rule - Content rule.
 * @returns Candidate paths in pick order.
 */
function ruleQueue(sampleable: readonly { path: string }[], rule: EvidenceRule): string[] {
  const hints = pathHints(rule);
  const hinted = (path: string) =>
    hints.some((hint) => path.toLowerCase().includes(hint)) ? 1 : 0;
  return sampleable
    .map((entry) => entry.path)
    .filter((path) => matchesAny(path, rule.pathPatterns ?? []) && isRulePathAllowed(path, rule))
    .sort((a, b) => hinted(b) - hinted(a));
}

/**
 * Picks up to `limit` paths: for each content rule in turn, its best unpicked candidate.
 * @param paths - Tree entries of one repository.
 * @param rules - Evidence rules (only those with content patterns drive sampling).
 * @param limit - Maximum files (defaults to SAMPLED_FILES_PER_REPO).
 * @returns Selected paths in pick order.
 * @example selectSampleFiles([{ path: "src/app.ts", size: 900 }], rules) // ["src/app.ts"]
 */
export function selectSampleFiles(
  paths: readonly { path: string; size: number }[],
  rules: readonly EvidenceRule[],
  limit: number = SAMPLED_FILES_PER_REPO,
): string[] {
  const sampleable = paths
    .filter(isSampleable)
    .sort((a, b) => sampleRank(b.path) - sampleRank(a.path) || a.path.localeCompare(b.path));
  const queues = rules
    .flatMap((rule) => (rule.contentPatterns?.length ? [rule] : []))
    .map((rule) => ruleQueue(sampleable, rule))
    .filter((queue) => queue.length > 0);
  const picked = new Set<string>();
  for (let round = 0; picked.size < limit && queues.some((q) => q.length > round); round += 1) {
    for (const queue of queues) {
      const candidate = queue[round];
      if (candidate !== undefined && picked.size < limit) picked.add(candidate);
    }
  }
  return [...picked];
}
