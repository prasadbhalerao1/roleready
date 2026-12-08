/**
 * @file Tests for resume structuring: section detection and per-line skill quotes.
 * Owns: the contract that every resume claim shows the line it came from.
 * Does not: test PDF or image reading (features.test.tsx covers file failures).
 * Why: a student must be able to see, and correct, why a skill was recorded as claimed.
 */
import { describe, expect, it } from "vitest";
import { loadKnowledge } from "@roleready/shared/knowledge";
import { structureResume } from "./structure-resume.ts";

const skills = [...(await loadKnowledge()).skills.values()];

describe("structureResume", () => {
  it("detects sections and quotes the line behind each skill", () => {
    const text =
      "Asha Rao\nSkills:\nNode.js, Redis and PostgreSQL\nProjects\nBuilt a REST API with Express\n\nEducation\nB.Tech CSE";
    const result = structureResume(text, skills);
    expect(result.sections.map((s) => s.title)).toEqual(["skills", "projects", "education"]);
    expect(result.sections[0]?.lineCount).toBe(1);
    const redis = result.skills.find((s) => s.skillId === "redis");
    expect(redis).toMatchObject({ quote: "Node.js, Redis and PostgreSQL", section: "skills" });
    expect(result.skills.find((s) => s.skillId === "express")?.section).toBe("projects");
    expect(result.lines).toHaveLength(8 - 1);
  });

  it("keeps the first mention, ignores long heading-like sentences and handles text without sections", () => {
    const result = structureResume(
      "Skills in many areas including Redis caching for a large-scale application\nRedis again",
      skills,
    );
    expect(result.sections).toEqual([]);
    expect(result.skills.filter((s) => s.skillId === "redis")).toHaveLength(1);
    expect(result.skills[0]?.section).toBeNull();
  });
});
