/**
 * @file Tests for the derived profile view, profile transforms, map data/layout and briefing input.
 * Owns: checks that the UI's numbers come straight from the shared engine and that user actions change state
 * exactly as documented (claims stay claims, the latest Proof Check counts, selections respect the cap).
 * Does not: render components (page tests do).
 * Why: these functions decide what every screen shows; a regression here would mislead students silently.
 */
import { describe, expect, it } from "vitest";
import { loadKnowledge } from "@roleready/shared/knowledge";
import type { ProofResult } from "@roleready/shared/schemas/proof";
import { demoProfile } from "../demo/demo-profile.ts";
import {
  applyMilestone,
  applyOverride,
  applyProof,
  applySources,
} from "../../store/profile-transforms.ts";
import { emptyProfile } from "../../store/profile-store.ts";
import { buildMapData, describeActive } from "../evidence/map-data.ts";
import { columnOffset, strokeFor } from "../evidence/map-layout.ts";
import { briefingRequest, localBriefing } from "../briefing/briefing-input.ts";
import { toggleRepo } from "../analysis/use-analysis.ts";
import { deriveProfile, passedProofEvidence } from "./derive.ts";

const knowledge = await loadKnowledge();

/**
 * A passing or failing Proof Check for the first backend project skills.
 * @param upgrades - Whether the check met the threshold.
 * @returns Proof result.
 */
function proof(upgrades: boolean): ProofResult {
  return {
    projectId: "be-api-rate-limiter",
    repo: "rate-limiter",
    repoUrl: "https://github.com/prasadbhalerao1/rate-limiter",
    checkedAt: "2026-12-08T03:00:00.000Z",
    criteria: [
      {
        id: "c1",
        label: "Limiter",
        status: "found",
        detail: "found",
        skillIds: ["redis"],
        citations: [],
      },
    ],
    summary: { found: 1, partial: 0, missing: 0 },
    guardFailures: [],
    upgradesSkills: upgrades,
    upgradedSkillIds: upgrades ? ["redis"] : [],
  };
}

describe("deriveProfile", () => {
  it("counts every role skill exactly once and ranks projects for the role", () => {
    const view = deriveProfile(demoProfile(), knowledge);
    expect(view).not.toBeNull();
    if (!view) return;
    const total = Object.values(view.counts).reduce((a, b) => a + b, 0);
    expect(total).toBe(view.roadmap.length);
    expect(
      view.projects.every((p) =>
        knowledge.projects.get(p.projectId)?.roleSlugs.includes(view.role.slug),
      ),
    ).toBe(true);
    expect(view.phases.flatMap((p) => p.items)).toHaveLength(view.roadmap.length);
  });

  it("returns null for an unknown role", () => {
    expect(deriveProfile(emptyProfile("not-a-role"), knowledge)).toBeNull();
  });

  it("keeps resume skills and 'I know this' as claims, never code evidence", () => {
    const profile = applyOverride(
      { ...emptyProfile("backend-developer"), resumeSkillIds: ["redis"] },
      "docker",
      "known",
    );
    const view = deriveProfile(profile, knowledge);
    expect(view?.evidence.get("redis")?.level).toBe("claimed");
    expect(view?.evidence.get("docker")?.level).toBe("claimed");
  });

  it("turns only passing Proof Checks into proof-checked evidence", () => {
    const passed = applyProof(emptyProfile("backend-developer", "prasadbhalerao1"), proof(true), {
      repoUrl: "https://github.com/x/y",
    });
    expect(passedProofEvidence(passed).map((e) => e.level)).toEqual(["proof-checked"]);
    expect(deriveProfile(passed, knowledge)?.evidence.get("redis")?.level).toBe("proof-checked");
    const failed = applyProof(passed, proof(false), {
      repoUrl: "https://github.com/x/y",
      demoUrl: "https://demo.example",
    });
    expect(passedProofEvidence(failed)).toEqual([]);
    expect(failed.projects["be-api-rate-limiter"]).toMatchObject({
      status: "in-progress",
      demoUrl: "https://demo.example",
    });
  });
});

describe("profile transforms", () => {
  it("toggles milestones in order and keeps status in step", () => {
    let p = applyMilestone(emptyProfile("backend-developer"), "be-api-rate-limiter", 2);
    p = applyMilestone(p, "be-api-rate-limiter", 1);
    expect(p.projects["be-api-rate-limiter"]).toMatchObject({
      milestonesDone: [1, 2],
      status: "in-progress",
    });
    p = applyMilestone(applyMilestone(p, "be-api-rate-limiter", 1), "be-api-rate-limiter", 2);
    expect(p.projects["be-api-rate-limiter"]?.status).toBe("not-started");
  });

  it("sets, replaces and clears a JD and overrides", () => {
    const jd = { requirements: [], unmapped: ["kubernetes"], mode: "keyword" as const };
    const withJd = applySources(emptyProfile("backend-developer"), { resumeSkillIds: ["sql"], jd });
    expect(withJd.jd?.unmapped).toEqual(["kubernetes"]);
    expect(applySources(withJd, { selfSkillIds: ["git"] }).jd).toBeDefined();
    expect(applySources(withJd, { jd: undefined }).jd).toBeUndefined();
    const overridden = applyOverride(withJd, "sql", "in-progress");
    expect(applyOverride(overridden, "sql", null).skillOverrides).toEqual({});
  });

  it("never selects more than the per-analysis cap", () => {
    const ten = Array.from({ length: 10 }, (_, i) => `r${String(i)}`);
    expect(toggleRepo(ten, "extra")).toEqual(ten);
    expect(toggleRepo(ten, "r0")).toHaveLength(9);
    expect(toggleRepo([], "a")).toEqual(["a"]);
  });
});

