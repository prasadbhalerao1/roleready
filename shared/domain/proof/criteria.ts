/**
 * @file Proof Check criteria: the generic engineering checks every project gets, and data-driven matchers.
 * Owns: README sections, non-empty tests, CI, commit spread, deployment status and Matcher evaluation.
 * Does not: decide upgrades (evaluate.ts does) or perform the demo HEAD request (backend safe-head does).
 * Why: each check is a plain, verifiable fact with a citation, so a student can reproduce the result by hand.
 */
import type { ProofCriterionResult } from "../../schemas/proof.ts";
import type { RepoSnapshot } from "../../schemas/github.ts";
import type { Matcher } from "../../schemas/knowledge.ts";
import { distinctCommitDays } from "../detectors/activity.ts";
import { matchesAny } from "../detectors/globs.ts";
import type { DependencyIndex } from "../detectors/manifests.ts";

/** Outcome of the server-side demo URL check. */
export type DemoStatus = "reachable" | "unreachable" | "absent";

/** README headings that show an engineered project; two or more are required. */
const README_SECTIONS: readonly [string, RegExp][] = [
  ["setup", /^#{1,4}\s*(?:setup|installation|getting started|running locally|quick ?start)/im],
  ["usage", /^#{1,4}\s*(?:usage|api|endpoints|how to use)/im],
  ["design", /^#{1,4}\s*(?:design|architecture|how it works|approach)/im],
  ["testing", /^#{1,4}\s*(?:testing|tests|running tests)/im],
];
const TEST_GLOBS = [
  "**/*.test.*",
  "**/*.spec.*",
  "**/test_*.py",
  "**/*_test.py",
  "**/*_test.go",
  "**/tests/**/*.py",
  "**/__tests__/**",
];
const CI_GLOBS = [".github/workflows/*.yml", ".github/workflows/*.yaml", ".gitlab-ci.yml"];
/** Distinct commit days for "found"; 2 days is partial (iterative work, not a one-sitting upload). */
const SPREAD_FOUND_DAYS = 3;

type Result = ProofCriterionResult;

/**
 * Builds a criterion result.
 * @param base - Id, label and skills.
 * @param status - Outcome.
 * @param detail - Explanation shown to the student.
 * @param paths - Citations.
 * @returns The criterion result.
 */
function result(
  base: Pick<Result, "id" | "label" | "skillIds">,
  status: Result["status"],
  detail: string,
  paths: string[] = [],
): Result {
  return { ...base, status, detail, citations: paths.slice(0, 5).map((path) => ({ path })) };
}

/**
 * Grades a count against "found" and "partial" minimums.
 * @param count - Observed count.
 * @param found - Minimum for found.
 * @param partial - Minimum for partial.
 * @returns Criterion status.
 */
function grade(count: number, found: number, partial: number): Result["status"] {
  if (count >= found) return "found";
  return count >= partial ? "partial" : "missing";
}

/**
 * README criterion: at least two of setup, usage, design and testing sections.
 * @param readme - README text.
 * @returns Criterion result.
 */
function readmeCriterion(readme: string | undefined): Result {
  const sections = README_SECTIONS.filter(([, pattern]) => pattern.test(readme ?? "")).map(
    ([name]) => name,
  );
  const detail = sections.length
    ? `Sections found: ${sections.join(", ")}`
    : "No setup, usage, design or testing headings found";
  const base = {
    id: "proof.readme-sections",
    label: "README explains setup, usage, design or testing",
    skillIds: [],
  };
  return result(base, grade(sections.length, 2, 1), detail, readme ? ["README.md"] : []);
}

/**
 * Criterion from a list of matching files.
 * @param base - Id, label and skills.
 * @param paths - Matching files.
 * @param texts - Detail when found / when missing.
 * @returns Criterion result.
 */
function filesCriterion(
  base: Pick<Result, "id" | "label" | "skillIds">,
  paths: string[],
  texts: [string, string],
): Result {
  return result(
    base,
    paths.length ? "found" : "missing",
    paths.length ? texts[0] : texts[1],
    paths,
  );
}

/** Detail text per demo status. */
const DEMO_DETAIL: Readonly<Record<DemoStatus, [Result["status"], string]>> = {
  reachable: ["found", "Demo URL responded"],
  unreachable: ["partial", "Demo URL did not respond with 2xx/3xx"],
  absent: ["missing", "No demo URL given"],
};

/**
 * Evaluates the five generic criteria.
 * @param snapshot - Repository snapshot.
 * @param demo - Demo URL check outcome.
 * @returns Generic criterion results.
 */
export function genericCriteria(snapshot: RepoSnapshot, demo: DemoStatus): Result[] {
  const tests = snapshot.paths
    .filter((p) => p.size > 0 && matchesAny(p.path, TEST_GLOBS))
    .map((p) => p.path);
  const ci = snapshot.paths.filter((p) => matchesAny(p.path, CI_GLOBS)).map((p) => p.path);
  const days = distinctCommitDays(snapshot.commitDates);
  const [demoStatus, demoDetail] = DEMO_DETAIL[demo];
  return [
    readmeCriterion(snapshot.readme),
    filesCriterion(
      { id: "proof.tests-present", label: "Non-empty test files", skillIds: ["testing"] },
      tests,
      [`${tests.length} non-empty test file(s)`, "No non-empty test files found"],
    ),
    filesCriterion(
      { id: "proof.ci", label: "Continuous integration workflow", skillIds: ["ci-cd"] },
      ci,
      ["Workflow file present", "No CI workflow file found"],
    ),
    result(
      {
        id: "proof.commit-spread",
        label: `Commits on at least ${SPREAD_FOUND_DAYS} different days`,
        skillIds: [],
      },
      grade(days, SPREAD_FOUND_DAYS, 2),
      `Commits on ${days} distinct day(s) (UTC)`,
    ),
    result(
      { id: "proof.deployed", label: "Live deployment responds", skillIds: [] },
      demoStatus,
      demoDetail,
    ),
  ];
}

/**
 * Evaluates one data matcher.
 * @param matcher - Dependency, path glob or README term.
 * @param snapshot - Repository snapshot.
 * @param deps - Dependency index.
 * @returns The citation path when matched, otherwise null.
 */
export function matchMatcher(
  matcher: Matcher,
  snapshot: RepoSnapshot,
  deps: DependencyIndex,
): string | null {
  if ("dep" in matcher) return deps.byName.get(matcher.dep.toLowerCase()) ?? null;
  if ("path" in matcher)
    return (
      snapshot.paths.find((p) => p.size > 0 && matchesAny(p.path, [matcher.path]))?.path ?? null
    );
  return (snapshot.readme ?? "").toLowerCase().includes(matcher.readmeTerm.toLowerCase())
    ? "README.md"
    : null;
}
