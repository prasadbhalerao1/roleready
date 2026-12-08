#!/usr/bin/env node
/**
 * @file Copies the OCR engine (tesseract.js worker, WASM core, English data) into public/ocr before a build.
 * Owns: the list of OCR files served from our own origin.
 * Does not: run OCR or touch application code.
 * Why: by default tesseract.js downloads these from a CDN; our CSP allows same-origin only, and resumes must be read
 * on the device without third-party requests. The files load only when a student picks an image resume.
 */
import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "ocr");
const tesseract = dirname(require.resolve("tesseract.js/package.json"));
const core = dirname(require.resolve("tesseract.js-core/package.json"));
const eng = dirname(require.resolve("@tesseract.js-data/eng/package.json"));

const files = [
  [join(tesseract, "dist", "worker.min.js"), "worker.min.js"],
  [join(core, "tesseract-core-simd-lstm.wasm.js"), "tesseract-core-simd-lstm.wasm.js"],
  [join(core, "tesseract-core-lstm.wasm.js"), "tesseract-core-lstm.wasm.js"],
  // best_int: integer-quantised LSTM model, a good accuracy/size trade-off for printed resumes.
  [join(eng, "4.0.0_best_int", "eng.traineddata.gz"), "eng.traineddata.gz"],
];

await mkdir(out, { recursive: true });
await Promise.all(files.map(([from, name]) => copyFile(from, join(out, name))));
process.stdout.write(`Copied ${String(files.length)} OCR files to public/ocr\n`);
