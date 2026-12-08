#!/usr/bin/env node
/**
 * @file Runs Lighthouse (mobile and desktop) against a deployed URL and prints the four category scores plus core
 * web vitals, exiting non-zero when any category is below the target.
 * Owns: the audit command and its pass/fail threshold.
 * Does not: store reports (results are recorded by hand in docs/EVALUATION_EVIDENCE.md with the date).
 * Why: one reproducible command behind every Lighthouse number we publish.
 *
 * Usage: node scripts/lighthouse.mjs [url] [minScore]   (defaults: production URL, 95)
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = process.argv[2] ?? "https://midnight-ciphers.cv/";
const min = Number(process.argv[3] ?? 95);
const dir = mkdtempSync(join(tmpdir(), "rr-lh-"));
let failed = false;
for (const preset of ["mobile", "desktop"]) {
  const out = join(dir, `${preset}.json`);
  const args = [
    "-y",
    "lighthouse@12.8.2",
    url,
    "--quiet",
    "--output=json",
    `--output-path=${out}`,
    "--chrome-flags=--headless=new",
  ];
  if (preset === "desktop") args.push("--preset=desktop");
  execFileSync("npx", args, { stdio: "ignore", shell: process.platform === "win32" });
  const report = JSON.parse(readFileSync(out, "utf8"));
  const scores = Object.values(report.categories).map(
    (c) => `${c.id} ${Math.round(c.score * 100)}`,
  );
  const vitals = ["largest-contentful-paint", "total-blocking-time", "cumulative-layout-shift"].map(
    (a) => report.audits[a].displayValue,
  );
  process.stdout.write(
    `${preset.padEnd(8)} ${scores.join(" | ")} | LCP ${vitals[0]} TBT ${vitals[1]} CLS ${vitals[2]}\n`,
  );
  if (Object.values(report.categories).some((c) => c.score * 100 < min)) failed = true;
}
process.exit(failed ? 1 : 0);
