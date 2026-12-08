/**
 * @file Tests for the weekly plan grouping.
 * Owns: week order, roadmap order inside a week, exclusion of unscheduled items and the plan length.
 * Does not: test scheduling itself (shared roadmap/schedule tests do).
 * Why: the weekly view must list every open skill exactly once, in the week its study starts.
 */
import { describe, expect, it } from "vitest";
import type { RoadmapItem } from "@roleready/shared/domain/roadmap/build-roadmap";
import { planWeeks } from "./weekly-plan.ts";

const item = (skillId: string, order: number): RoadmapItem => ({
  skillId,
  name: skillId,
  level: "not-observed",
  status: "next",
  priority: 1,
  band: "high",
  order,
  reasons: [],
  blockedBy: [],
  phaseId: "p1",
});

describe("planWeeks", () => {
  it("groups by start week in prerequisite order and skips unscheduled items", () => {
    const roadmap = [item("sql", 2), item("git", 0), item("done", 1), item("api", 3)];
    const schedule = [
      { skillId: "git", hours: 4, startWeek: 1, endWeek: 1 },
      { skillId: "sql", hours: 10, startWeek: 1, endWeek: 2 },
      { skillId: "api", hours: 12, startWeek: 2, endWeek: 4 },
    ];
    const plan = planWeeks(roadmap, schedule);
    expect(plan.weeks.map(([week, items]) => [week, items.map((i) => i.skillId)])).toEqual([
      [1, ["git", "sql"]],
      [2, ["api"]],
    ]);
    expect(plan.totalWeeks).toBe(4);
  });

  it("returns an empty plan when nothing is scheduled", () => {
    expect(planWeeks([item("git", 0)], [])).toEqual({ weeks: [], totalWeeks: 0 });
  });
});
