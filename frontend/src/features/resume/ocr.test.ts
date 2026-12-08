/**
 * @file Tests for reading image resumes with the OCR engine (engine mocked; it is a lazy-loaded WASM worker).
 * Owns: the image branch of readResume: success with line breaks kept, too little text, engine failure.
 * Does not: run real OCR (covered manually in the browser).
 * Why: the image path is how students with scanned or photographed resumes get their claims recorded.
 */
import { describe, expect, it, vi } from "vitest";

const recognize = vi.fn();
vi.mock("tesseract.js", () => ({
  createWorker: vi.fn(() =>
    Promise.resolve({ recognize, terminate: vi.fn(() => Promise.resolve()) }),
  ),
}));

const { readResume } = await import("../analysis/read-resume.ts");
const image = () => new File([new Uint8Array([137, 80, 78, 71])], "cv.png", { type: "image/png" });

describe("readResume (images)", () => {
  it("returns OCR text with line breaks kept", async () => {
    recognize.mockResolvedValueOnce({
      data: {
        text: "Asha Rao\n\nSkills:   Node.js,  Redis and PostgreSQL for backend services\nProjects\nBuilt a REST API",
      },
    });
    const result = await readResume(image());
    expect(result).toEqual({
      ok: true,
      text: "Asha Rao\nSkills: Node.js, Redis and PostgreSQL for backend services\nProjects\nBuilt a REST API",
    });
  });

  it("explains when an image has too little text or cannot be read", async () => {
    recognize.mockResolvedValueOnce({ data: { text: "blurry" } });
    const short = await readResume(image());
    expect(short.ok ? "" : short.reason).toMatch(/sharper photo/);
    recognize.mockRejectedValueOnce(new Error("worker crashed"));
    const failed = await readResume(image());
    expect(failed.ok ? "" : failed.reason).toMatch(/could not read that file/);
  });
});
