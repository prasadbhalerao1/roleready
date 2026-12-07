/**
 * @file Proof Check guards: the repository must belong to the student and must not be a fork.
 * Owns: guard ids and their checks.
 * Does not: evaluate criteria or talk to GitHub.
 * Why: SECURITY.md (spoofing) - someone else's repository, or a fork of it, is not the student's proof.
 */
import type { RepoSnapshot } from "../../schemas/github.ts";

/** Repository owner differs from the profile's GitHub username. */
export const GUARD_OWNER = "guard.owner";
/** Repository is a fork. */
export const GUARD_NOT_FORK = "guard.not-fork";

/**
 * Runs all guards.
 * @param snapshot - Snapshot of the submitted repository.
 * @param username - The student's GitHub username.
 * @returns Ids of failed guards (empty when all pass).
 * @example checkGuards(snapshot, "octocat") // []
 */
export function checkGuards(
  snapshot: Pick<RepoSnapshot, "ownerLogin" | "isFork">,
  username: string,
): string[] {
  const failures: string[] = [];
  if (snapshot.ownerLogin.toLowerCase() !== username.toLowerCase()) failures.push(GUARD_OWNER);
  if (snapshot.isFork) failures.push(GUARD_NOT_FORK);
  return failures;
}
