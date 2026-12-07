/**
 * @file Reads a resume PDF in the browser and returns its text; nothing is uploaded.
 * Owns: size and magic-byte checks, lazy loading of pdf.js and its worker, text extraction with a page cap.
 * Does not: interpret the text (matchSkillSlugs in shared/domain does) or keep the file.
 * Why: resumes hold personal data; reading them on the device means the server never sees one (SECURITY.md).
 */
import { RESUME_MAX_BYTES } from "@roleready/shared/constants/limits";

/** Pages read at most; resumes are 1-3 pages, the cap bounds work on hostile files. */
const MAX_PAGES = 6;
/** Below this many characters the PDF is probably a scan (image only). */
const MIN_TEXT_CHARS = 80;

/** Outcome of reading a file. */
export type ResumeRead = { ok: true; text: string } | { ok: false; reason: string };

/**
 * True when the bytes start with the PDF signature "%PDF-".
 * @param bytes - File start.
 * @returns Whether the file is a PDF.
 */
function isPdf(bytes: Uint8Array): boolean {
  return [0x25, 0x50, 0x44, 0x46, 0x2d].every((byte, i) => bytes[i] === byte);
}

/**
 * Extracts text from a resume PDF.
 * @param file - Picked file.
 * @returns Text, or a reason the student can act on.
 */
export async function readResume(file: File): Promise<ResumeRead> {
  if (file.size > RESUME_MAX_BYTES)
    return {
      ok: false,
      reason: "That file is larger than 5 MB. Export a smaller PDF or paste the text instead.",
    };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPdf(bytes))
    return {
      ok: false,
      reason: "That is not a PDF. Upload a PDF or paste your resume text below.",
    };
  try {
    const [pdfjs, worker] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    ]);
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    // Fonts are not needed for text extraction; skipping them avoids loading font data from hostile files.
    const task = pdfjs.getDocument({ data: bytes, disableFontFace: true, enableXfa: false });
    const doc = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n += 1) {
      const content = await (await doc.getPage(n)).getTextContent();
      pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
    }
    await task.destroy();
    const text = pages.join("\n").replace(/\s+/g, " ").trim();
    if (text.length < MIN_TEXT_CHARS)
      return {
        ok: false,
        reason:
          "This PDF looks like a scanned image, so there is no text to read. Paste your resume text instead.",
      };
    return { ok: true, text };
  } catch {
    return { ok: false, reason: "We could not read that PDF. Paste your resume text instead." };
  }
}
