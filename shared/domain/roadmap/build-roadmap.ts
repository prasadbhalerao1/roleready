/**
 * @file Builds the personalised, prerequisite-ordered roadmap for a role (IMPLEMENTATION §5).
 * Owns: per-skill level, priority, band, status (done / in-progress / locked / next / gap), blockers and reasons.
 * Does not: render anything or read storage; inputs arrive as plain data.
 * Why: the same pure function runs in the browser after every edit, so re-ranking is instant and testable.
 */
import { levelRank, type EvidenceLevel } from "../../constants/evidence.ts";
import type { JdEmphasis, JdRequirement, PriorityBand } from "../../schemas/ai.ts";
import type { Role, RoleRequirement, Skill } from "../../schemas/knowledge.ts";
import { levelOf, type SkillEvidence } from "../evidence/merge.ts";
import { computePriority, isDone, priorityBand } from "../priority/compute.ts";
import { buildReasons } from "../priority/reasons.ts";
import { impliedFoundations } from "./implied.ts";
import { topoSort } from "./topo-sort.ts";

/** Roadmap status of one skill. */
export type RoadmapStatus = "done" | "next" | "gap" | "locked" | "in-progress";

/** One roadmap entry. */
export interface RoadmapItem {
  skillId: string;
  name: string;
  level: EvidenceLevel;
  status: RoadmapStatus;
  priority: number;
  band: PriorityBand;
  order: number;
  reasons: string[];
  blockedBy: string[];
  phaseId: string;
}

/** Inputs for {@link buildRoadmap}. */
export interface RoadmapInput {
  role: Role;
  skills: ReadonlyMap<string, Skill>;
  evidence: ReadonlyMap<string, SkillEvidence>;
  jd?: readonly JdRequirement[];
  inProgressSkillIds?: readonly string[];
}

/** Per-skill facts computed once before ordering. */
interface SkillFacts {
  req: RoleRequirement;
  name: string;
  level: EvidenceLevel;
  emphasis: JdEmphasis;
  jd: JdRequirement | undefined;
  priority: number;
  prereqs: string[];
  phaseId: string;
}

/**
 * Computes level, emphasis, priority and in-role prerequisites for every role skill.
 * @param input - Roadmap input.
 * @returns Facts keyed by skill slug, in role order.
 */
function collectFacts(input: RoadmapInput): Map<string, SkillFacts> {
  const inRole = new Set(input.role.requirements.map((r) => r.skillSlug));
  const jdBySkill = new Map((input.jd ?? []).map((r) => [r.skillId, r]));
  const phaseOf = new Map(
    input.role.phases.flatMap((p) => p.skillSlugs.map((s) => [s, p.id] as const)),
  );
  return new Map(
    input.role.requirements.map((req) => {
      const skill = input.skills.get(req.skillSlug);
      const level = levelOf(input.evidence, req.skillSlug);
      const jd = jdBySkill.get(req.skillSlug);
      const emphasis = jd?.emphasis ?? "none";
      const prereqs = (skill?.prerequisites ?? [])
        .filter((p) => p.strength === "required" && inRole.has(p.slug))
        .map((p) => p.slug);
      const priority = computePriority({ requirement: req, emphasis, level }).priority;
      const phaseId = phaseOf.get(req.skillSlug) ?? "";
      return [
        req.skillSlug,
        {
          req,
          name: skill?.name ?? req.skillSlug,
          level,
          emphasis,
          jd,
          priority,
          prereqs,
          phaseId,
        },
      ];
    }),
  );
}

/**
 * Slugs that are unfinished prerequisites of a Critical skill (shown as High, D-039).
 * @param facts - Per-skill facts.
 * @returns Blocking prerequisite slugs.
 */
function criticalBlockers(facts: ReadonlyMap<string, SkillFacts>): Set<string> {
  const result = new Set<string>();
  for (const f of facts.values()) {
    if (priorityBand({ requirement: f.req, emphasis: f.emphasis, level: f.level }) === "critical") {
      for (const pre of f.prereqs) result.add(pre);
    }
  }
  return result;
}

