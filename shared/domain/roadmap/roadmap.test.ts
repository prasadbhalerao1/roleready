/**
 * @file Tests for ordering, roadmap statuses, phases, scheduling and project recommendation.
 * Owns: property-style checks over every curated role plus targeted status and tie-break cases.
 * Does not: test priority arithmetic (priority.test.ts does).
 * Why: "prerequisites always come first" and "exactly one next step" are promises the UI makes to students.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { loadKnowledge, type Knowledge } from "../../knowledge/index.ts";
import type { Evidence } from "../../schemas/evidence.ts";
import type { Role } from "../../schemas/knowledge.ts";
import { mergeEvidence } from "../evidence/merge.ts";
import { rankProjects } from "../recommend/recommend-project.ts";
import { buildRoadmap } from "./build-roadmap.ts";
import { groupByPhase } from "./group-phases.ts";
import { impliedFoundations } from "./implied.ts";
import { scheduleRoadmap } from "./schedule.ts";
import { CycleError, topoSort } from "./topo-sort.ts";

let k: Knowledge;
let backend: Role;
beforeAll(async () => {
  k = await loadKnowledge();
  const role = k.roles.get("backend-developer");
  if (!role) throw new Error("backend role missing");
  backend = role;
});

const ev = (skillId: string, level: Evidence["level"]): Evidence => ({
  id: `t:${skillId}`,
  skillId,
  level,
  source: "github",
  ruleId: "t",
  repo: "r",
  path: "p",
  detail: "d",
});
const none = { resumeSkillIds: [], selfSkillIds: [], knownSkillIds: [] };

describe("topoSort", () => {
  it("puts prerequisites first and breaks ties with the comparator", () => {
    expect(topoSort(["c", "b", "a"], [["a", "c"]], (x, y) => x.localeCompare(y))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("ignores edges to unknown nodes", () => {
    expect(
      topoSort(
        ["a"],
        [
          ["zzz", "a"],
          ["a", "yyy"],
        ],
        () => 0,
      ),
    ).toEqual(["a"]);
  });

  it("throws CycleError on a cycle", () => {
    expect(() =>
      topoSort(
        ["a", "b"],
        [
          ["a", "b"],
          ["b", "a"],
        ],
        () => 0,
      ),
    ).toThrow(CycleError);
    try {
      topoSort(
        ["a", "b", "c"],
        [
          ["a", "b"],
          ["b", "a"],
        ],
        () => 0,
      );
    } catch (error) {
      expect(error).toBeInstanceOf(CycleError);
      expect(error).toMatchObject({ remaining: ["a", "b"] });
    }
  });
});

describe("buildRoadmap over every curated role", () => {
  it("always orders required prerequisites before dependents and has exactly one next", () => {
    for (const role of k.roles.values()) {
      const items = buildRoadmap({ role, skills: k.skills, evidence: mergeEvidence([], none) });
      const position = new Map(items.map((item) => [item.skillId, item.order]));
      for (const item of items) {
        const required = (k.skills.get(item.skillId)?.prerequisites ?? []).filter(
          (pre) => pre.strength === "required" && position.has(pre.slug),
        );
        for (const pre of required) {
          expect(
            position.get(pre.slug),
            `${role.slug}: ${pre.slug} before ${item.skillId}`,
          ).toBeLessThan(item.order);
        }
      }
      expect(
        items.filter((item) => item.status === "next"),
        role.slug,
      ).toHaveLength(1);
      expect(items).toHaveLength(role.requirements.length);
    }
  });

  it("is deterministic", () => {
    const a = buildRoadmap({ role: backend, skills: k.skills, evidence: mergeEvidence([], none) });
    const b = buildRoadmap({ role: backend, skills: k.skills, evidence: mergeEvidence([], none) });
    expect(a).toEqual(b);
  });
});

describe("foundations implied by proven code (D-067)", () => {
  it("collects required prerequisites of finished skills transitively, never the finished skills", () => {
    const prereqs: Record<string, string[]> = { app: ["lang"], lang: ["basics"], basics: [] };
    const of = (id: string) => prereqs[id] ?? [];
    expect([...impliedFoundations(["app"], of)].sort()).toEqual(["basics", "lang"]);
    expect([...impliedFoundations(["app", "lang"], of)]).toEqual(["basics"]);
    expect(impliedFoundations([], of).size).toBe(0);
  });

  it("does not lock SQL behind programming fundamentals once JavaScript is built, nor suggest them next", () => {
    const evidence = mergeEvidence(
      [ev("javascript-typescript", "implementation"), ev("testing", "implementation")],
      none,
    );
    const items = buildRoadmap({ role: backend, skills: k.skills, evidence });
    const sql = items.find((i) => i.skillId === "sql");
    expect(sql?.blockedBy).not.toContain("programming-fundamentals");
    expect(items.find((i) => i.status === "next")?.skillId).not.toBe("programming-fundamentals");
    // The implied skill keeps its own level: nothing is invented.
    expect(items.find((i) => i.skillId === "programming-fundamentals")?.level).toBe("not-observed");
  });
});

describe("buildRoadmap statuses", () => {
  it("marks done, locked, in-progress and a single next", () => {
    const evidence = mergeEvidence(
      [ev("git", "implementation"), ev("programming-fundamentals", "tested")],
      none,
    );
    const items = buildRoadmap({
      role: backend,
      skills: k.skills,
      evidence,
      inProgressSkillIds: ["cli-linux"],
    });
    const status = Object.fromEntries(items.map((i) => [i.skillId, i.status]));
    expect(status.git).toBe("done");
    expect(status["programming-fundamentals"]).toBe("done");
    expect(status.express).toBe("locked");
    expect(items.find((i) => i.skillId === "express")?.blockedBy).toEqual(
      expect.arrayContaining(["nodejs", "rest-api-design"]),
    );
    expect(items.filter((i) => i.status === "next")).toHaveLength(1);
    expect(["in-progress", "next"]).toContain(status["cli-linux"]);
  });

  it("unlocks a skill once prerequisites reach dependency level", () => {
    const evidence = mergeEvidence(
      [ev("nodejs", "dependency"), ev("rest-api-design", "claimed")],
      none,
    );
    const express = buildRoadmap({ role: backend, skills: k.skills, evidence }).find(
      (i) => i.skillId === "express",
    );
    expect(express?.blockedBy).toEqual(["rest-api-design"]);
  });

  it("raises JD must-haves to Critical and their prerequisites to High", () => {
    const items = buildRoadmap({
      role: backend,
      skills: k.skills,
      evidence: mergeEvidence([], none),
      jd: [
        { skillId: "express", emphasis: "must", quote: "express is required", origin: "keyword" },
      ],
    });
    const byId = new Map(items.map((i) => [i.skillId, i]));
    expect(byId.get("express")?.band).toBe("critical");
    expect(byId.get("express")?.reasons[1]).toContain("requires it");
    expect(byId.get("nodejs")?.band).toBe("high");
    expect(byId.get("websockets")?.band).toBe("later");
  });

  it("has no next when everything is done", () => {
    const evidence = mergeEvidence(
      backend.requirements.map((r) => ev(r.skillSlug, "tested")),
      none,
    );
    const items = buildRoadmap({ role: backend, skills: k.skills, evidence });
    expect(items.every((i) => i.status === "done")).toBe(true);
  });

  it("tolerates skills missing from the catalogue", () => {
    const role: Role = {
      ...backend,
      requirements: [
        {
          skillSlug: "ghost",
          tier: "core",
          importance: 5,
          targetLevel: "working",
          why: "Not in the catalogue but still listed.",
        },
      ],
      phases: [],
    };
    const [item] = buildRoadmap({ role, skills: k.skills, evidence: mergeEvidence([], none) });
    expect(item).toMatchObject({ skillId: "ghost", name: "ghost", phaseId: "", status: "next" });
  });
});

describe("groupByPhase and scheduleRoadmap", () => {
  it("groups every item into its phase in phase order", () => {
    const items = buildRoadmap({
      role: backend,
      skills: k.skills,
      evidence: mergeEvidence([ev("git", "tested")], none),
    });
    const phases = groupByPhase(items, backend);
    expect(phases.map((p) => p.id)).toEqual(backend.phases.map((p) => p.id));
    expect(phases.flatMap((p) => p.items)).toHaveLength(items.length);
    expect(phases[0]?.done).toBe(1);
  });

  it("never exceeds weekly hours and skips done skills", () => {
    const items = buildRoadmap({
      role: backend,
      skills: k.skills,
      evidence: mergeEvidence([ev("git", "tested")], none),
    });
    const plan = scheduleRoadmap(items, k.skills, 6);
    expect(plan.find((p) => p.skillId === "git")).toBeUndefined();
    const total = plan.reduce((sum, p) => sum + p.hours, 0);
    expect(plan.at(-1)?.endWeek).toBe(Math.ceil(total / 6));
    for (const p of plan) expect(p.endWeek).toBeGreaterThanOrEqual(p.startWeek);
    expect(plan[0]?.startWeek).toBe(1);
  });

  it("clamps weekly hours to at least one and estimates unknown skills", () => {
    const plan = scheduleRoadmap(
      [
        {
          skillId: "ghost",
          name: "g",
          level: "not-observed",
          status: "gap",
          priority: 1,
          band: "high",
          order: 0,
          reasons: [],
          blockedBy: [],
          phaseId: "",
        },
      ],
      k.skills,
      0,
    );
    expect(plan).toEqual([{ skillId: "ghost", hours: 6, startWeek: 1, endWeek: 6 }]);
  });
});

describe("rankProjects", () => {
  it("recommends a project for the role that covers open high-priority skills", () => {
    const items = buildRoadmap({
      role: backend,
      skills: k.skills,
      evidence: mergeEvidence([], none),
    });
    const ranked = rankProjects([...k.projects.values()], "backend-developer", items);
    expect(ranked.length).toBe(6);
    expect(ranked[0]?.score).toBeGreaterThanOrEqual(ranked[1]?.score ?? 0);
    expect(ranked[0]?.because).toMatch(/highest-priority open skills/);
    expect(ranked.every((r) => r.projectId.startsWith("be-"))).toBe(true);
  });

  it("excludes completed projects and explains when nothing is open", () => {
    const evidence = mergeEvidence(
      backend.requirements.map((r) => ev(r.skillSlug, "tested")),
      none,
    );
    const items = buildRoadmap({ role: backend, skills: k.skills, evidence });
    const ranked = rankProjects([...k.projects.values()], "backend-developer", items, [
      "be-url-shortener",
    ]);
    expect(ranked.map((r) => r.projectId)).not.toContain("be-url-shortener");
    expect(ranked[0]?.score).toBe(0);
    expect(ranked[0]?.because).toMatch(/portfolio/);
  });

  it("breaks score ties by fewer hours, then slug", () => {
    const base = [...k.projects.values()].filter((p) => p.slug === "be-notes-api");
    const twin = base.map((p) => ({ ...p, slug: "aaa-twin", hours: p.hours }));
    const shorter = base.map((p) => ({ ...p, slug: "zzz-short", hours: 1 }));
    const ranked = rankProjects([...base, ...twin, ...shorter], "backend-developer", []);
    expect(ranked.map((r) => r.projectId)).toEqual(["zzz-short", "aaa-twin", "be-notes-api"]);
  });
});
