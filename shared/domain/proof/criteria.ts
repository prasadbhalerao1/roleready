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
import { isIgnoredPath } from "../detectors/sampling.ts";

/** Outcome of the server-side demo URL check. */
export type DemoStatus = "reachable" | "unreachable" | "absent";

/** Tokens that distinguish real test files from empty stubs or placeholders. */
const TEST_ASSERTION_TOKENS = [
  "describe(",
  "it(",
  "test(",
  "def test_",
  "func Test",
  "assert",
  "expect(",
  "pytest",
];

/** Tokens that show a CI workflow runs checks or builds. */
const CI_STEP_TOKENS = ["test", "pytest", "vitest", "jest", "lint", "check", "build"];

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
const SPREAD_PARTIAL_DAYS = 2;
/** README sections for "found"; one section is partial (a README that explains something, but little). */
const README_FOUND_SECTIONS = 2;
const README_PARTIAL_SECTIONS = 1;
/** Citations kept per criterion: enough to verify by hand without flooding the result. */
const MAX_CITATIONS = 5;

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
  return {
    ...base,
    status,
    detail,
    citations: paths.slice(0, MAX_CITATIONS).map((path) => ({ path })),
  };
}

/**
 * Non-empty, non-vendored files whose path matches any glob.
 * @param snapshot - Repository snapshot.
 * @param globs - Path globs.
 * @returns Matching paths in tree order.
 */
function filesMatching(snapshot: RepoSnapshot, globs: readonly string[]): string[] {
  return snapshot.paths
    .filter((p) => p.size > 0 && !isIgnoredPath(p.path) && matchesAny(p.path, globs))
    .map((p) => p.path);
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
  return result(
    base,
    grade(sections.length, README_FOUND_SECTIONS, README_PARTIAL_SECTIONS),
    detail,
    readme ? ["README.md"] : [],
  );
}

/**
 * Grades file presence and, when sampled, verifies expected content tokens.
 * @param opts - Criterion configuration and snapshot inputs.
 * @param opts.base - Id, label and skills.
 * @param opts.paths - Matching non-ignored files.
 * @param opts.snapshot - Repository snapshot (for sampled file texts).
 * @param opts.tokens - Tokens expected in sampled files.
 * @param opts.texts - Found, sampled-without-tokens, and missing detail messages.
 * @returns Criterion result.
 */
function sampledFilesCriterion(opts: {
  base: Pick<Result, "id" | "label" | "skillIds">;
  paths: string[];
  snapshot: RepoSnapshot;
  tokens: readonly string[];
  texts: [found: string, unverified: string, missing: string];
}): Result {
  const { base, paths, snapshot, tokens, texts } = opts;
  if (!paths.length) return result(base, "missing", texts[2]);
  const pathSet = new Set(paths);
  const sampled = snapshot.samples.filter((s) => pathSet.has(s.path));
  // A file we did not read is unverified, not found: a test file can exist and assert nothing (D-066).
  if (sampled.some((s) => tokens.some((t) => s.text.includes(t)))) {
    return result(base, "found", texts[0], paths);
  }
  return result(base, "partial", texts[1], paths);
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
  const tests = filesMatching(snapshot, TEST_GLOBS);
  const ci = filesMatching(snapshot, CI_GLOBS);
  const days = distinctCommitDays(snapshot.commitDates);
  const [demoStatus, demoDetail] = DEMO_DETAIL[demo];
  return [
    readmeCriterion(snapshot.readme),
    sampledFilesCriterion({
      base: { id: "proof.tests-present", label: "Non-empty test files", skillIds: ["testing"] },
      paths: tests,
      snapshot,
      tokens: TEST_ASSERTION_TOKENS,
      texts: [
        `${tests.length} non-empty test file(s)`,
        "Test file(s) found, but no test assertions were found in the files read",
        "No non-empty test files found",
      ],
    }),
    sampledFilesCriterion({
      base: { id: "proof.ci", label: "Continuous integration workflow", skillIds: ["ci-cd"] },
      paths: ci,
      snapshot,
      tokens: CI_STEP_TOKENS,
      texts: [
        "Workflow file present",
        "Workflow file present, but no test or build step was found in the files read",
        "No CI workflow file found",
      ],
    }),
    result(
      {
        id: "proof.commit-spread",
        label: `Commits on at least ${SPREAD_FOUND_DAYS} different days`,
        skillIds: [],
      },
      grade(days, SPREAD_FOUND_DAYS, SPREAD_PARTIAL_DAYS),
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
  if ("path" in matcher) return filesMatching(snapshot, [matcher.path])[0] ?? null;
  return (snapshot.readme ?? "").toLowerCase().includes(matcher.readmeTerm.toLowerCase())
    ? "README.md"
    : null;
}
