/**
 * @file Prioritisation weights (IMPLEMENTATION §5). Every number is explained so the formula can be shown to
 * students in "Why is this next?".
 * Owns: tier weights, job-description boost and the evidence-gap factor.
 * Does not: compute priorities (domain/priority does).
 * Why: principle 1 — decisions come from visible, reviewable constants, not from a model.
 */
import type { EvidenceLevel } from "./evidence.ts";

/** Role tier weight: core skills are screened in every interview loop; advanced ones distinguish later. */
export const TIER_WEIGHT = {
  core: 3,
  supporting: 2,
  advanced: 1,
} as const;

/** Extra weight when the student's own target JD asks for the skill: "must" outranks a mention. */
export const JD_BOOST = {
  must: 0.5,
  mentioned: 0.25,
  none: 0,
} as const;

/**
 * How much of the skill is still missing at each evidence level. A claim closes little of the gap,
 * a dependency a bit more, working code most of it; proof-checked work closes it fully.
 */
export const GAP_FACTOR: Readonly<Record<EvidenceLevel, number>> = {
  "not-observed": 1,
  claimed: 0.85,
  dependency: 0.65,
  implementation: 0.3,
  tested: 0.1,
  "proof-checked": 0,
};

/** Role importance (1–5) is divided by this to give a 0.2–1.0 fine-tuner inside a tier. */
export const IMPORTANCE_SCALE = 5;

/** A skill counts as done once the student has working code for it (D-037). */
export const DONE_LEVEL: EvidenceLevel = "implementation";
