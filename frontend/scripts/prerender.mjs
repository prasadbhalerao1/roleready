#!/usr/bin/env node
/**
 * @file Injects the server-rendered landing page into dist/index.html after `vite build` and `vite build --ssr`.
 * Owns: replacing the #root placeholder and marking it for hydration.
 * Does not: prerender private routes (dashboard, roadmap...) - they depend on data in the student's browser.
 * Why: real HTML for "/" gives an immediate largest paint and crawlable content (see entry-server.tsx).
 */
import { readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);
const htmlPath = fileURLToPath(new URL("dist/index.html", root));
const ssrDir = new URL("dist-ssr/", root);
const { render } = await import(
  pathToFileURL(fileURLToPath(new URL("entry-server.js", ssrDir))).href
);
const html = await readFile(htmlPath, "utf8");
const marker = /<div id="root">[\s\S]*?<!--app-end-->\s*<\/div>/;
if (!marker.test(html)) throw new Error("index.html #root placeholder not found");
const out = html.replace(marker, () => `<div id="root" data-ssr>${render()}</div>`);
await writeFile(htmlPath, out);
await rm(ssrDir, { recursive: true, force: true });
process.stdout.write(`Prerendered / into dist/index.html (${String(out.length)} bytes)\n`);
