/**
 * @file Proof Check evaluator: turns a repository snapshot into per-criterion results and skill upgrades.
 * Owns: combining guards, generic and project criteria, the 70% upgrade threshold and proof evidence.
 * Does not: perform I/O, read the clock (receives `now`), or decide UI wording.
 * Why: proof must be deterministic and explainable, so every result cites the rule and file it came from.
 */
import type { Evidence } from "../../schemas/evidence.ts";
import type { RepoSnapshot } from "../../schemas/github.ts";
import type { EvidenceRule, Project } from "../../schemas/knowledge.ts";
import type { ProofCriterionResult, ProofResult } from "../../schemas/proof.ts";
import { genericCriteria, type DemoStatus } from "./criteria.ts";
import { checkGuards } from "./guards.ts";
import { gradeProjectCriteria } from "./project-criteria.ts";

/** Share of criteria that must be found before skills are upgraded to proof-checked. */
export const UPGRADE_THRESHOLD = 0.7;

/** Inputs for {@link evaluateProof}. */
export interface ProofInput {
  project: Project;
  snapshot: RepoSnapshot;
  username: string;
  demo: DemoStatus;
  /** ISO timestamp supplied by the caller (keeps the function pure). */
  now: string;
  /** Evidence rules: project criteria are graded against implementation evidence (D-066). */
  rules: readonly EvidenceRule[];
}

/**
 * Runs a Proof Check.
 * @param input - Project, repository snapshot, username, demo status, current time and evidence rules.
 * @returns The full result; skills upgrade only when guards pass, ≥ 70% of criteria are found and the
 * repository's own code implements the skill.
 * @example evaluateProof({ project, snapshot, username: "octocat", demo: "absent", now, rules }).summary
 */
export function evaluateProof(input: ProofInput): ProofResult {
  const guardFailures = checkGuards(input.snapshot, input.username);
  const generic = genericCriteria(input.snapshot, input.demo);
  const { criteria: project, provenSkillIds } = gradeProjectCriteria(
    input.project,
    input.snapshot,
    input.rules,
  );
  const criteria = [...generic, ...project];
  const count = (status: ProofCriterionResult["status"]) =>
    criteria.filter((c) => c.status === status).length;
  const summary = { found: count("found"), partial: count("partial"), missing: count("missing") };
  const projectFound = project.filter((c) => c.status === "found").length;
  const upgradesSkills =
    guardFailures.length === 0 &&
    summary.found / criteria.length >= UPGRADE_THRESHOLD &&
    projectFound >= Math.ceil(project.length / 2);
  const upgradedSkillIds = upgradesSkills
    ? [
        ...new Set(
          criteria
            .filter((c) => c.status === "found")
            .flatMap((c) => c.skillIds)
            // A found criterion upgrades only skills the code itself shows, never a listed dependency.
            .filter((skill) => provenSkillIds.has(skill)),
        ),
      ]
    : [];
  return {
    projectId: input.project.slug,
    repo: input.snapshot.name,
    repoUrl: input.snapshot.url,
    checkedAt: input.now,
    criteria,
    summary,
    guardFailures,
    upgradesSkills,
    upgradedSkillIds,
  };
}

/**
 * Converts an upgrading result into proof-checked evidence for the merge step.
 * The citation is the first file of a found criterion for that skill; when no criterion cites a file the item
 * carries no path rather than an invented one (principle 2: every citation is real).
 * @param result - Proof Check result.
 * @returns One proof-checked item per upgraded skill (empty when no upgrade).
 */
export function proofEvidence(result: ProofResult): Evidence[] {
  if (!result.upgradesSkills) return [];
  return result.upgradedSkillIds.map((skillId) => {
    const criterion = result.criteria.find(
      (c) => c.status === "found" && c.skillIds.includes(skillId),
    );
    const path = criterion?.citations[0]?.path;
    return {
      id: `proof-check:${result.projectId}:${skillId}`,
      skillId,
      level: "proof-checked",
      source: "proof-check",
      ruleId: criterion?.id ?? "proof-check",
      repo: result.repo,
      ...(path ? { path } : {}),
      detail: `Proof Check found ${String(result.summary.found)} of ${String(result.criteria.length)} criteria in ${result.repo}`,
    };
  });
}
