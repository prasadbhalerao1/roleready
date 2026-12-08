/**
 * @file Tests for citation marker normalisation.
 * Owns: grouped markers, ids with spaces, the "E:" prefix inside groups and text without markers.
 * Does not: test grounding (backend orchestrator tests do) or rendering (briefing page tests do).
 * Why: server grounding and browser rendering both depend on reading markers identically.
 */
import { describe, expect, it } from "vitest";
import { CITATION_MARKER, normalizeCitations } from "./citations.ts";

describe("normalizeCitations", () => {
  it.each([
    ["SQL [E:a, E:b].", "SQL [E:a] [E:b]."],
    ["See [E:dep:api:src/my file.ts]", "See [E:dep:api:src/my file.ts]"],
    ["No markers here.", "No markers here."],
  ])("%j → %j", (input, expected) => {
    expect(normalizeCitations(input)).toBe(expected);
  });

  it("splits text into prose and ids for rendering", () => {
    expect(normalizeCitations("A [E:x, E:y] B").split(CITATION_MARKER)).toEqual([
      "A ",
      "x",
      " ",
      "y",
      " B",
    ]);
  });
});
