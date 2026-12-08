#!/usr/bin/env node
/**
 * @file Header and hygiene check for every tracked source file (CLAUDE.md §5 and §5A).
 * Owns: asserting each file opens with the four-part header and contains no TODO/FIXME markers or console calls.
 * Does not: check size or complexity limits (ESLint enforces those) or format code.
 * Why: reviewers read the header first; a missing "Owns"/"Does not" line is how responsibilities drift. UI
 * components may carry "States:" and "A11y:" notes in place of "Why:", as CLAUDE.md §5 allows.
 *
 * Usage: node scripts/check-headers.mjs   (exit code 1 lists each violation)
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** Only the opening comment is checked; headers longer than this are already too long to skim. */
const HEADER_CHARS = 1_500;
const SOURCE = /^(shared|backend\/src|frontend\/src|frontend\/scripts|scripts)\/.*\.(ts|tsx|mjs)$/;
const REQUIRED = ["@file", "Owns:", "Does not:"];
/** Banned anywhere in product code; tests and scripts may print. */
const BANNED = [
  { pattern: /\b(TODO|FIXME|XXX)\b/, label: "TODO/FIXME marker" },
  { pattern: /\bconsole\.(log|warn|error|info|debug)\(/, label: "console call" },
];

/**
 * Lists the problems in one file.
 * @param {string} file - Repo-relative path.
 * @returns {string[]} Problems found.
 */
function problemsIn(file) {
  const text = readFileSync(file, "utf8");
  const header = text.slice(0, HEADER_CHARS);
  const problems = REQUIRED.filter((part) => !header.includes(part)).map(
    (part) => `header missing "${part}"`,
  );
  const hasReason =
    header.includes("Why:") || (file.endsWith(".tsx") && /States:|A11y:/.test(header));
  if (!hasReason) problems.push('header missing "Why:"');
  const isProduct = !/\.test\.tsx?$/.test(file) && !/^(scripts|frontend\/scripts)\//.test(file);
  if (isProduct) {
    for (const { pattern, label } of BANNED) if (pattern.test(text)) problems.push(label);
  }
  return problems;
}

const files = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split("\n")
  .filter((file) => SOURCE.test(file));
let violations = 0;
for (const file of files) {
  for (const problem of problemsIn(file)) {
    violations += 1;
    process.stdout.write(`${file}: ${problem}\n`);
  }
}
process.stdout.write(`${files.length} files checked, ${violations} violations\n`);
process.exitCode = violations > 0 ? 1 : 0;
