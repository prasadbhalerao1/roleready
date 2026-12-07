/**
 * @file Table-driven tests for evidence merging, the priority formula, bands and reasons.
 * Owns: every tier × emphasis × level combination (54 cases) and every band rule.
 * Does not: test roadmap ordering (roadmap tests do).
 * Why: the formula is shown to students; each number must be exactly reproducible.
 */
import { describe, expect, it } from "vitest";
import { EVIDENCE_LEVELS } from "../../constants/evidence.ts";
import { GAP_FACTOR, JD_BOOST, TIER_WEIGHT } from "../../constants/weights.ts";
import type { Evidence } from "../../schemas/evidence.ts";
import { levelOf, mergeEvidence } from "../evidence/merge.ts";
import { computePriority, isDone, priorityBand } from "./compute.ts";
import { buildReasons } from "./reasons.ts";

const tiers = ["core", "supporting", "advanced"] as const;
const emphases = ["must", "mentioned", "none"] as const;
const cases = tiers.flatMap((tier) =>
  emphases.flatMap((emphasis) => EVIDENCE_LEVELS.map((level) => ({ tier, emphasis, level }))),
);

describe("computePriority", () => {
  it("covers 54 combinations", () => {
    expect(cases).toHaveLength(54);
  });

  it.each(cases)("$tier × $emphasis × $level", ({ tier, emphasis, level }) => {
    const expected =
      Math.round(TIER_WEIGHT[tier] * 1 * (1 + JD_BOOST[emphasis]) * GAP_FACTOR[level] * 100) / 100;
    const result = computePriority({ requirement: { tier, importance: 5 }, emphasis, level });
    expect(result.priority).toBe(expected);
    expect(result.priority).toBeGreaterThanOrEqual(0);
  });

  it("scales by importance and exposes each factor", () => {
    expect(
      computePriority({
        requirement: { tier: "core", importance: 3 },
        emphasis: "mentioned",
        level: "dependency",
      }),
    ).toEqual({
      tierWeight: 3,
      importanceFactor: 0.6,
      jdFactor: 1.25,
      gapFactor: 0.65,
      priority: 1.46,
    });
  });

  it("orders must > mentioned > none and weaker evidence above stronger", () => {
    const p = (emphasis: (typeof emphases)[number], level: (typeof EVIDENCE_LEVELS)[number]) =>
      computePriority({ requirement: { tier: "core", importance: 5 }, emphasis, level }).priority;
    expect(p("must", "dependency")).toBeGreaterThan(p("mentioned", "dependency"));
    expect(p("mentioned", "dependency")).toBeGreaterThan(p("none", "dependency"));
    expect(p("none", "claimed")).toBeGreaterThan(p("none", "implementation"));
    expect(p("must", "proof-checked")).toBe(0);
  });
});

describe("priorityBand", () => {
  it.each([
    ["core", "must", "not-observed", false, "critical"],
    ["core", "must", "dependency", false, "critical"],
    ["core", "none", "claimed", false, "high"],
    ["advanced", "must", "not-observed", false, "high"],
    ["supporting", "none", "not-observed", true, "high"],
    ["supporting", "none", "not-observed", false, "medium"],
    ["advanced", "mentioned", "dependency", false, "medium"],
    ["advanced", "none", "not-observed", false, "later"],
    ["core", "must", "implementation", false, "later"],
    ["core", "must", "proof-checked", true, "later"],
  ] as const)("%s/%s/%s blocks=%s → %s", (tier, emphasis, level, blocks, band) => {
    expect(priorityBand({ requirement: { tier, importance: 5 }, emphasis, level }, blocks)).toBe(
      band,
    );
  });

  it("defaults blocksCritical to false", () => {
    expect(
      priorityBand({
        requirement: { tier: "supporting", importance: 4 },
        emphasis: "none",
        level: "claimed",
      }),
    ).toBe("medium");
  });

  it("treats implementation and above as done", () => {
    expect(EVIDENCE_LEVELS.filter(isDone)).toEqual(["implementation", "tested", "proof-checked"]);
  });
});

describe("mergeEvidence", () => {
  const gh = (skillId: string, level: Evidence["level"], path = "x"): Evidence => ({
    id: `r:${skillId}:${path}`,
    skillId,
    level,
    source: "github",
    ruleId: "r",
    repo: "api",
    path,
    detail: "d",
  });

  it("keeps the highest level and orders citations strongest first", () => {
    const merged = mergeEvidence(
      [gh("redis", "dependency", "a"), gh("redis", "implementation", "b")],
      {
        resumeSkillIds: ["redis"],
        selfSkillIds: [],
        knownSkillIds: [],
      },
    );
    expect(merged.get("redis")?.level).toBe("implementation");
    expect(merged.get("redis")?.items.map((i) => i.level)).toEqual([
      "implementation",
      "dependency",
      "claimed",
    ]);
  });

  it("caps resume and self-reported skills at claimed", () => {
    const forged: Evidence = { ...gh("sql", "proof-checked"), source: "resume" };
    const merged = mergeEvidence([forged], {
      resumeSkillIds: ["docker"],
      selfSkillIds: ["git"],
      knownSkillIds: ["git", "http"],
    });
    expect(levelOf(merged, "sql")).toBe("claimed");
    expect(levelOf(merged, "docker")).toBe("claimed");
    expect(levelOf(merged, "http")).toBe("claimed");
    expect(merged.get("git")?.items).toHaveLength(1);
    expect(merged.get("git")?.items[0]?.detail).toBe("You said you know this");
  });

  it("reports not-observed for unknown skills and handles empty input", () => {
    const merged = mergeEvidence([], { resumeSkillIds: [], selfSkillIds: [], knownSkillIds: [] });
    expect(merged.size).toBe(0);
    expect(levelOf(merged, "anything")).toBe("not-observed");
  });
});

describe("buildReasons", () => {
  it("explains tier, JD quote, evidence and unlocks", () => {
    expect(
      buildReasons({
        roleName: "Backend Developer",
        requirement: { tier: "core" },
        jd: { emphasis: "must", quote: "strong redis experience is required" },
        level: "dependency",
        unlocks: ["Job queues", "System design", "Caching"],
      }),
    ).toEqual([
      "Core for Backend Developer",
      'Your job description requires it: "strong redis experience is required"',
      "Listed as a dependency, but no implementation found",
      "Unlocks Job queues, System design and 1 more",
    ]);
  });

  it("truncates long quotes, says 'mentions' and skips empty parts", () => {
    const reasons = buildReasons({
      roleName: "AI Engineer",
      requirement: { tier: "advanced" },
      jd: { emphasis: "mentioned", quote: "x".repeat(80) },
      level: "not-observed",
      unlocks: ["Reranking"],
    });
    expect(reasons[1]).toBe(`Your job description mentions it: "${"x".repeat(60)}…"`);
    expect(reasons[3]).toBe("Unlocks Reranking");
    expect(
      buildReasons({
        roleName: "R",
        requirement: { tier: "supporting" },
        jd: { emphasis: "none", quote: "" },
        level: "tested",
        unlocks: [],
      }),
    ).toEqual(["Supporting for R", "Implemented and tested"]);
  });
});