/**
 * Status of one skill before `next` is chosen.
 * @param f - Skill facts.
 * @param blockedBy - Unmet prerequisites.
 * @param inProgress - Whether the student marked it in progress.
 * @returns Status.
 */
function statusOf(f: SkillFacts, blockedBy: readonly string[], inProgress: boolean): RoadmapStatus {
  if (isDone(f.level)) return "done";
  if (inProgress) return "in-progress";
  return blockedBy.length > 0 ? "locked" : "gap";
}

/**
 * Builds the roadmap.
 * @param input - Role, catalogue skills, merged evidence, JD requirements and in-progress overrides.
 * A foundation that proven code already builds on never locks what comes after it, and is not suggested
 * next while anything else is open (D-067).
 * @returns Items in prerequisite-respecting order; exactly one item is `next` unless all are done or locked.
 * @example buildRoadmap({ role, skills, evidence }).find((i) => i.status === "next")
 */
export function buildRoadmap(input: RoadmapInput): RoadmapItem[] {
  const facts = collectFacts(input);
  const all = [...facts.entries()];
  const priorityOf = (slug: string) => facts.get(slug)?.priority ?? 0;
  const nameOf = (slug: string) => facts.get(slug)?.name ?? slug;
  const edges = all.flatMap(([slug, f]) => f.prereqs.map((pre) => [pre, slug] as const));
  const order = topoSort(
    all.map(([slug]) => slug),
    edges,
    (a, b) => priorityOf(b) - priorityOf(a) || nameOf(a).localeCompare(nameOf(b)),
  );
  const rank = new Map(order.map((slug, index) => [slug, index]));
  const blockers = criticalBlockers(facts);
  const inProgress = new Set(input.inProgressSkillIds ?? []);
  const done = all.filter(([, f]) => isDone(f.level)).map(([slug]) => slug);
  const implied = impliedFoundations(done, (slug) => facts.get(slug)?.prereqs ?? []);
  const unmet = (slug: string) =>
    !implied.has(slug) && levelRank(levelOf(input.evidence, slug)) < levelRank("dependency");
  const items = all.map(([slug, f]): RoadmapItem => {
    const blockedBy = f.prereqs.filter(unmet);
    const unlocks = all
      .filter(([, other]) => other.prereqs.includes(slug))
      .map(([, other]) => other.name);
    return {
      skillId: slug,
      name: f.name,
      level: f.level,
      status: statusOf(f, blockedBy, inProgress.has(slug)),
      priority: f.priority,
      band: priorityBand(
        { requirement: f.req, emphasis: f.emphasis, level: f.level },
        blockers.has(slug),
      ),
      order: rank.get(slug) ?? 0,
      reasons: buildReasons({
        roleName: input.role.name,
        requirement: f.req,
        ...(f.jd ? { jd: f.jd } : {}),
        level: f.level,
        unlocks,
      }),
      blockedBy,
      phaseId: f.phaseId,
    };
  });
  items.sort((a, b) => a.order - b.order);
  markNext(items, implied);
  return items;
}

/**
 * Marks the single highest-priority unlocked, unfinished skill as `next` (in place; earliest wins ties),
 * preferring skills that proven code does not already imply.
 * @param items - Roadmap items in order.
 * @param implied - Foundations implied by finished skills.
 */
function markNext(items: RoadmapItem[], implied: ReadonlySet<string>): void {
  const open = items.filter((i) => i.status === "gap" || i.status === "in-progress");
  const pool = open.some((i) => !implied.has(i.skillId))
    ? open.filter((i) => !implied.has(i.skillId))
    : open;
  const best = pool.reduce<RoadmapItem | undefined>(
    (top, item) => (!top || item.priority > top.priority ? item : top),
    undefined,
  );
  if (best) best.status = "next";
}
