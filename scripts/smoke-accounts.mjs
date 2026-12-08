#!/usr/bin/env node
/**
 * @file Any-account robustness check against a deployed Sarathi API.
 * Owns: analysing a fixed, diverse list of public accounts across all three roles, plus the organisation and
 * unknown-user edge cases, and asserting the contract each must meet.
 * Does not: call AI or store anything; it reads public GitHub data through the app's own API.
 * Why: the product claim is "works for any student", so the same checks run on prolific, sparse and invalid inputs:
 * no 5xx, every evidence item cites a rule and a repository, and a clear typed error where analysis cannot run.
 *
 * Usage: node scripts/smoke-accounts.mjs [baseUrl]   (default https://midnight-ciphers.cv)
 */
const base = (process.argv[2] ?? "https://midnight-ciphers.cv").replace(/\/$/, "");
const headers = { "content-type": "application/json", origin: new URL(base).origin };
/** Analyses must finish within this many milliseconds (TASKS.md T-30B). */
const ANALYSIS_BUDGET_MS = 15_000;
/** Repositories analysed per account, as the UI suggests by default. */
const REPOS_PER_ACCOUNT = 8;

/** Diverse public accounts: student-sized portfolios, a prolific systems author and an ML researcher. */
const ACCOUNTS = [
  { username: "prasadbhalerao1", roleId: "backend-developer" },
  { username: "Aayush-Deshpande", roleId: "ai-engineer" },
  { username: "Laukikrathod2007", roleId: "backend-developer" },
  { username: "torvalds", roleId: "backend-developer" },
  { username: "karpathy", roleId: "ml-specialist" },
  { username: "karpathy", roleId: "ai-engineer" },
];
/** Inputs that cannot be analysed must fail with these exact codes. */
const EXPECTED_ERRORS = [
  { username: "github", code: "GITHUB_ORG_NOT_SUPPORTED" },
  { username: "zz-no-such-user-9137", code: "GITHUB_USER_NOT_FOUND" },
];

/**
 * POSTs JSON to the API.
 * @param {string} path - API path.
 * @param {unknown} body - Body.
 * @returns {Promise<Response>} Response.
 */
function post(path, body) {
  return fetch(`${base}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
}

/**
 * Analyses one account and returns a one-line verdict.
 * @param {{username: string, roleId: string}} account - Account and role.
 * @returns {Promise<string>} Summary line (throws on any contract violation).
 */
async function analyse({ username, roleId }) {
  const started = performance.now();
  const reposResponse = await post("/api/github/repos", { username, roleId });
  if (!reposResponse.ok) throw new Error(`repos ${reposResponse.status}`);
  const repos = await reposResponse.json();
  const repoNames = repos.suggested.slice(0, REPOS_PER_ACCOUNT);
  const response = await post("/api/github/analyze", { username, roleId, repoNames });
  if (response.status >= 500) throw new Error(`analyze ${response.status}`);
  const events = (await response.text())
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const result = events.find((event) => event.type === "result");
  if (!result) throw new Error(`no result: ${JSON.stringify(events.at(-1))}`);
  const uncited = result.data.evidence.filter((item) => !item.ruleId || !item.repo);
  if (uncited.length > 0)
    throw new Error(`${uncited.length} evidence items without ruleId or repo`);
  const ms = Math.round(performance.now() - started);
  if (ms > ANALYSIS_BUDGET_MS) throw new Error(`took ${ms} ms`);
  return `${result.data.evidence.length} cited findings from ${result.data.repos.length} repos in ${ms} ms`;
}

/**
 * Checks that an unanalysable input fails with the expected typed error.
 * @param {{username: string, code: string}} input - Username and expected error code.
 * @returns {Promise<string>} Summary line.
 */
async function expectError({ username, code }) {
  const response = await post("/api/github/repos", { username, roleId: "backend-developer" });
  const body = await response.json();
  if (response.status >= 500 || body.error?.code !== code)
    throw new Error(`got ${response.status} ${JSON.stringify(body)}`);
  return `${response.status} ${code}`;
}

let failed = 0;
const cases = [
  ...ACCOUNTS.map((account) => [
    `${account.username} as ${account.roleId}`,
    () => analyse(account),
  ]),
  ...EXPECTED_ERRORS.map((input) => [
    `${input.username} is rejected clearly`,
    () => expectError(input),
  ]),
];
for (const [name, run] of cases) {
  try {
    process.stdout.write(`PASS  ${name}: ${await run()}\n`);
  } catch (error) {
    failed += 1;
    process.stdout.write(`FAIL  ${name}: ${String(error)}\n`);
  }
}
process.stdout.write(
  `\n${cases.length - failed}/${cases.length} account checks passed against ${base}\n`,
);
process.exitCode = failed > 0 ? 1 : 0;
