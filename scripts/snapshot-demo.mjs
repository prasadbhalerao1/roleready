#!/usr/bin/env node
/**
 * @file Produces the dated demo snapshot used by "Explore a demo profile" by running the REAL pipeline against the API.
 * Owns: calling /api/github/repos, /api/github/analyze (NDJSON) and /api/ai/jd, then writing the JSON snapshot.
 * Does not: hand-edit or invent any evidence; the file is exactly what the analyser returned on the date it records.
 * Why: judges browsing without a GitHub account still see real output, and the snapshot is reproducible.
 *
 * Usage: node scripts/snapshot-demo.mjs [apiBase] [username] [roleId]
 *   apiBase defaults to https://roleready-web.vercel.app (the frontend proxies /api to the API project).
 */
import { readFile, writeFile } from "node:fs/promises";

const [
  apiBase = "https://roleready-web.vercel.app",
  username = "prasadbhalerao1",
  roleId = "backend-developer",
] = process.argv.slice(2);
const origin = new URL(apiBase).origin;
const headers = { "content-type": "application/json", origin };
const out = new URL("../frontend/src/features/demo/demo-snapshot.json", import.meta.url);

/**
 * POSTs JSON and returns the response.
 * @param {string} path - API path.
 * @param {unknown} body - Body.
 * @returns {Promise<Response>} Response (throws on HTTP errors).
 */
async function post(path, body) {
  const response = await fetch(`${apiBase}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path} failed: ${response.status} ${await response.text()}`);
  return response;
}

const repos = await (await post("/api/github/repos", { username, roleId })).json();
const repoNames = repos.suggested.slice(0, 8);
const text = await (await post("/api/github/analyze", { username, roleId, repoNames })).text();
const events = text
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const result = events.find((e) => e.type === "result");
if (!result) throw new Error(`No analysis result: ${JSON.stringify(events.at(-1))}`);
const jdText = await readFile(new URL("../samples/jd-backend-intern.txt", import.meta.url), "utf8");
const jd = await (await post("/api/ai/jd", { roleId, text: jdText })).json();

const snapshot = {
  generatedAt: new Date().toISOString(),
  source: `${apiBase} (live analyser)`,
  analysis: result.data,
  jd,
};
await writeFile(out, `${JSON.stringify(snapshot, null, 2)}\n`);
process.stdout.write(
  `Wrote ${out.pathname}: ${result.data.evidence.length} evidence items from ${result.data.repos.length} repos; JD mode ${jd.mode}\n`,
);
