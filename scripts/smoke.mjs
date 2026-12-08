#!/usr/bin/env node
/**
 * @file Live smoke test for a deployed Sarathi: pages, API health, security headers, validation and timings.
 * Owns: a short list of checks that prove the production deployment works end to end, with an exit code.
 * Does not: create data or call paid AI (the JD check uses the keyword-capable endpoint once).
 * Why: TESTING.md "deployed reliability" - unit tests cannot catch a broken rewrite, header or environment.
 *
 * Usage: node scripts/smoke.mjs [baseUrl]   (default https://midnight-ciphers.cv)
 */
const base = (process.argv[2] ?? "https://midnight-ciphers.cv").replace(/\/$/, "");
const origin = new URL(base).origin;
const results = [];

/**
 * Runs one check and records pass/fail with its duration.
 * @param {string} name - Check name.
 * @param {() => Promise<void>} fn - Throws on failure.
 */
async function check(name, fn) {
  const started = performance.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Math.round(performance.now() - started) });
  } catch (error) {
    results.push({
      name,
      ok: false,
      ms: Math.round(performance.now() - started),
      error: String(error),
    });
  }
}

/**
 * Throws when a condition is false.
 * @param {unknown} condition - Condition.
 * @param {string} message - Failure message.
 */
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const json = { "content-type": "application/json", origin };

await check("landing page 200 + HTML shell", async () => {
  const r = await fetch(`${base}/`);
  assert(r.status === 200, `status ${r.status}`);
  assert((await r.text()).includes("Sarathi"), "missing wordmark");
});
await check("SPA deep link serves the app (no 404)", async () => {
  const r = await fetch(`${base}/dashboard`);
  assert(r.status === 200, `status ${r.status}`);
});
await check("security headers on pages", async () => {
  const r = await fetch(`${base}/`);
  for (const h of [
    "content-security-policy",
    "strict-transport-security",
    "x-content-type-options",
    "referrer-policy",
    "x-frame-options",
  ])
    assert(r.headers.get(h), `missing ${h}`);
});
await check("robots.txt, sitemap.xml, llms.txt and ard.json", async () => {
  // The SPA fallback answers every path with 200, so check the content, not just the status.
  const expected = {
    "/robots.txt": "User-agent",
    "/sitemap.xml": "<urlset",
    "/llms.txt": "# Sarathi",
    "/.well-known/ard.json": '"entries"',
  };
  for (const [p, marker] of Object.entries(expected))
    assert((await (await fetch(`${base}${p}`)).text()).includes(marker), `${p} missing`);
});
await check("API health 200 with integrations", async () => {
  const r = await fetch(`${base}/api/health`);
  const body = await r.json();
  assert(r.status === 200 && body.status === "ok", "health not ok");
});
await check("API rejects invalid username (400)", async () => {
  const r = await fetch(`${base}/api/github/repos`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ username: "bad--name" }),
  });
  assert(r.status === 400, `status ${r.status}`);
});
await check("API rejects non-JSON bodies (415)", async () => {
  const r = await fetch(`${base}/api/github/repos`, {
    method: "POST",
    headers: { "content-type": "text/plain", origin },
    body: "x",
  });
  assert(r.status === 415, `status ${r.status}`);
});
await check("API rejects foreign origins (403)", async () => {
  const r = await fetch(`${base}/api/github/repos`, {
    method: "POST",
    headers: { ...json, origin: "https://evil.example" },
    body: JSON.stringify({ username: "octocat" }),
  });
  assert(r.status === 403, `status ${r.status}`);
});
await check("unknown API route returns structured 404", async () => {
  const r = await fetch(`${base}/api/nope`);
  const body = await r.json();
  assert(r.status === 404 && body.error?.code === "NOT_FOUND", "not structured");
});
await check("repo listing for a real account", async () => {
  const r = await fetch(`${base}/api/github/repos`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ username: "octocat", roleId: "backend-developer" }),
  });
  const body = await r.json();
  assert(
    r.status === 200 && Array.isArray(body.repos) && body.repos.length > 0,
    `status ${r.status}`,
  );
});

for (const r of results)
  process.stdout.write(
    `${r.ok ? "PASS" : "FAIL"}  ${String(r.ms).padStart(5)} ms  ${r.name}${r.error ? `  -> ${r.error}` : ""}\n`,
  );
const failed = results.filter((r) => !r.ok).length;
process.stdout.write(
  `\n${String(results.length - failed)}/${String(results.length)} checks passed against ${base}\n`,
);
process.exit(failed ? 1 : 0);
