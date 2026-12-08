/**
 * @file Tests for useLatestResumeRead: out-of-order completions and cancellation.
 * Owns: the rule that only the newest read is applied.
 * Does not: test file parsing (read-resume tests do).
 * Why: a slow OCR read finishing after a quick PDF read must not replace the resume the student chose last.
 */
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ResumeRead } from "../analysis/read-resume.ts";

const pending = new Map<string, (result: ResumeRead) => void>();
vi.mock("../analysis/read-resume.ts", () => ({
  readResume: (file: File) =>
    new Promise<ResumeRead>((resolve) => {
      pending.set(file.name, resolve);
    }),
}));
const { useLatestResumeRead } = await import("./use-latest-resume-read.ts");

const file = (name: string) => new File(["x"], name);
const finish = (name: string) => {
  pending.get(name)?.({ ok: true, text: name });
};

describe("useLatestResumeRead", () => {
  it("drops an earlier read that finishes after a newer one", async () => {
    const { result } = renderHook(() => useLatestResumeRead());
    const slow = result.current.read(file("scan.png"));
    const fast = result.current.read(file("cv.pdf"));
    finish("cv.pdf");
    finish("scan.png");
    await expect(fast).resolves.toEqual({ ok: true, text: "cv.pdf" });
    await expect(slow).resolves.toBeUndefined();
  });

  it("drops a read in flight after cancel (paste or remove)", async () => {
    const { result } = renderHook(() => useLatestResumeRead());
    const read = result.current.read(file("cv.pdf"));
    result.current.cancel();
    finish("cv.pdf");
    await expect(read).resolves.toBeUndefined();
  });
});
