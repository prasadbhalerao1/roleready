/**
 * @file Turns roadmap items into a week-by-week plan that respects the student's weekly hours.
 * Owns: effort per skill (midpoint of the curated estimate, zero when done) and week assignment.
 * Does not: reorder skills (the roadmap order is kept) or promise outcomes.
 * Why: a plan that silently assumes 40 hours a week is useless to a student with 6; capacity is never exceeded.
 */
import type { Skill } from "../../schemas/knowledge.ts";
import type { RoadmapItem } from "./build-roadmap.ts";

/** Planned weeks for one skill (1-based, inclusive). */
export interface ScheduledSkill {
  skillId: string;
  hours: number;
  startWeek: number;
  endWeek: number;
}

/**
 * Midpoint of a skill's estimated hours.
 * @param skill - Catalogue skill, if known.
 * @returns Whole hours (at least 1).
 */
function effortHours(skill: Skill | undefined): number {
  const [min, max] = skill?.estimatedHours ?? [4, 8];
  return Math.max(1, Math.round((min + max) / 2));
}

/**
 * Schedules unfinished skills in roadmap order, filling each week up to `weeklyHours`.
 * @param items - Roadmap items (any order; `order` is respected).
 * @param skills - Catalogue skills for effort estimates.
 * @param weeklyHours - Hours the student can spend per week (≥ 1).
 * @returns One entry per unfinished skill; a long skill may span several weeks.
 * @example scheduleRoadmap(items, skills, 6)[0] // { skillId: "git", hours: 6, startWeek: 1, endWeek: 1 }
 */
export function scheduleRoadmap(
  items: readonly RoadmapItem[],
  skills: ReadonlyMap<string, Skill>,
  weeklyHours: number,
): ScheduledSkill[] {
  const capacity = Math.max(1, Math.floor(weeklyHours));
  let usedHours = 0;
  return [...items]
    .filter((item) => item.status !== "done")
    .sort((a, b) => a.order - b.order)
    .map((item) => {
      const hours = effortHours(skills.get(item.skillId));
      const startWeek = Math.floor(usedHours / capacity) + 1;
      usedHours += hours;
      const endWeek = Math.ceil(usedHours / capacity);
      return { skillId: item.skillId, hours, startWeek, endWeek };
    });
}
