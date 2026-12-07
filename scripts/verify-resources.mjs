/**
 * @file Checks every learning-resource link and records the date of the last successful check.
 * Owns: `lastVerifiedAt` in shared/knowledge/resources.json.
 * Does not: remove resources (a failing link is reported so a human can replace it).
 * Why: the UI shows "link checked on <date>" only when it was actually checked; dead links erode trust.
 *
 * Usage: node scripts/verify-resources.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "shared/knowledge/resources.json";
/** Per-request budget; slow hosts are reported, not retried forever. */
const TIMEOUT_MS = 10_000;

const resources = JSON.parse(readFileSync(FILE, "utf8"));
const today = new Date().toISOString().slice(0, 10);

/**
 * Requests a URL with HEAD, falling back to GET for hosts that reject HEAD.
 * @param {string} url - Resource URL.
 * @returns {Promise<number>} HTTP status, or 0 on network failure.
 */
async function status(url) {
  for (const method of ["HEAD", "GET"]) {
    try {
      const response = await fetch(url, {
        method,
        redirect: "follow",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok || method === "GET") return response.status;
    } catch {
      if (method === "GET") return 0;
    }
  }
  return 0;
}

const results = await Promise.all(resources.map(async (r) => ({ r, code: await status(r.url) })));
let failed = 0;
for (const { r, code } of results) {
  if (code >= 200 && code < 400) {
    r.lastVerifiedAt = today;
  } else {
    failed += 1;
    console.log(`FAILED ${code} ${r.slug} ${r.url}`);
  }
}
writeFileSync(FILE, `${JSON.stringify(resources, null, 2)}\n`);
console.log(`${resources.length - failed}/${resources.length} links verified on ${today}`);
process.exitCode = failed ? 1 : 0;
