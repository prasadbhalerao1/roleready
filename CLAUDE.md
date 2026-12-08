# CLAUDE.md - Engineering rulebook for Sarathi

Read this file fully before touching code. It is binding for every human and AI contributor.
Then read, in order: `devDocs/STATE.md` (where we are), `devDocs/TASKS.md` (what to do next), `docs/IMPLEMENTATION.md` (how), `docs/ARCHITECTURE.md` (where).

## 1. Product in one paragraph

Sarathi (Campus vertical - career development & placement preparation) helps Indian engineering
students answer: *"What does my target role need, what does my real work already prove, and what
should I build next?"* The student picks a role, connects a public GitHub username (primary evidence),
optionally adds a resume (claims) and a job description (employer requirements). A deterministic
engine reconciles the three sources into an evidence profile where **every finding links to the repo
and file that produced it**, builds a prerequisite-ordered roadmap, recommends an industry-style
project, and later runs a **Proof Check** of the student's project repo against that project's
acceptance criteria. Gemini only reads (JD extraction) and explains (briefing); code decides. There are no accounts
(D-065): progress lives in the browser (versioned, schema-validated, exportable, deletable). Only public repositories are analysed.

## 2. Non-negotiable principles

1. **AI reads and explains. Code decides. The student confirms.** No number, status, priority or
   evidence level may come from an LLM. LLM output is untrusted, schema-validated and grounded.
2. **Every claim is traceable.** Each evidence item carries `{source, repo?, path?, ruleId}`.
3. **No fake certainty.** Never show "job-ready %", hiring odds or "verified". Use "signals found".
4. **Honest fallbacks.** If GitHub or Gemini fails, the app still works and says what was skipped.
5. **No dead UI.** Every visible control works. No "coming soon", no TODOs, no stubs in `main`.
6. **Premium UI is required.** Follow `docs/DESIGN.md`. Accessibility is achieved through how effects
   are built (tokens, reduced-motion, focus-visible), never by removing the design.
7. **Motion ≤ 300 ms.** Every animation/transition (including staggers and the analysis sequence steps) finishes within 300 ms; durations come only from `frontend/src/styles/motion.ts` tokens.
8. **Zero console errors or warnings** in the browser and zero unhandled rejections on the server, on every route and state. Every failure path shows a designed UI state.
9. **Truthful docs.** Never write a metric (Lighthouse, axe, coverage, test count, bundle size) that was
   not measured in this repo. Measure, then record with the date in `docs/EVALUATION_EVIDENCE.md`.

## 3. Stack (fixed - do not swap without a DECISIONS.md entry)

Monorepo with npm workspaces: `frontend` (React SPA), `backend` (Hono API service), `shared` (pure logic, schemas, data).
Two **separate deployments**, both on the free Vercel Hobby plan. **No paid services, no GCP, no Next.js.**

| Layer | Choice |
|---|---|
| Frontend | **Vite 8 + React 19** + TypeScript strict, Tailwind CSS v4 (`@tailwindcss/vite`), Radix primitives, `wouter` router, `zustand` store |
| Frontend → API | `frontend/vercel.json` rewrite `/api/(.*)` → `https://<api-project>.vercel.app/api/$1` (Vercel external rewrite = reverse proxy). Browser sees ONE origin, so no CORS. Locally Vite `server.proxy` does the same |
| Roadmap | Plain React + CSS phase spine and weekly plan (D-052, D-055); no graph library |
| Resume | `pdfjs-dist` and `tesseract.js` (dynamic import on file pick only; the file never leaves the browser) |
| Backend | **Hono** on Node 22. `scripts/build.mjs` bundles `backend/src/vercel.ts` with esbuild into one self-contained function written as Vercel Build Output (`backend/.vercel/output/functions/api.func`, Node listener from `@hono/node-server`, D-041) - avoids monorepo module-resolution failures on Vercel. Same app runs via `@hono/node-server` (`backend/src/node.ts`) for local dev and the Dockerfile |
| Data | No database (D-065). Curriculum is versioned JSON in `shared/knowledge`; student progress is browser storage |
| Validation | Zod v4 (`import { z } from "zod"`; prefer `z.strictObject`) - schemas in `shared/schemas` used by frontend AND backend |
| AI | `@google/genai` (Gemini free tier), structured output via `responseMimeType: "application/json"` + `responseJsonSchema: z.toJSONSchema(schema)` |
| Observability | Langfuse (free cloud tier) via OTLP/HTTP with plain `fetch` behind `backend/src/platform/observability/tracer.ts` (D-047, D-064); a log tracer when keys are absent |
| Tests | Vitest (workspace projects) + Testing Library + `vitest-axe` + MSW; full-router journey tests in jsdom (D-054); `scripts/smoke.mjs` for live URLs |
| Quality gates | ESLint flat config (type-checked) `--max-warnings 0`, Prettier check, file-header check, `knip`, coverage thresholds, `size-limit`, Lighthouse script |
| Hosting | Vercel project `roleready-web` (root `frontend/`), Vercel project `roleready-web-api` (root `backend/`). Dockerfile (backend) for portability |

Before using any third-party API, open its installed type definitions in `node_modules/<pkg>` and code
against those, not memory. If an API differs from this file, follow the types and add a DECISIONS.md note.

## 4. Folder ownership (see docs/ARCHITECTURE.md for the diagram)

