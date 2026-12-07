/**
 * @file The evidence ladder and its display order.
 * Owns: the ordered list of evidence levels and the comparison helpers derived from it.
 * Does not: decide which level a finding earns (detectors and merge do).
 * Why: D-037 — a dependency is weaker than an implementation, which is weaker than tested code; one ordered
 * list keeps every comparison in the engine and UI consistent.
 */

/** Evidence levels from weakest to strongest (D-004, D-037). */
export const EVIDENCE_LEVELS = [
  "not-observed",
  "claimed",
  "dependency",
  "implementation",
  "tested",
  "proof-checked",
] as const;

/** One rung of the evidence ladder. */
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];

/**
 * Position of a level on the ladder (0 = not observed).
 * @param level - Evidence level.
 * @returns Its rank; higher is stronger.
 * @example levelRank("tested") > levelRank("dependency") // true
 */
export function levelRank(level: EvidenceLevel): number {
  return EVIDENCE_LEVELS.indexOf(level);
}

/**
 * The stronger of two levels.
 * @param a - First level.
 * @param b - Second level.
 * @returns Whichever ranks higher (a on ties).
 */
export function strongerLevel(a: EvidenceLevel, b: EvidenceLevel): EvidenceLevel {
  return levelRank(b) > levelRank(a) ? b : a;
}
