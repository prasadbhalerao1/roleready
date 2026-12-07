/**
 * @file Merges evidence from GitHub, Proof Check, resume and self-report into one level per skill.
 * Owns: the highest-level rule, citation ordering, and capping resume/self-report at "claimed".
 * Does not: detect evidence (detectors do) or prioritise (priority/compute.ts does).
 * Why: a resume or a checkbox can never mark a skill as built (D-004); keeping every citation lets the UI
 * show exactly why a level was given.
 */
import { levelRank, type EvidenceLevel } from "../../constants/evidence.ts";
import type { Evidence } from "../../schemas/evidence.ts";

/** Merged view of one skill. */
export interface SkillEvidence {
  level: EvidenceLevel;
  /** Strongest first. */
  items: Evidence[];
}

/** Student-provided signals that are claims, never proof. */
export interface ClaimInputs {
  resumeSkillIds: readonly string[];
  selfSkillIds: readonly string[];
  /** Skills the student marked "I know this" on the roadmap. */
  knownSkillIds: readonly string[];
}

/**
 * Builds a claimed-level evidence item for a student-provided signal.
 * @param skillId - Skill slug.
 * @param source - Where the claim came from.
 * @returns Evidence capped at "claimed".
 */
function claim(skillId: string, source: "resume" | "self"): Evidence {
  const detail = source === "resume" ? "Listed on your resume" : "You said you know this";
  return {
    id: `${source}-claim:${skillId}`,
    skillId,
    level: "claimed",
    source,
    ruleId: `${source}-claim`,
    detail,
  };
}

/**
 * Merges all evidence into one entry per skill.
 * @param evidence - Findings from GitHub analysis and Proof Checks.
 * @param claims - Resume skills, self-reported skills and "I know this" overrides.
 * @returns Map from skill slug to its strongest level and ordered citations.
 * @example mergeEvidence(analysis.evidence, { resumeSkillIds: ["redis"], selfSkillIds: [], knownSkillIds: [] })
 */
export function mergeEvidence(
  evidence: readonly Evidence[],
  claims: ClaimInputs,
): Map<string, SkillEvidence> {
  const selfIds = new Set([...claims.selfSkillIds, ...claims.knownSkillIds]);
  const all: Evidence[] = [
    ...evidence,
    ...claims.resumeSkillIds.map((id) => claim(id, "resume")),
    ...[...selfIds].map((id) => claim(id, "self")),
  ];
  const merged = new Map<string, SkillEvidence>();
  for (const item of all) {
    const capped: Evidence =
      (item.source === "resume" || item.source === "self") &&
      levelRank(item.level) > levelRank("claimed")
        ? { ...item, level: "claimed" }
        : item;
    const entry = merged.get(capped.skillId) ?? { level: "not-observed", items: [] };
    entry.items.push(capped);
    if (levelRank(capped.level) > levelRank(entry.level)) entry.level = capped.level;
    merged.set(capped.skillId, entry);
  }
  for (const entry of merged.values())
    entry.items.sort((a, b) => levelRank(b.level) - levelRank(a.level));
  return merged;
}

/**
 * Level of a skill in a merged map ("not-observed" when absent).
 * @param merged - Output of {@link mergeEvidence}.
 * @param skillId - Skill slug.
 * @returns The merged level.
 */
export function levelOf(
  merged: ReadonlyMap<string, SkillEvidence>,
  skillId: string,
): EvidenceLevel {
  return merged.get(skillId)?.level ?? "not-observed";
}