describe("evidence map data", () => {
  it("links repos to skills at the strongest level and lists the rest as gaps", () => {
    const view = deriveProfile(demoProfile(), knowledge);
    if (!view) throw new Error("demo view missing");
    const data = buildMapData(view.roadmap, view.evidence, [
      "missing-repo",
      ...(demoProfile().analysis?.repos.map((r) => r.name) ?? []),
    ]);
    expect(data.repos).not.toContain("missing-repo");
    expect(data.skills.length + data.gaps.length).toBe(view.roadmap.length);
    const first = data.links[0];
    if (!first) throw new Error("no links");
    expect(describeActive(data, { kind: "repo", id: first.repo })).toContain(first.repo);
    expect(describeActive(data, { kind: "skill", id: first.skillId })).toMatch(
      /supported by \d+ repo/,
    );
  });

  it("styles links by depth and centres short columns", () => {
    expect(strokeFor("dependency").dash).toBe("4 4");
    expect(strokeFor("implementation").width).toBeLessThan(strokeFor("tested").width);
    expect(columnOffset(1, 200)).toBeGreaterThan(0);
    expect(columnOffset(10, 100)).toBe(0);
  });
});

describe("briefing input", () => {
  it("sends computed facts only and renders the same facts as a template", () => {
    const view = deriveProfile(demoProfile(), knowledge);
    if (!view) throw new Error("demo view missing");
    const request = briefingRequest(view, 8);
    expect(request.strengths.length).toBeLessThanOrEqual(8);
    expect(
      request.topGaps.every((g) =>
        view.roadmap.some((i) => i.skillId === g.skillId && i.status !== "done"),
      ),
    ).toBe(true);
    const briefing = localBriefing(request, view, knowledge);
    expect(briefing.paragraphs.length).toBeGreaterThanOrEqual(2);
    expect(
      briefing.citations.every((id) => request.strengths.some((s) => s.evidenceId === id)),
    ).toBe(true);
  });
});

describe("edge branches", () => {
  it("uses singular wording for one link", () => {
    const data = {
      repos: ["api"],
      skills: [{ id: "sql", name: "SQL", level: "implementation" as const }],
      gaps: [],
      links: [{ repo: "api", skillId: "sql", level: "implementation" as const }],
    };
    expect(describeActive(data, { kind: "repo", id: "api" })).toBe(
      "api provides evidence for 1 skill: SQL.",
    );
    expect(describeActive(data, { kind: "skill", id: "sql" })).toBe(
      "SQL is supported by 1 repo: api.",
    );
    expect(describeActive({ ...data, skills: [] }, { kind: "repo", id: "api" })).toContain("sql");
    expect(describeActive(data, { kind: "skill", id: "unknown" })).toContain(
      "unknown is supported by 0 repos",
    );
  });

  it("builds a briefing without a next skill or project and with unknown names", () => {
    const view = deriveProfile(emptyProfile("backend-developer"), knowledge);
    if (!view) throw new Error("view");
    const done = {
      ...view,
      roadmap: view.roadmap.map((i) => ({ ...i, status: "done" as const })),
      projects: [],
    };
    const request = briefingRequest(done, 5);
    expect(request.nextSkillId).toBeUndefined();
    expect(request.recommendedProjectId).toBeUndefined();
    expect(request.strengths).toEqual([]);
    const briefing = localBriefing(
      {
        ...request,
        topGaps: [{ skillId: "made-up", band: "high", reasons: [] }],
        nextSkillId: "made-up",
        recommendedProjectId: "be-api-rate-limiter",
      },
      done,
      knowledge,
    );
    expect(briefing.paragraphs.join(" ")).toContain("made-up");
  });
});

describe("nextSkill", () => {
  it("returns the roadmap's single next skill, which never is a foundation proven work implies", async () => {
    const { nextSkill } = await import("./derive.ts");
    const view = deriveProfile(demoProfile(), knowledge);
    if (!view) throw new Error("view");
    const marked = view.roadmap.filter((i) => i.status === "next");
    expect(marked).toHaveLength(1);
    expect(nextSkill(view.roadmap)).toBe(marked[0]);
    expect(nextSkill([])).toBeUndefined();
  });

  it("prefers the earliest skill the student marked as in progress", async () => {
    const { nextSkill } = await import("./derive.ts");
    const view = deriveProfile(demoProfile(), knowledge);
    if (!view) throw new Error("view");
    const learning = view.roadmap.map((i, n) =>
      n === 3 || n === 5 ? { ...i, status: "in-progress" as const } : i,
    );
    expect(nextSkill(learning)?.skillId).toBe(
      [...learning].sort((a, b) => a.order - b.order).find((i) => i.status === "in-progress")
        ?.skillId,
    );
  });
});
