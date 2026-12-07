/**
 * @file Human-readable reasons behind a skill's priority.
 * Owns: the generated sentences shown in "Why is this next?" and sent (as data) to the briefing prompt.
 * Does not: change priorities; it only explains inputs the formula already used.
 * Why: a recommendation the student cannot question is advice they cannot trust.
 */
import type { EvidenceLevel } from "../../constants/evidence.ts";
import type { JdRequirement } from "../../schemas/ai.ts";
import type { RoleRequirement } from "../../schemas/knowledge.ts";

/** Inputs for {@link buildReasons}. */
export interface ReasonInput {
  roleName: string;
  requirement: Pick<RoleRequirement, "tier">;
  jd?: Pick<JdRequirement, "emphasis" | "quote">;
  level: EvidenceLevel;
  /** Names of skills this one unlocks. */
  unlocks: readonly string[];
}

const TIER_TEXT = { core: "Core", supporting: "Supporting", advanced: "Advanced" } as const;

const LEVEL_TEXT: Readonly<Record<EvidenceLevel, string>> = {
  "not-observed": "Not observed in your public repositories yet",
  claimed: "Only claimed so far (resume, README or self-report)",
  dependency: "Listed as a dependency, but no implementation found",
  implementation: "Working code found",
  tested: "Implemented and tested",
  "proof-checked": "Proof-checked in a project",
};

/** Longest quote kept inside a reason. */
const QUOTE_IN_REASON = 60;

/**
 * Builds up to four short reasons, most important first.
 * @param input - Role, tier, JD requirement, level and unlocked skills.
 * @returns Reason sentences.
 * @example buildReasons({ roleName: "Backend Developer", requirement: { tier: "core" }, level: "dependency", unlocks: [] })
 */
export function buildReasons(input: ReasonInput): string[] {
  const reasons = [`${TIER_TEXT[input.requirement.tier]} for ${input.roleName}`];
  if (input.jd && input.jd.emphasis !== "none") {
    const quote =
      input.jd.quote.length > QUOTE_IN_REASON
        ? `${input.jd.quote.slice(0, QUOTE_IN_REASON)}…`
        : input.jd.quote;
    reasons.push(
      `Your job description ${input.jd.emphasis === "must" ? "requires it" : "mentions it"}: "${quote}"`,
    );
  }
  reasons.push(LEVEL_TEXT[input.level]);
  if (input.unlocks.length > 0) {
    const shown = input.unlocks.slice(0, 2).join(", ");
    const more = input.unlocks.length > 2 ? ` and ${input.unlocks.length - 2} more` : "";
    reasons.push(`Unlocks ${shown}${more}`);
  }
  return reasons.slice(0, 4);
}
