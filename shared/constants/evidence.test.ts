/**
 * @file Tests for the evidence ladder ordering helpers.
 * Owns: rank order and the stronger-of comparison.
 * Does not: test detectors.
 * Why: every merge and status decision depends on this ordering being exactly D-037.
 */
import { describe, expect, it } from "vitest";
import { EVIDENCE_LEVELS, levelRank, strongerLevel } from "./evidence.ts";

describe("evidence ladder", () => {
  it("orders levels weakest to strongest", () => {
    const ranks = EVIDENCE_LEVELS.map(levelRank);
    expect(ranks).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it.each([
    ["dependency", "claimed", "dependency"],
    ["claimed", "tested", "tested"],
    ["implementation", "implementation", "implementation"],
    ["proof-checked", "not-observed", "proof-checked"],
  ] as const)("strongerLevel(%s, %s) = %s", (a, b, expected) => {
    expect(strongerLevel(a, b)).toBe(expected);
  });
});
