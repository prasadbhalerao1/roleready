/**
 * @file Chooses which source files to fetch for content rules, within a fixed budget.
 * Owns: candidate filtering (size, binary, vendored folders) and round-robin selection across rules.
 * Does not: fetch files (the backend adapter does) or match content (content-match.ts does).
 * Why: IMPLEMENTATION §3.3 — at most 12 files of 30 KB per repo; round-robin gives every content rule a chance
 * at its most likely file instead of spending the budget on one rule's matches.
 */
import type { EvidenceRule } from "../../schemas/knowledge.ts";
import { SAMPLED_FILES_PER_REPO, SAMPLED_FILE_MAX_BYTES } from "../../constants/limits.ts";
import { matchesAny } from "./globs.ts";

/** Folders that never contain the student's own source. */
const VENDORED =
  /(?:^|\/)(?:node_modules|vendor|\.venv|venv|dist|build|\.next|coverage|site-packages|__pycache__)\//;
/** Extensions we never read as text. */
const BINARY =
  /\.(?:png|jpe?g|gif|webp|ico|pdf|zip|gz|tar|jar|exe|dll|so|bin|pt|pth|onnx|pkl|joblib|h5|parquet|lock|min\.js|map)$/i;
/** Files that prove more when present in a conventional location rank first. */
const PREFERRED =
  /(?:^|\/)(?:src|app|server|api|routes|services|middleware|lib|workers|tests?|__tests__)\/|train|serve|pipeline/i;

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
    !VENDORED.test(entry.path) &&
    !BINARY.test(entry.path)
  );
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
    .sort(
      (a, b) =>
        Number(PREFERRED.test(b.path)) - Number(PREFERRED.test(a.path)) ||
        a.path.localeCompare(b.path),
    );
  const queues = rules
    .flatMap((rule) => (rule.contentPatterns?.length ? [rule.pathPatterns ?? []] : []))
    .map((globs) => sampleable.filter((entry) => matchesAny(entry.path, globs)).map((e) => e.path))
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