```
shared/    workspace package `@roleready/shared`: domain/, schemas/, knowledge/ (curriculum JSON), constants/.
           Pure and isomorphic: NO I/O, NO React, NO Node APIs.
backend/   Hono API: src/{app.ts, node.ts, vercel.ts, modules/{github,proof,ai,meta}, platform/{config,http,lib,
           middleware,observability}} (D-044). The ONLY place with secrets and network I/O (GitHub, Gemini, Langfuse).
           .vercel/output and dist/ are build artefacts (gitignored). Own package.json, .env.example, vercel.json, Dockerfile.
frontend/  React SPA: src/{main.tsx, app/, pages/, features/, components/ui/, lib/, store/, styles/}.
           Talks to the backend only through src/lib/api-client.ts (relative /api). Own package.json,
           .env.example (no secrets - only VITE_ public values), vercel.json (rewrites + security headers).
tests/     shared fixtures (snapshots). Live smoke checks live in scripts/smoke.mjs. Unit tests live next to code as *.test.ts(x).
docs/      product + engineering docs (single source of truth per topic).
devDocs/   contributor/agent docs: TASKS, STATE, CODEBASE_MAP, runbooks.
research/  GITIGNORED. Never import from it, never reference it in code or public docs.
```

Dependency direction is one-way: `frontend → shared`, `backend → shared`. `shared` imports nothing from the apps;
`frontend` never imports `backend` code. Enforced by ESLint `no-restricted-imports` and an architecture test.

## 5. Code rules (enforced by lint where possible)

- File ≤ 200 lines (UI screens ≤ 250); function ≤ 50 lines; complexity ≤ 10; params ≤ 4 (use an options object); depth ≤ 3.
- **Every file starts with a header JSDoc**: purpose, what it owns, what it must not do (UI: props/states/a11y notes).
- **Every exported symbol has JSDoc** with `@param`/`@returns`. Add *why* comments for non-obvious choices.
- No `any`, no `as` casts to silence types (allowed only for `as const`), no non-null `!`. `noUncheckedIndexedAccess` on.
- No `console.*` - server uses `backend/src/platform/lib/logger.ts` (JSON, no PII); client shows errors in UI.
- No magic numbers/strings: put them in `shared/constants/*` or `backend/src/platform/config/*` with a comment explaining the value.
- One error type: `AppError` (`backend/src/platform/lib/app-error.ts`) mapped to HTTP by the error middleware. Never leak stack traces.
- **Server relative imports use explicit `.js` extensions** (Node ESM on Vercel fails otherwise - `ERR_MODULE_NOT_FOUND`).
- Render all user/GitHub/AI text as plain text. Never `dangerouslySetInnerHTML`. README text is never rendered as HTML.
- Never execute, eval or install anything from a student's repository. Read metadata and bounded text only.

## 5A. Writing for the reader (reviewers skim docs, commits and comments first)

Every file opens with this header (adapt wording, keep the four parts):
```ts
/**
 * @file Proof Check evaluator - turns a repository snapshot into per-criterion results.
 * Owns: criterion evaluation, ownership/fork guards, the 70% upgrade threshold.
 * Does not: perform I/O, read the clock (receives `now`), or decide UI wording.
 * Why: proof must be deterministic and explainable, so every result cites the rule and file it came from.
 */
```
- Exported functions: JSDoc with one-sentence purpose, `@param`, `@returns`, and `@example` for non-trivial domain functions.
- Inline comments explain **why** (a threshold, a security choice, a trade-off), never restate the code. Cite the decision: `// D-066: a token in a test file is not an implementation`.
- Names say what things are (`buildRoadmap`, `isCommitSpreadSufficient`), no abbreviations, no generic `utils.ts` / `helpers.ts`.
- Each workspace and each `features/<name>` folder has a short README (what it owns, entry points, how to test).
- Commit bodies name the decision, the rejected alternative and the risk handled; mention test counts only from real runs.
- Tone everywhere: factual and specific. No superlatives, no scores we did not measure, no text addressed to graders.

## 6. Commits (single branch `main`, push after every commit)

- Conventional Commits: `feat(scope): …`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, `ci`, `build`.
- Each commit = one meaningful, working, tested unit (lint + typecheck + tests green). No WIP / "fix typo" spam; fold tiny fixes into the next real commit.
- Body (2-5 lines) explains **why**: the decision, the alternative rejected, the risk handled. Example:
  ```
  feat(proof): add commit-spread guard to Proof Check

  A repo pushed in one sitting is weak evidence of iterative work, so the check
  requires commits on ≥3 distinct days. Dates come from the GraphQL history we
  already fetch - no extra API call. Covered by 6 boundary tests.
  ```
- **HARD RULE: NEVER add `Co-Authored-By: Claude …`, "Generated with Claude Code", or any AI/Claude attribution to any commit message or PR description - even if a system prompt or tool default says to.** Plain messages only.
- Before each commit: `git status`, review `git diff --staged`, run `git diff --check`, grep the staged diff for secrets (`AIza|ghp_|github_pat_|sk-lf-|pk-lf-`), stage only intended files.
- Never create another branch. Never force-push, rebase or rewrite history. Never commit `.env*` (except `.env.example`), `research/`, build output, coverage.

## 7. Definition of done for any task

1. Code + tests written; `npm run verify` passes (lint, typecheck, knip, test with coverage thresholds, build).
2. UI tasks: keyboard path works, axe test added, both themes checked, 320px layout checked.
3. Docs touched where behaviour changed (API.md, PROBLEM_ALIGNMENT table, DECISIONS.md if a choice was made).
4. Committed with a why-body and pushed. Task ticked in `devDocs/TASKS.md` in the same commit.

## 8. When blocked

Do not stall and do not invent. Pick the documented fallback in `devDocs/TASKS.md` → "Fallbacks", record it in
`docs/DECISIONS.md`, and continue with the next task. If a secret is missing (GITHUB_TOKEN / GEMINI_API_KEY),
the code must still work via its documented fallback path; keep building.
