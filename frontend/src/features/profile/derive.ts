/**
 * @file Derives everything the screens show from the stored profile and the knowledge base.
 * Owns: wiring the shared engine together (merge evidence, roadmap, phases, schedule, project ranking) and turning
 * passed Proof Checks into proof-checked evidence.
 * Does not: fetch, store, or invent numbers; every value comes from shared/domain functions.
 * Why: one pure function means the dashboard, roadmap and projects can never disagree about a skill's level.
 */
import type { Knowledge } from "@roleready/shared/knowledge";
import type { EvidenceLevel } from "@roleready/shared/constants/evidence";
import { mergeEvidence, type SkillEvidence } from "@roleready/shared/domain/evidence/merge";
import { buildRoadmap, type RoadmapItem } from "@roleready/shared/domain/roadmap/build-roadmap";
import { groupByPhase, type RoadmapPhase } from "@roleready/shared/domain/roadmap/group-phases";
import { scheduleRoadmap, type ScheduledSkill } from "@roleready/shared/domain/roadmap/schedule";
import {
  rankProjects,
  type ProjectRecommendation,
} from "@roleready/shared/domain/recommend/recommend-project";
import type { Evidence } from "@roleready/shared/schemas/evidence";
import type { Role } from "@roleready/shared/schemas/knowledge";
import type { Profile } from "@roleready/shared/schemas/profile";

/** Everything a screen needs, computed once per profile change. */
export interface DerivedProfile {
  role: Role;
  evidence: ReadonlyMap<string, SkillEvidence>;
  roadmap: RoadmapItem[];
  phases: RoadmapPhase[];
  schedule: ScheduledSkill[];
  projects: ProjectRecommendation[];
  /** Role skills per evidence level (counts, never a percentage). */
  counts: Record<EvidenceLevel, number>;
}

/**
 * Evidence created by passed Proof Checks (only checks that met the threshold with no guard failure).
 * @param profile - Stored profile.
 * @returns Proof-checked evidence items.
 */
export function proofEvidence(profile: Profile): Evidence[] {
  return Object.entries(profile.projects).flatMap(([projectId, progress]) => {
    const check = progress.lastCheck;
    if (!check?.upgradesSkills) return [];
    return check.upgradedSkillIds.map((skillId) => {
      const criterion = check.criteria.find(
        (c) => c.status === "found" && c.skillIds.includes(skillId),
      );
      const path = criterion?.citations[0]?.path;
      return {
        id: `proof-check:${projectId}:${skillId}`,
        skillId,
        level: "proof-checked" as const,
        source: "proof-check" as const,
        ruleId: criterion?.id ?? "proof-check",
        repo: check.repo,
        ...(path ? { path } : {}),
        detail: `Proof Check found ${String(check.summary.found)} of ${String(check.criteria.length)} criteria in ${check.repo}`,
      };
    });
  });
}

/**
 * Skill ids whose override matches a value.
 * @param profile - Stored profile.
 * @param value - Override value.
 * @returns Skill ids.
 */
function overridden(profile: Profile, value: "known" | "in-progress"): string[] {
  return Object.entries(profile.skillOverrides).flatMap(([id, v]) => (v === value ? [id] : []));
}

/**
 * Counts role skills per evidence level.
 * @param roadmap - Roadmap items (one per role skill).
 * @returns Count for every level, zero included.
 */
function countLevels(roadmap: readonly RoadmapItem[]): Record<EvidenceLevel, number> {
  const counts: Record<EvidenceLevel, number> = {
    "not-observed": 0,
    claimed: 0,
    dependency: 0,
    implementation: 0,
    tested: 0,
    "proof-checked": 0,
  };
  for (const item of roadmap) counts[item.level] += 1;
  return counts;
}

/**
 * The skill to suggest next: in progress first, then the first "next" skill that code can show, then any "next".
 * Why: undetectable fundamentals (e.g. DSA) sit first in prerequisite order and would otherwise be "next" for every
 * student, even ones whose repos clearly go beyond them; they stay on the roadmap as self-check items.
 * @param roadmap - Roadmap items in order.
 * @param skills - Knowledge skills (for `detectable`).
 * @returns The suggested item, if any.
 * @example nextSkill(view.roadmap, knowledge.skills)?.name // "PostgreSQL"
 */
export function nextSkill(
  roadmap: readonly RoadmapItem[],
  skills: Knowledge["skills"],
): RoadmapItem | undefined {
  const ordered = [...roadmap].sort((a, b) => a.order - b.order);
  // A foundation under a skill the code already proves is implied, so suggesting it first reads as an insult.
  const implied = new Set(
    ordered
      .filter((i) => i.status === "done")
      .flatMap((i) => skills.get(i.skillId)?.prerequisites.map((p) => p.slug) ?? []),
  );
  const showable = (i: RoadmapItem) =>
    i.status === "next" && skills.get(i.skillId)?.detectable !== false;
  return (
    ordered.find((i) => i.status === "in-progress") ??
    ordered.find((i) => showable(i) && !implied.has(i.skillId)) ??
    ordered.find(showable) ??
    ordered.find((i) => i.status === "next")
  );
}

/**
 * Computes the derived view of a profile.
 * @param profile - Stored profile.
 * @param knowledge - Loaded knowledge base.
 * @returns Derived data, or null when the profile's role is unknown.
 * @example const view = deriveProfile(profile, await loadKnowledge());
 */
export function deriveProfile(profile: Profile, knowledge: Knowledge): DerivedProfile | null {
  const role = knowledge.roles.get(profile.roleId);
  if (!role) return null;
  const evidence = mergeEvidence(
    [...(profile.analysis?.evidence ?? []), ...proofEvidence(profile)],
    {
      resumeSkillIds: profile.resumeSkillIds,
      selfSkillIds: profile.selfSkillIds,
      knownSkillIds: overridden(profile, "known"),
    },
  );
  const roadmap = buildRoadmap({
    role,
    skills: knowledge.skills,
    evidence,
    ...(profile.jd ? { jd: profile.jd.requirements } : {}),
    inProgressSkillIds: overridden(profile, "in-progress"),
  });
  const completed = Object.entries(profile.projects).flatMap(([id, p]) =>
    p.status === "proof-checked" ? [id] : [],
  );
  const counts = countLevels(roadmap);
  return {
    role,
    evidence,
    roadmap,
    phases: groupByPhase(roadmap, role),
    schedule: scheduleRoadmap(roadmap, knowledge.skills, profile.weeklyHours),
    projects: rankProjects([...knowledge.projects.values()], role.slug, roadmap, completed),
    counts,
  };
}
