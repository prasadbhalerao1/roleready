/**
 * @file Proof Check evaluator: turns a repository snapshot into per-criterion results and skill upgrades.
 * Owns: combining guards, generic and project criteria, the 70% upgrade threshold and proof evidence.
 * Does not: perform I/O, read the clock (receives `now`), or decide UI wording.
 * Why: proof must be deterministic and explainable, so every result cites the rule and file it came from.
 */
import type { Evidence } from "../../schemas/evidence.ts";
import type { RepoSnapshot } from "../../schemas/github.ts";
import type { Project } from "../../schemas/knowledge.ts";
import type { ProofCriterionResult, ProofResult } from "../../schemas/proof.ts";
import { indexDependencies } from "../detectors/manifests.ts";
import { genericCriteria, matchMatcher, type DemoStatus } from "./criteria.ts";
import { checkGuards } from "./guards.ts";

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
}

/**
 * Evaluates the project's own proof criteria.
 * @param input - Proof input.
 * @returns One result per project criterion.
 */
function projectCriteria(input: ProofInput): ProofCriterionResult[] {
  const deps = indexDependencies(input.snapshot);
  return input.project.proofCriteria.map((criterion) => {
    const paths = criterion.anyOf
      .map((m) => matchMatcher(m, input.snapshot, deps))
      .filter((p): p is string => p !== null);
    return {
      id: criterion.id,
      label: criterion.label,
      status: paths.length ? "found" : "missing",
      detail: paths.length ? `Found in ${paths[0] ?? ""}` : "Not found in the repository",
      skillIds: criterion.skillSlugs,
      citations: [...new Set(paths)].slice(0, 5).map((path) => ({ path })),
    };
  });
}

/**
 * Runs a Proof Check.
 * @param input - Project, repository snapshot, username, demo status and current time.
 * @returns The full result; skills upgrade only when guards pass and ≥ 70% of criteria are found.
 * @example evaluateProof({ project, snapshot, username: "octocat", demo: "absent", now }).summary
 */
export function evaluateProof(input: ProofInput): ProofResult {
  const guardFailures = checkGuards(input.snapshot, input.username);
  const generic = genericCriteria(input.snapshot, input.demo);
  const project = projectCriteria(input);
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
    ? [...new Set(criteria.filter((c) => c.status === "found").flatMap((c) => c.skillIds))]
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
 * @param result - Proof Check result.
 * @returns One proof-checked item per upgraded skill (empty when no upgrade).
 */
export function proofEvidence(result: ProofResult): Evidence[] {
  if (!result.upgradesSkills) return [];
  return result.upgradedSkillIds.map((skillId) => {
    const criterion = result.criteria.find(
      (c) => c.status === "found" && c.skillIds.includes(skillId),
    );
    const path = criterion?.citations[0]?.path ?? "README.md";
    return {
      id: `proof:${result.projectId}:${skillId}`,
      skillId,
      level: "proof-checked",
      source: "proof-check",
      ruleId: criterion?.id ?? "proof",
      repo: result.repo,
      path,
      detail: `Proof Check of ${result.repo} on ${result.checkedAt.slice(0, 10)}: ${criterion?.label ?? "criteria met"}`,
    };
  });
}
