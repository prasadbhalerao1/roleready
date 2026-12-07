/**
 * @file The transparent priority formula and the displayed band (IMPLEMENTATION §5, D-039).
 * Owns: `priority = TIER × importance/5 × (1 + JD_BOOST) × GAP` and the categorical band rules.
 * Does not: order a roadmap (roadmap/ does) or write reasons (reasons.ts does).
 * Why: numbers order the list; bands are what students see, because "Critical" is defensible and "0.73" is not.
 */
import { levelRank, type EvidenceLevel } from "../../constants/evidence.ts";
import {
  DONE_LEVEL,
  GAP_FACTOR,
  IMPORTANCE_SCALE,
  JD_BOOST,
  TIER_WEIGHT,
} from "../../constants/weights.ts";
import type { JdEmphasis, PriorityBand } from "../../schemas/ai.ts";
import type { RoleRequirement } from "../../schemas/knowledge.ts";

/** Everything the formula needs for one skill. */
export interface PriorityInput {
  requirement: Pick<RoleRequirement, "tier" | "importance">;
  emphasis: JdEmphasis;
  level: EvidenceLevel;
}

/** Factors shown in "Why is this next?". */
export interface PriorityBreakdown {
  tierWeight: number;
  importanceFactor: number;
  jdFactor: number;
  gapFactor: number;
  priority: number;
}

/**
 * Computes the priority and exposes each factor.
 * @param input - Requirement tier/importance, JD emphasis and merged evidence level.
 * @returns Factors and the product rounded to 2 decimals.
 * @example computePriority({ requirement: { tier: "core", importance: 5 }, emphasis: "must", level: "not-observed" }).priority // 4.5
 */
export function computePriority(input: PriorityInput): PriorityBreakdown {
  const tierWeight = TIER_WEIGHT[input.requirement.tier];
  const importanceFactor = input.requirement.importance / IMPORTANCE_SCALE;
  const jdFactor = 1 + JD_BOOST[input.emphasis];
  const gapFactor = GAP_FACTOR[input.level];
  const priority = Math.round(tierWeight * importanceFactor * jdFactor * gapFactor * 100) / 100;
  return { tierWeight, importanceFactor, jdFactor, gapFactor, priority };
}

/**
 * Whether a level counts as done (working code exists).
 * @param level - Merged evidence level.
 * @returns True at "implementation" or above.
 */
export function isDone(level: EvidenceLevel): boolean {
  return levelRank(level) >= levelRank(DONE_LEVEL);
}

/**
 * Displayed band (D-039).
 * Critical: core + JD must + not done. High: core and not done, any JD "must" that is not done, or a
 * prerequisite blocking a Critical skill. Medium: supporting tier or a JD mention. Later: everything else,
 * including done skills.
 * @param input - Same input as {@link computePriority}.
 * @param blocksCritical - True when this skill is an unfinished prerequisite of a Critical skill.
 * @returns The band.
 */
export function priorityBand(input: PriorityInput, blocksCritical = false): PriorityBand {
  if (isDone(input.level)) return "later";
  const core = input.requirement.tier === "core";
  if (core && input.emphasis === "must") return "critical";
  if (core || input.emphasis === "must" || blocksCritical) return "high";
  if (input.requirement.tier === "supporting" || input.emphasis === "mentioned") return "medium";
  return "later";
}
