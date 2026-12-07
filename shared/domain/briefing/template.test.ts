/**
 * @file Tests for the deterministic template briefing.
 * Owns: citations, empty inputs and list formatting.
 * Does not: test the AI path.
 * Why: this text is what every student sees when AI is unavailable.
 */
import { describe, expect, it } from "vitest";
import { templateBriefing, type BriefingFacts } from "./template.ts";

const facts: BriefingFacts = {
  roleName: "Backend Developer",
  weeklyHours: 6,
  strengths: [
    { evidenceId: "e1", skillName: "Express", level: "implementation" },
    { evidenceId: "e2", skillName: "PostgreSQL", level: "dependency" },
  ],
  topGaps: [
    {
      skillName: "Testing",
      band: "critical",
      reasons: ["Core for Backend Developer", "Not observed in your public repositories yet"],
    },
  ],
  nextSkill: "Testing",
  recommendedProject: { title: "URL Shortener", covers: ["Testing", "Redis", "Auth", "Docker"] },
};

describe("templateBriefing", () => {
  it("cites strengths and explains the first gap and next step", () => {
    const briefing = templateBriefing(facts);
    expect(briefing.citations).toEqual(["e1", "e2"]);
    expect(briefing.paragraphs[0]).toContain(
      "Express (implementation) [E:e1] and PostgreSQL (dependency) [E:e2]",
    );
    expect(briefing.paragraphs[1]).toContain("core for backend developer; not observed");
    expect(briefing.paragraphs[2]).toBe(
      "Start with Testing, then build URL Shortener at about 6 hours a week; it exercises Testing, Redis and Auth.",
    );
  });

  it("handles a student with no evidence, no gaps and no project", () => {
    const briefing = templateBriefing({
      ...facts,
      strengths: [],
      topGaps: [],
      nextSkill: null,
      recommendedProject: null,
    });
    expect(briefing.citations).toEqual([]);
    expect(briefing.paragraphs[0]).toMatch(/starting point, not a verdict/);
    expect(briefing.paragraphs[1]).toMatch(/No major gaps/);
    expect(briefing.paragraphs[2]).toBe(
      "Keep strengthening what you have at about 6 hours a week.",
    );
  });

  it("never mentions readiness percentages or guarantees", () => {
    expect(templateBriefing(facts).paragraphs.join(" ")).not.toMatch(
      /%|guarantee|job-ready|hired/i,
    );
  });
});
