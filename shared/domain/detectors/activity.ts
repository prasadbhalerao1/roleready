/**
 * @file Repository-level activity facts: distinct commit days and language shares.
 * Owns: counting UTC commit days and converting language bytes to rounded shares.
 * Does not: turn activity into a skill level — activity is context, never evidence of a skill (§3.3).
 * Why: "commits on 3 distinct days" is a defensible, checkable fact; commit counts alone are easy to inflate.
 */
import type { RepoSnapshot } from "../../schemas/github.ts";

/**
 * Counts distinct UTC calendar days with at least one commit.
 * @param isoDates - Commit timestamps (ISO 8601, any offset).
 * @returns Number of distinct UTC days; invalid dates are ignored.
 * @example distinctCommitDays(["2026-01-01T23:30:00+05:30", "2026-01-01T10:00:00Z"]) // 1
 */
export function distinctCommitDays(isoDates: readonly string[]): number {
  const days = new Set<string>();
  for (const value of isoDates) {
    const time = Date.parse(value);
    if (!Number.isNaN(time)) days.add(new Date(time).toISOString().slice(0, 10));
  }
  return days.size;
}

/**
 * Language shares as whole percentages, largest first.
 * @param languages - Byte counts per language from GitHub.
 * @returns `{ name, percent }` entries; empty when there are no bytes.
 */
export function languageShares(
  languages: RepoSnapshot["languages"],
): { name: string; percent: number }[] {
  const total = languages.reduce((sum, language) => sum + language.bytes, 0);
  if (total === 0) return [];
  return [...languages]
    .sort((a, b) => b.bytes - a.bytes)
    .map((language) => ({
      name: language.name,
      percent: Math.round((language.bytes / total) * 100),
    }));
}
