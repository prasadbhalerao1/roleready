/**
 * @file Grades a project's own Proof Check criteria against implementation evidence.
 * Owns: found / partial / missing per project criterion, and the skills a check is allowed to upgrade.
 * Does not: perform I/O, apply the 70% threshold (evaluate.ts) or grade the generic criteria (criteria.ts).
 * Why: a dependency or a README word can never prove a skill (D-066). A criterion is found only when the
 * evidence engine sees one of its skills implemented in this repository, or a committed file the criterion
 * names; a dependency- or README-only match is partial and says what is missing.
 */
import { levelRank } from "../../constants/evidence.ts";
import type { Evidence } from "../../schemas/evidence.ts";
import type { RepoSnapshot } from "../../schemas/github.ts";
import type { EvidenceRule, Matcher, Project } from "../../schemas/knowledge.ts";
import type { ProofCriterionResult } from "../../schemas/proof.ts";
import { evaluateRepository } from "../detectors/engine.ts";
import { indexDependencies, type DependencyIndex } from "../detectors/manifests.ts";
import { matchMatcher } from "./criteria.ts";

/** Graded project criteria plus the skills this repository actually demonstrates. */
export interface ProjectGrading {
  criteria: ProofCriterionResult[];
  /** Skills implemented (or tested) in this repository, plus skills no rule can check from code. */
  provenSkillIds: ReadonlySet<string>;
}

/** Shared state for grading one repository. */
interface GradingContext {
  snapshot: RepoSnapshot;
  deps: DependencyIndex;
  implemented: ReadonlyMap<string, Evidence>;
  checkable: ReadonlySet<string>;
}

type Criterion = Project["proofCriteria"][number];
/** A matcher that matched, and the file it cites. */
interface Hit {
  matcher: Matcher;
  path: string;
}

/**
 * Strongest implementation-or-better evidence per skill in one repository.
 * @param snapshot - Repository snapshot.
 * @param rules - Evidence rules.
 * @returns Map from skill to its strongest implementation, tested or proof evidence.
 */
function implementedBySkill(
  snapshot: RepoSnapshot,
  rules: readonly EvidenceRule[],
): Map<string, Evidence> {
  const best = new Map<string, Evidence>();
  for (const item of evaluateRepository(snapshot, rules).evidence) {
    if (levelRank(item.level) < levelRank("implementation")) continue;
    const current = best.get(item.skillId);
    if (!current || levelRank(item.level) > levelRank(current.level)) best.set(item.skillId, item);
  }
  return best;
}

/**
 * Describes a dependency or README match for a partial result.
 * @param hit - The matcher that matched and where.
 * @returns Short human-readable description.
 */
function describeHit(hit: Hit): string {
  if ("dep" in hit.matcher) return `${hit.matcher.dep} is listed in ${hit.path}`;
  if ("readmeTerm" in hit.matcher) return `the README mentions "${hit.matcher.readmeTerm}"`;
  return `${hit.path} is committed`;
}

/**
 * Grades one criterion.
 * @param criterion - Project criterion with matchers and skills.
 * @param ctx - Grading context for the repository.
 * @returns The criterion result with citations.
 */
function gradeCriterion(criterion: Criterion, ctx: GradingContext): ProofCriterionResult {
  const base = { id: criterion.id, label: criterion.label, skillIds: criterion.skillSlugs };
  const hits = criterion.anyOf.flatMap((matcher): Hit[] => {
    const path = matchMatcher(matcher, ctx.snapshot, ctx.deps);
    return path === null ? [] : [{ matcher, path }];
  });
  const cite = (paths: string[]) => [...new Set(paths)].slice(0, 5).map((path) => ({ path }));
  // The criterion's own matcher must hit: generic unit tests do not show the load test a criterion asks for.
  const file = hits.find((hit) => "path" in hit.matcher);
  const first = file ?? hits[0];
  if (!first)
    return { ...base, status: "missing", detail: "Not found in the repository", citations: [] };
  const evidence = criterion.skillSlugs
    .map((skill) => ctx.implemented.get(skill))
    .find((item) => item !== undefined);
  if (evidence?.path) {
    const detail = `Implemented: ${evidence.detail}`.slice(0, 300);
    return {
      ...base,
      status: "found",
      detail,
      citations: cite([evidence.path, ...hits.map((h) => h.path)]),
    };
  }
  const verifiable = criterion.skillSlugs.some((skill) => ctx.checkable.has(skill));
  if (file || !verifiable) {
    return {
      ...base,
      status: "found",
      detail: `Found: ${describeHit(first)}`,
      citations: cite([first.path]),
    };
  }
  const detail =
    `Only partly shown: ${describeHit(first)}, but none of the source files read use it. ` +
    "Commit the code that implements it (outside tests and docs).";
  return {
    ...base,
    status: "partial",
    detail: detail.slice(0, 300),
    citations: cite([first.path]),
  };
}

/**
 * Grades every project criterion against the repository's implementation evidence.
 * @param project - Project with its proof criteria.
 * @param snapshot - Repository snapshot (with sampled files).
 * @param rules - Evidence rules from the knowledge base.
 * @returns Criterion results and the skills this repository proves.
 * @example gradeProjectCriteria(limiter, snapshot, rules).criteria[0].status // "partial" for a dependency only
 */
export function gradeProjectCriteria(
  project: Project,
  snapshot: RepoSnapshot,
  rules: readonly EvidenceRule[],
): ProjectGrading {
  const implemented = implementedBySkill(snapshot, rules);
  const checkable = new Set(
    rules.filter((rule) => rule.evidenceType !== "dependency").map((rule) => rule.skill),
  );
  const ctx: GradingContext = {
    snapshot,
    deps: indexDependencies(snapshot),
    implemented,
    checkable,
  };
  const criteria = project.proofCriteria.map((criterion) => gradeCriterion(criterion, ctx));
  const allSkills = project.proofCriteria.flatMap((c) => c.skillSlugs);
  const proven = new Set([
    ...implemented.keys(),
    ...allSkills.filter((skill) => !checkable.has(skill)),
  ]);
  return { criteria, provenSkillIds: proven };
}
