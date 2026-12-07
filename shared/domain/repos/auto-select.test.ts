/**
 * @file Tests for default repository selection.
 * Owns: recency decay, language bonus, archived penalty, empty exclusion and the 10-repo cap.
 * Does not: test the picker UI.
 * Why: the default selection decides what most students' first analysis is based on.
 */
import { describe, expect, it } from "vitest";
import { autoSelect, selectionScore, type SelectableRepo } from "./auto-select.ts";

const now = Date.parse("2026-12-08T00:00:00Z");
const repo = (name: string, extra: Partial<SelectableRepo> = {}): SelectableRepo => ({
  name,
  pushedAt: "2026-12-01T00:00:00Z",
  language: "TypeScript",
  archived: false,
  empty: false,
  ...extra,
});

describe("autoSelect", () => {
  it("prefers recent, role-language, active repositories and skips empty ones", () => {
    const picked = autoSelect(
      [
        repo("old", { pushedAt: "2024-01-01T00:00:00Z" }),
        repo("python", { language: "Python" }),
        repo("archived", { archived: true }),
        repo("empty", { empty: true }),
        repo("fresh"),
      ],
      ["typescript"],
      now,
    );
    expect(picked).toEqual(["fresh", "old", "python", "archived"]);
  });

  it("caps at 10 and breaks ties by name", () => {
    const many = Array.from({ length: 14 }, (_, i) => repo(`r${String(i).padStart(2, "0")}`));
    expect(autoSelect(many, [], now)).toEqual(many.slice(0, 10).map((r) => r.name));
  });

  it("scores recency between 0 and 2 and handles unknown languages", () => {
    expect(
      selectionScore(
        repo("x", { pushedAt: "2026-12-08T00:00:00Z", language: undefined }),
        ["Go"],
        now,
      ),
    ).toBe(2);
    expect(
      selectionScore(repo("x", { pushedAt: "2020-01-01T00:00:00Z", language: undefined }), [], now),
    ).toBe(0);
    expect(
      selectionScore(repo("x", { pushedAt: "2027-01-01T00:00:00Z" }), ["typescript"], now),
    ).toBe(4);
  });
});
