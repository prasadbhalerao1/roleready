#!/usr/bin/env node
/**
 * @file Injects the server-rendered landing page into dist/index.html after `vite build` and `vite build --ssr`,
 * then writes crawlable HTML for every other public route (static-pages.mjs) and the sitemap.
 * Owns: replacing the #root placeholder, marking "/" for hydration, and per-route head tags.
 * Does not: render any student's data - dashboard and roadmap pages describe what appears there.
 * Why: real HTML gives an immediate largest paint on "/" and readable content on every route for crawlers
 * and AI evaluators that do not run JavaScript.
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildStaticPages, esc, SITE } from "./static-pages.mjs";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const htmlPath = fileURLToPath(new URL("index.html", dist));
const ssrDir = new URL("dist-ssr/", root);
const { render } = await import(
  pathToFileURL(fileURLToPath(new URL("entry-server.js", ssrDir))).href
);
const html = await readFile(htmlPath, "utf8");
const marker = /<div id="root">[\s\S]*?<!--app-end-->\s*<\/div>/;
if (!marker.test(html)) throw new Error("index.html #root placeholder not found");

/**
 * Replaces one head tag's value, failing the build if the tag is missing (keeps pages from shipping stale tags).
 * @param {string} doc - HTML.
 * @param {RegExp} pattern - Pattern matching the whole tag or attribute.
 * @param {string} replacement - Replacement text.
 * @returns {string} Updated HTML.
 */
function swap(doc, pattern, replacement) {
  if (!pattern.test(doc)) throw new Error(`head tag not found: ${String(pattern)}`);
  return doc.replace(pattern, () => replacement);
}

/**
 * Wraps a static page in the built shell with its own title, description and canonical URL.
 * @param {{ path: string; title: string; description: string; body: string }} page - Page.
 * @returns {string} Full HTML document.
 */
function toHtml(page) {
  const title = esc(`${page.title} · RoleReady`);
  const description = esc(page.description);
  const url = `${SITE}${page.path}`;
  let doc = swap(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
  doc = swap(
    doc,
    /name="description"\s+content="[^"]*"/,
    `name="description" content="${description}"`,
  );
  doc = swap(
    doc,
    /property="og:description"\s+content="[^"]*"/,
    `property="og:description" content="${description}"`,
  );
  doc = swap(
    doc,
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${title}" />`,
  );
  doc = swap(
    doc,
    /<meta property="og:url" content="[^"]*" \/>/,
    `<meta property="og:url" content="${url}" />`,
  );
  doc = swap(
    doc,
    /<link rel="canonical" href="[^"]*" \/>/,
    `<link rel="canonical" href="${url}" />`,
  );
  // No data-ssr: main.tsx renders these routes fresh with createRoot, replacing this text.
  return doc.replace(
    marker,
    () => `<div id="root"><div class="static-page">${page.body}</div></div>`,
  );
}

const out = html.replace(marker, () => `<div id="root" data-ssr>${render()}</div>`);
await writeFile(htmlPath, out);
const { files, sitemap, llmsSection } = await buildStaticPages(toHtml);
for (const file of files) {
  const target = fileURLToPath(new URL(file.path, dist));
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, file.html);
}
await writeFile(fileURLToPath(new URL("sitemap.xml", dist)), sitemap);
const llmsPath = fileURLToPath(new URL("llms.txt", dist));
await writeFile(llmsPath, `${await readFile(llmsPath, "utf8")}${llmsSection}`);
await rm(ssrDir, { recursive: true, force: true });
process.stdout.write(
  `Prerendered / (${String(out.length)} bytes) and ${String(files.length)} static routes, sitemap updated\n`,
);
