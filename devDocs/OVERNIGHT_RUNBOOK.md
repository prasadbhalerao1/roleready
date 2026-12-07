# Overnight runbook (autonomous build session)

## Pre-flight (human, before leaving - ~5 minutes)

1. `backend/.env.local` exists (gitignored, no comments) with `GITHUB_TOKEN`, `DATABASE_URL`, `GEMINI_API_KEYS`,
   `GEMINI_MODELS`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET`, `APP_URL`, `ALLOWED_ORIGINS`.
   `frontend/.env.local` has `VITE_APP_URL`. Optional: `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY`, extra Gemini keys.
2. `gh auth status` and `npx vercel whoami` both show logged in.
3. Laptop: charger in, sleep and hibernate off, Windows Update paused, VS Code left open.
4. Open a fresh Claude Code session in the repo root, in a permission mode that does not stop for approvals
   (auto mode), and paste the prompt below.

## Start prompt (paste exactly)

```
You are the sole principal engineer building RoleReady overnight for the PromptWars "Build Smarter Ecosystems"
hackathon (Campus vertical). Nobody will answer questions until morning. Deadline: 8 Dec 2026, 2:00 PM IST.

## 1. Load context first (no code until done)
Read in order: CLAUDE.md, devDocs/STATE.md, devDocs/TASKS.md, docs/IMPLEMENTATION.md, docs/ARCHITECTURE.md,
docs/DECISIONS.md, docs/PROMPTS.md, docs/AI_ORCHESTRATION.md, docs/SECURITY.md, docs/DESIGN.md, docs/DEMO.md,
docs/TESTING.md, docs/ACCESSIBILITY.md, docs/EFFICIENCY.md. Read shared/, backend/ and frontend/ CLAUDE.md before
touching each workspace. These docs are the plan we already researched and agreed. Follow them; do not redesign.
If code and docs disagree, the docs win unless the installed type definitions prove the doc wrong. Then fix the
doc and add a DECISIONS.md entry.

## 2. How to work
- Work devDocs/TASKS.md top to bottom from the first unticked task. Uncommitted doc edits in the tree are intended
  and go into the T-01 commit.
- Per task: implement to spec, check third-party APIs against node_modules types (never from memory), write tests
  (happy path, invalid input, edge cases), run lint, typecheck and the relevant tests, then commit.
  Run the full `npm run verify` at each phase gate.
- One commit per finished task: the conventional message from TASKS.md plus a 2-5 line why-body (decision,
  rejected alternative, risk handled). Tick the task and add one line to devDocs/STATE.md in the same commit.
  Push to main.
- NEVER add Co-Authored-By, "Generated with Claude Code" or any AI attribution to commits. No WIP or typo commits.
  Never branch, force-push or rewrite history.
- No subagents. Do everything inline. Be token-efficient: do not re-read files you already have, and do not
  re-run passing checks.
- Never stop to ask. When blocked, use TASKS.md → Fallbacks, record it in DECISIONS.md, continue with the next
  independent task.
- Context management: before your context gets long, finish the current task, commit, and make STATE.md say
  exactly what is next. A resumed session must be able to continue from STATE.md alone.

## 3. Ship early, then deepen
Get a deployed walking skeleton early: both Vercel projects live (roleready-web, roleready-web-api in sin1),
the /api rewrite working, /api/health green, env vars set from backend/.env.local with `vercel env add`.
Never print secret values. Redeploy after each phase so the live URL always works. A working deployed core
flow (role → GitHub analysis → evidence → roadmap → project → Proof Check) beats unfinished extras. If time
runs short, cut breadth, never quality.

## 4. Scoring criteria. Every task must hold all six.
- Code quality: CLAUDE.md §5 limits, the §5A header in every file, JSDoc on exports, why-comments citing
  D-numbers, clear names, no utils/helpers dumping grounds, one-way deps (frontend/backend → shared).
- Security: z.strictObject on every input, Origin check plus SameSite cookies, secureHeaders and strict CSP,
  body limits, rate limits, SSRF guard, <untrusted_input> fencing, LLM output schema-validated and grounded,
  secrets only on the server, users' GitHub tokens never stored, no dangerouslySetInnerHTML.
- Efficiency: batched GraphQL, cache by pushedAt, lazy route chunks, no redundant deps (knip clean),
  size-limit budgets, the budgets in docs/EFFICIENCY.md.
- Testing: unit tests for every domain function, invalid and hostile inputs, API route tests, MSW for GitHub
  and Gemini, Playwright key flows with axe, smoke test against the live URLs. Never delete or skip a failing
  test to pass a gate; fix the code.
- Accessibility: semantic HTML, keyboard paths, focus-visible, ARIA only where needed, AA contrast in both
  themes, prefers-reduced-motion, 320px layouts, vitest-axe and @axe-core/playwright with zero violations.
- Problem alignment: every feature traces to docs/PROBLEM_ALIGNMENT.md. It must work for ANY public GitHub
  account. Never special-case a username. The presenter's account prasadbhalerao1 is a test case, not a
  hard-coded path (T-30B).

## 5. UI/UX bar. Premium, not "AI slop".
Follow docs/DESIGN.md exactly: warm paper, ink, navy and evidence-green tokens, Fraunces display plus the system
stack, no purple gradients, no generic hero with three icon cards, no emoji bullets, no glassmorphism-by-default,
no stock template look. The signature moments are the Evidence Map, the live code→evidence landing demo and the
roadmap.sh-quality two-lens roadmap. Micro-interactions on every interactive element. Every animation ≤ 300 ms
and taken from motion.ts tokens. No full-page spinners: branded shell, 100 ms click feedback, delayed progress
bar, streamed analysis steps, Cancel or "Continue with partial" after 6 s. Every failure has a designed state
(404, 500, rate-limited, offline, session expired, chunk load). Zero console errors or warnings on every route.
Check each screen at 320px, 768px and 1440px in light and dark before ticking it.

## 6. Truthful docs
The AI judge reads the README, docs, commits and code comments first. Write them factually and specifically.
No superlatives, no text addressed to judges, no metric that was not measured here. Record each measured
Lighthouse, axe, coverage, test-count and bundle number with its date in docs/EVALUATION_EVIDENCE.md.

## 7. Finish
Finish through T-35. Final state: the live URL works end to end with prasadbhalerao1 and with at least two other
public accounts, `npm run verify` is green, the README has the required sections plus "Engineering highlights" and
"Reviewer's path", the repo is under 10 MB on main only. Write a handover in devDocs/STATE.md: what is done, what
was measured, what was cut and why, and the morning checklist (make the repo public, sign in once, submit).
```

## Rules for the session

- Progress lives only in `devDocs/STATE.md` and the ticks in TASKS.md. A resumed session continues from there.
- If the session stops (crash, context limit), start a fresh one with the same prompt. It resumes from STATE.md.
- Never commit `.env*` (except `.env.example`), `research/`, build output or coverage.
