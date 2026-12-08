/**
 * @file Generic evidence rule engine: evaluates data rules against one repository snapshot.
 * Owns: dependency, path and content matching per rule, `requires` chains, and the rule-type → ladder mapping.
 * Does not: contain any skill-specific branch (D-038), perform I/O, or merge evidence across repositories.
 * Implementation rules never match docs or test files; testing rules never count as implementation (D-066).
 * Why: every finding must cite the rule and file that produced it, and new skills must need only new data.
 */
import type { EvidenceLevel } from "../../constants/evidence.ts";
import type { Evidence } from "../../schemas/evidence.ts";
import type { RepoSnapshot } from "../../schemas/github.ts";
import type { EvidenceRule } from "../../schemas/knowledge.ts";
import { distinctCommitDays } from "./activity.ts";
import { findContent } from "./content-match.ts";
import { matchesAny } from "./globs.ts";
import { indexDependencies, type DependencyIndex } from "./manifests.ts";
import { isIgnoredPath } from "./sampling.ts";

/** Evidence and notes produced for one repository. */
export interface RepoEvaluation {
  evidence: Evidence[];
  notes: string[];
}

/** Where and why a rule matched, before a level is assigned. */
interface RuleHit {
  rule: EvidenceRule;
  path: string;
  line?: number;
  detail: string;
}

/** Rule types that demonstrate building something (D-037). */
const IMPLEMENTATION_TYPES = new Set(["implementation", "artifact", "workflow"]);

/** Prose files: writing about a skill is a claim (readme.ts), never implementation (D-066). */
const DOC_FILE = /\.(?:md|mdx|markdown|txt|rst|adoc)$/i;

/** Test files and folders: code here exercises a skill; it is not where the skill is implemented (D-066). */
export const TEST_FILE =
  /(?:^|\/)(?:tests?|__tests__|spec)\/|\.(?:test|spec)\.[^/]+$|(?:^|\/)test_[^/]+\.py$|_test\.(?:py|go)$/i;

/**
 * Matches a dependency rule against the manifest index.
 * @param rule - Rule with `dependencies`.
 * @param deps - Dependency index of the repository.
 * @returns The hit citing the manifest, or null.
 */
function matchDependency(rule: EvidenceRule, deps: DependencyIndex): RuleHit | null {
  for (const name of rule.dependencies ?? []) {
    const path = deps.byName.get(name.toLowerCase());
    if (path) return { rule, path, detail: `${name} listed in ${path}` };
  }
  return null;
}

/**
 * Checks whether a path is outside ignored directories and the rule's exclusions.
 * @param path - Repository-relative path.
 * @param rule - Evidence rule.
 * @returns True when the rule may inspect this path.
 */
function isRulePathAllowed(path: string, rule: EvidenceRule): boolean {
  if (isIgnoredPath(path)) return false;
  // A doc file only counts for a rule that explicitly targets docs (e.g. a published README).
  if (DOC_FILE.test(path) && !rule.pathPatterns?.some((glob) => DOC_FILE.test(glob))) return false;
  // `bcrypt` inside auth.test.ts shows a test, not an auth implementation.
  if (IMPLEMENTATION_TYPES.has(rule.evidenceType) && TEST_FILE.test(path)) return false;
  const excluded = rule.excludePathPatterns;
  return !excluded?.length || !matchesAny(path, excluded);
}

/**
 * Matches a path or content rule.
 * @param rule - Rule with `pathPatterns` and optional `contentPatterns`.
 * @param snapshot - Repository snapshot.
 * @param commitDays - Distinct UTC commit days in the snapshot.
 * @returns The hit citing the file (and line for content), or null.
 */
function matchFiles(
  rule: EvidenceRule,
  snapshot: RepoSnapshot,
  commitDays: number,
): RuleHit | null {
  if (rule.minCommitDays !== undefined && commitDays < rule.minCommitDays) return null;
  const globs = rule.pathPatterns ?? [];
  if (rule.contentPatterns?.length) {
    const samples = snapshot.samples.filter((s) => isRulePathAllowed(s.path, rule));
    const hit = findContent(samples, globs, rule.contentPatterns);
    return hit
      ? {
          rule,
          path: hit.path,
          line: hit.line,
          detail: `${rule.label}: \`${hit.token}\` in ${hit.path}`,
        }
      : null;
  }
  const entry = snapshot.paths.find(
    (p) => p.size > 0 && isRulePathAllowed(p.path, rule) && matchesAny(p.path, globs),
  );
  return entry ? { rule, path: entry.path, detail: `${rule.label}: ${entry.path}` } : null;
}

/**
 * Maps a rule hit to its evidence level.
 * @param rule - The matched rule.
 * @param implementedSkills - Skills with an implementation-type hit in the same repository.
 * @returns The ladder level (testing counts as "tested" only on top of an implementation).
 */
function levelFor(rule: EvidenceRule, implementedSkills: ReadonlySet<string>): EvidenceLevel {
  if (rule.evidenceType === "dependency") return "dependency";
  if (rule.evidenceType === "testing")
    return implementedSkills.has(rule.skill) ? "tested" : "implementation";
  return "implementation";
}

/**
 * Evaluates every rule against one repository.
 * @param snapshot - Bounded repository snapshot (manifests, tree, sampled files).
 * @param rules - Evidence rules from the knowledge base.
 * @returns Cited evidence (one item per matched rule) and parsing notes.
 * @example evaluateRepository(snapshot, rules).evidence[0] // { ruleId: "dep-redis", path: "package.json", ... }
 */
export function evaluateRepository(
  snapshot: RepoSnapshot,
  rules: readonly EvidenceRule[],
): RepoEvaluation {
  const deps = indexDependencies(snapshot);
  const commitDays = distinctCommitDays(snapshot.commitDates);
  const hits = rules
    .map((rule) =>
      rule.evidenceType === "dependency"
        ? matchDependency(rule, deps)
        : matchFiles(rule, snapshot, commitDays),
    )
    .filter((hit): hit is RuleHit => hit !== null);
  const matchedKeys = new Set(hits.map((hit) => hit.rule.key));
  const valid = hits.filter((hit) =>
    (hit.rule.requires ?? []).every((key) => matchedKeys.has(key)),
  );
  const implemented = new Set(
    valid
      .filter((hit) => IMPLEMENTATION_TYPES.has(hit.rule.evidenceType))
      .map((hit) => hit.rule.skill),
  );
  const evidence = valid.map((hit): Evidence => ({
    id: `${hit.rule.key}:${snapshot.name}:${hit.path}`.slice(0, 300),
    skillId: hit.rule.skill,
    level: levelFor(hit.rule, implemented),
    source: "github",
    ruleId: hit.rule.key,
    repo: snapshot.name,
    path: hit.path.slice(0, 400),
    ...(hit.line === undefined ? {} : { line: hit.line }),
    detail: hit.detail.slice(0, 300),
    caveat: hit.rule.caveat,
  }));
  return { evidence, notes: deps.notes };
}
