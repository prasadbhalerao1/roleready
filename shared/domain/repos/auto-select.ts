/**
 * @file Chooses which repositories to analyse by default (IMPLEMENTATION §3.4).
 * Owns: the selection score (recency, role language, non-empty, not archived) and the top-10 cut.
 * Does not: fetch repositories or read the clock (receives `now`).
 * Why: students should get a useful analysis with one click; the score is simple enough to explain in the UI.
 */
import { MAX_REPOS_PER_ANALYSIS } from "../../constants/limits.ts";

/** Repository facts the score needs. */
export interface SelectableRepo {
  name: string;
  pushedAt: string;
  language: string | undefined;
  archived: boolean;
  empty: boolean;
}

/** Days over which recency decays to zero. */
const RECENCY_WINDOW_DAYS = 365;
/** Weights (§3.4): recency 0–2, role language +2, archived −3. */
const RECENCY_WEIGHT = 2;
const LANGUAGE_BONUS = 2;
const ARCHIVED_PENALTY = 3;
const DAY_MS = 86_400_000;

/**
 * Scores one repository.
 * @param repo - Repository facts.
 * @param roleLanguages - Languages the role uses (case-insensitive).
 * @param now - Current time in ms.
 * @returns Higher is better.
 */
export function selectionScore(
  repo: SelectableRepo,
  roleLanguages: readonly string[],
  now: number,
): number {
  const days = Math.max(0, (now - Date.parse(repo.pushedAt)) / DAY_MS);
  const recency = RECENCY_WEIGHT * Math.max(0, 1 - days / RECENCY_WINDOW_DAYS);
  const language = roleLanguages.some((l) => l.toLowerCase() === repo.language?.toLowerCase())
    ? LANGUAGE_BONUS
    : 0;
  return recency + language - (repo.archived ? ARCHIVED_PENALTY : 0);
}

/**
 * Picks up to 10 repositories to analyse by default.
 * @param repos - The user's own non-fork repositories.
 * @param roleLanguages - Languages of the selected role (empty when no role yet).
 * @param now - Current time in ms.
 * @returns Repository names, best first; empty repositories are never chosen.
 * @example autoSelect(repos, ["TypeScript"], Date.now())
 */
export function autoSelect(
  repos: readonly SelectableRepo[],
  roleLanguages: readonly string[],
  now: number,
): string[] {
  return repos
    .filter((repo) => !repo.empty)
    .map((repo) => ({ name: repo.name, score: selectionScore(repo, roleLanguages, now) }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, MAX_REPOS_PER_ANALYSIS)
    .map((entry) => entry.name);
}
