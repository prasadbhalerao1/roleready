/**
 * @file Groups roadmap items into study weeks for the weekly plan view.
 * Owns: week grouping (by each skill's start week, in prerequisite order) and the total plan length.
 * Does not: schedule skills (shared roadmap/schedule does) or render anything.
 * Why: kept out of the component so the grouping rule is testable without rendering the page.
 */
import type { RoadmapItem } from "@roleready/shared/domain/roadmap/build-roadmap";
import type { ScheduledSkill } from "@roleready/shared/domain/roadmap/schedule";

/** Items grouped by the week they start in, plus how many weeks the whole plan spans. */
export interface WeeklyPlanData {
  /** `[week, items]` pairs in order of first appearance; items keep roadmap order. */
  weeks: [week: number, items: RoadmapItem[]][];
  totalWeeks: number;
}

/**
 * Groups roadmap items by the week their study starts; unscheduled items (already done) are left out.
 * @param roadmap - Roadmap items.
 * @param schedule - Scheduled skills with start and end weeks.
 * @returns Week groups and the plan length in weeks.
 * @example planWeeks(view.roadmap, view.schedule).weeks[0] // [1, [item, item]]
 */
export function planWeeks(
  roadmap: readonly RoadmapItem[],
  schedule: readonly ScheduledSkill[],
): WeeklyPlanData {
  const start = new Map(schedule.map((s) => [s.skillId, s.startWeek]));
  const byWeek = new Map<number, RoadmapItem[]>();
  for (const item of [...roadmap].sort((a, b) => a.order - b.order)) {
    const week = start.get(item.skillId);
    if (week !== undefined) byWeek.set(week, [...(byWeek.get(week) ?? []), item]);
  }
  return {
    weeks: [...byWeek.entries()],
    totalWeeks: Math.max(0, ...schedule.map((s) => s.endWeek)),
  };
}
