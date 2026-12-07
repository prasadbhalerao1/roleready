/**
 * @file Recommends the project that closes the most important gaps (IMPLEMENTATION §5).
 * Owns: project scoring, tie-breaks and the "because" sentence.
 * Does not: generate project content (curated data) or call an LLM.
 * Why: one well-chosen project beats a list of ten; the score is a sum the student can inspect.
 */
import type { Project } from "../../schemas/knowledge.ts";
import type { RoadmapItem } from "../roadmap/build-roadmap.ts";

/** A scored project. */
export interface ProjectRecommendation {
  projectId: string;
  score: number;
  /** Unfinished role skills this project exercises, highest priority first. */
  covers: string[];
  because: string;
}

/** Penalty per locked skill: a project built on missing foundations is frustrating, not useful. */
const LOCKED_PENALTY = 0.5;

/**
 * Scores one project against the roadmap.
 * @param project - Curated project.
 * @param byId - Roadmap items by skill id.
 * @returns The recommendation entry.
 */
function scoreProject(
  project: Project,
  byId: ReadonlyMap<string, RoadmapItem>,
): ProjectRecommendation {
  const items = project.skills.flatMap((s) => {
    const item = byId.get(s.slug);
    return item ? [item] : [];
  });
  const open = items.filter((i) => i.status !== "done").sort((a, b) => b.priority - a.priority);
  const locked = items.filter((i) => i.status === "locked").length;
  const score =
    Math.round((open.reduce((sum, i) => sum + i.priority, 0) - LOCKED_PENALTY * locked) * 100) /
    100;
  const names = open.slice(0, 3).map((i) => i.name);
  const because = names.length
    ? `Exercises your highest-priority open skills: ${names.join(", ")}.`
    : "Reinforces skills you already show; good for a polished portfolio piece.";
  return { projectId: project.slug, score, covers: open.map((i) => i.skillId), because };
}

/**
 * Ranks the role's projects; the first entry is the recommendation.
 * @param projects - All catalogue projects.
 * @param roleId - Selected role.
 * @param roadmap - Roadmap items for that role.
 * @param completedProjectIds - Projects already proof-checked (excluded).
 * @returns Projects best-first (ties: fewer hours, then slug).
 * @example rankProjects(projects, "backend-developer", roadmap)[0]?.projectId
 */
export function rankProjects(
  projects: readonly Project[],
  roleId: string,
  roadmap: readonly RoadmapItem[],
  completedProjectIds: readonly string[] = [],
): ProjectRecommendation[] {
  const byId = new Map(roadmap.map((item) => [item.skillId, item]));
  const done = new Set(completedProjectIds);
  const hours = new Map(projects.map((p) => [p.slug, p.hours]));
  return projects
    .filter((p) => p.roleSlugs.includes(roleId) && !done.has(p.slug))
    .map((p) => scoreProject(p, byId))
    .sort(
      (a, b) =>
        b.score - a.score ||
        (hours.get(a.projectId) ?? 0) - (hours.get(b.projectId) ?? 0) ||
        a.projectId.localeCompare(b.projectId),
    );
}
