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

  it.each([
    ["a PNG-typed text file", ["not an image at all"], "image/png"],
    ["a JPEG-typed PNG", [new Uint8Array([137, 80, 78, 71])], "image/jpeg"],
    [
      "a WebP without its form type",
      [new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20])],
      "image/webp",
    ],
  ])("refuses %s before loading the OCR engine", async (_name, parts, type) => {
    recognize.mockClear();
    const result = await readResume(new File(parts, "cv", { type }));
    expect(result.ok ? "" : result.reason).toMatch(/not a PDF or an image/);
    expect(recognize).not.toHaveBeenCalled();
  });

  it("accepts JPEG and WebP signatures", async () => {
    const text =
      "Asha Rao, skills: Node.js, Redis and PostgreSQL for backend services, REST APIs and testing";
    recognize.mockResolvedValue({ data: { text } });
    const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "cv.jpg", {
      type: "image/jpeg",
    });
    const webp = new File(
      [new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])],
      "cv.webp",
      { type: "image/webp" },
    );
    await expect(readResume(jpeg)).resolves.toMatchObject({ ok: true });
    await expect(readResume(webp)).resolves.toMatchObject({ ok: true });
  });
});
