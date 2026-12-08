/**
 * @file Reads a resume (PDF, or a PNG/JPEG/WebP image) in the browser and returns its text; nothing is uploaded.
 * Owns: size and type checks (magic bytes for PDF), lazy loading of pdf.js or the OCR engine, and text extraction
 * that keeps line breaks so sections can be detected.
 * Does not: interpret the text (structure-resume.ts and the shared alias matcher do) or keep the file.
 * Why: resumes hold personal data; reading them on the device means the server never sees one (SECURITY.md).
 * The OCR engine and its English model are self-hosted under /ocr (scripts/copy-ocr-assets.mjs), loaded on demand.
 */
import { RESUME_MAX_BYTES } from "@roleready/shared/constants/limits";

/** Pages read at most; resumes are 1-3 pages, the cap bounds work on hostile files. */
const MAX_PAGES = 6;
/** Below this many characters the file has no usable text (a scanned PDF, or an unreadable image). */
const MIN_TEXT_CHARS = 80;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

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
 * Normalises extracted text: collapses spaces within lines, keeps line breaks, drops empty lines.
 * @param text - Raw text.
 * @returns Clean text.
 */
function tidy(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/**
 * Extracts text from a PDF with pdf.js, ending a line wherever pdf.js marks one.
 * @param bytes - PDF bytes.
 * @returns Extracted text.
 */
async function pdfText(bytes: Uint8Array): Promise<string> {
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
    pages.push(
      content.items
        .map((item) => ("str" in item ? `${item.str}${item.hasEOL ? "\n" : " "}` : ""))
        .join(""),
    );
  }
  await task.destroy();
  return pages.join("\n");
}

/**
 * Extracts text from an image with the self-hosted OCR engine (English).
 * @param file - Image file.
 * @returns Recognised text.
 */
async function imageText(file: File): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    workerBlobURL: false,
  });
  try {
    const result = await worker.recognize(file);
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}

/**
 * Extracts text from a resume file.
 * @param file - Picked file (PDF or image).
 * @returns Text, or a reason the student can act on.
 */
export async function readResume(file: File): Promise<ResumeRead> {
  if (file.size > RESUME_MAX_BYTES)
    return {
      ok: false,
      reason: "That file is larger than 5 MB. Export a smaller file or paste the text instead.",
    };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isImage = IMAGE_TYPES.has(file.type);
  if (!isImage && !isPdf(bytes))
    return {
      ok: false,
      reason:
        "That is not a PDF or an image. Upload a PDF, PNG or JPG, or paste your resume text below.",
    };
  try {
    const text = tidy(isImage ? await imageText(file) : await pdfText(bytes));
    if (text.length >= MIN_TEXT_CHARS) return { ok: true, text };
    return {
      ok: false,
      reason: isImage
        ? "We could not read enough text from that image. Try a sharper photo or paste the text."
        : "This PDF looks like a scanned image. Upload it as a PNG or JPG instead, or paste the text.",
    };
  } catch {
    return { ok: false, reason: "We could not read that file. Paste your resume text instead." };
  }
}
