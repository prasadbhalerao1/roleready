# RoleReady

**Know where you stand.** RoleReady reads the code a student has already written on GitHub, shows which skills their
target role needs and which of them the code actually demonstrates (with the file and rule behind every finding),
builds a prerequisite-ordered roadmap, recommends an industry-style project, and then checks that project's repository
against real acceptance criteria.

> **Live:** https://roleready-web.vercel.app · **API index:** https://roleready-web.vercel.app/api ·
> **Health:** https://roleready-web.vercel.app/api/health · **For AI agents:** https://roleready-web.vercel.app/llms.txt

## Engineering highlights

1. **Code decides, AI explains.** Levels, priorities and Proof Check results come from a pure, deterministic engine
   ([`shared/domain`](shared/domain)); AI only extracts JD requirements with verbatim quotes and rephrases computed facts
   ([`orchestrator.ts`](backend/src/modules/ai/orchestrator.ts)).
2. **Every finding is cited:** repo, file, rule id and a "does not prove" caveat
   ([`detectors/engine.ts`](shared/domain/detectors/engine.ts), [`SkillPanel.tsx`](frontend/src/features/evidence/SkillPanel.tsx)).
3. **Claims are not evidence:** resume skills and "I know this" stay *claimed* ([`merge.ts`](shared/domain/evidence/merge.ts)).
4. **Proof Check closes the loop** with owner and fork guards and a 70% threshold ([`shared/domain/proof`](shared/domain/proof)).
5. **Resume never leaves the browser:** PDF via pdf.js, images via self-hosted OCR ([`read-resume.ts`](frontend/src/features/analysis/read-resume.ts), D-056).
6. **Hardened API:** origin check, JSON-only bodies, body limits, hashed-IP rate limits, SSRF-safe URL checks, strict CSP
   ([`backend/src/platform`](backend/src/platform)).
7. **Bring your own AI key** (Gemini, OpenAI, Claude, Groq, OpenRouter, local Ollama), never stored or logged ([`llm/`](backend/src/modules/ai/llm)).
8. **Fast:** 119 kB initial JS (gzip), lazy routes and lazy heavy libraries; parallel batched GitHub fetching (D-046).
9. **Tested:** 508 tests, branches ≥ 90% (engine at 100% lines), axe on every page, live smoke 10/10 on production.
10. **Measured:** Lighthouse mobile 97 / 100 / 96 / 100, desktop 100 / 100 / 96 / 100 ([evidence](docs/EVALUATION_EVIDENCE.md)).

**Reviewer's path:** [`shared/domain/detectors/engine.ts`](shared/domain/detectors/engine.ts) →
[`shared/domain/evidence/merge.ts`](shared/domain/evidence/merge.ts) →
[`shared/domain/roadmap/build-roadmap.ts`](shared/domain/roadmap/build-roadmap.ts) →
[`shared/domain/proof/evaluate.ts`](shared/domain/proof/evaluate.ts) →
[`backend/src/modules/github/adapter/github-client.ts`](backend/src/modules/github/adapter/github-client.ts) →
[`backend/src/modules/ai/orchestrator.ts`](backend/src/modules/ai/orchestrator.ts) →
[`frontend/src/features/profile/derive.ts`](frontend/src/features/profile/derive.ts) →
[`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Chosen vertical

**Campus:** career development and placement preparation for engineering students in India.

## Problem identified

Placement preparation runs on self-reported skills. Resumes list technologies, generic roadmaps list topics, and
"readiness scores" from AI chats are opinions that change between runs. Students cannot see which of their skills an
interviewer could verify from their work, which gap matters most for *their* target role, in what order to close it,
or whether the project they build next actually demonstrates anything.

## Target audience

Engineering students and fresh graduates preparing for technical placements as **Backend Developers, AI Engineers or
ML Specialists**, usually with a handful of public GitHub repositories, a resume and a job description they care about.

## Solution

1. Pick a role, enter a public GitHub username, optionally attach a resume (PDF or image) and a job description.
2. RoleReady reads the public repositories (never runs them) and maps evidence to the role's skills.
3. The dashboard shows what is established, what is only claimed and what is missing, with reasons.
4. The roadmap orders the gaps by prerequisites and priority, with a weekly plan at the student's pace.
5. A recommended project comes with milestones, tasks and acceptance criteria.
6. Proof Check evaluates the student's project repository; passed criteria upgrade skills to *proof-checked* and a
   shareable, dated receipt records what was found.

## Approach and logic

- **Evidence ladder:** not observed < claimed < dependency < implementation < tested < proof-checked.
- **Priority:** `tier weight × importance / 5 × (1 + JD boost) × gap factor`, shown as bands (critical, high, medium,
  later) with written reasons, never as a percentage.
- **Roadmap:** Kahn topological sort over skill prerequisites, grouped into role phases, scheduled at the student's
  weekly hours. The suggested next step prefers a skill code can show (undetectable fundamentals stay as self-checks).
- **Proof Check:** each project criterion matches dependencies, paths or README terms; owner and fork guards; at least
  70% found upgrades the covered skills.
- Details: [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md), [docs/PRODUCT_DIFFERENTIATION.md](docs/PRODUCT_DIFFERENTIATION.md).

## How AI is used responsibly

AI is optional and never decides anything. JD extraction keeps only requirements with a quote found verbatim in the
JD text (after a prompt-injection filter); the briefing may cite only real evidence ids. Every output is
schema-validated; on any failure the app falls back to keyword matching or a template and labels it. Students can
bring their own provider key, sent per request and never stored or logged. See [docs/AI_ORCHESTRATION.md](docs/AI_ORCHESTRATION.md).

## Technology stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 19, Vite 8, TypeScript strict, Tailwind CSS v4, Radix, wouter, zustand | Small, accessible primitives; lazy routes; tokens for both themes |
| Backend | Hono on Node 22, bundled with esbuild to a Vercel function | Tiny, typed, testable with `app.request()` |
| Shared | `@roleready/shared`: zod schemas, pure domain engine, curated knowledge base | One source of truth for browser and server |
| AI | Gemini (structured output) or BYOK providers, Langfuse tracing when configured | Grounded, labelled, optional |
| Resume | pdf.js and tesseract.js, loaded on demand in the browser | Privacy: nothing uploaded |
| Quality | ESLint (type-checked, size/complexity limits), Prettier, knip, size-limit, Vitest + Testing Library + MSW + axe | Enforced in CI |
| Hosting | Vercel (separate web and API projects), Dockerfile for the API | Free tier, same-origin `/api` rewrite |

## Try it in two minutes

1. Open the live app and press **Explore a demo profile** (a dated snapshot of the real analyser), or enter any public
   GitHub username.
2. Dashboard: stats, next action, Evidence Map (hover a repo, select a skill).
3. Skill drawer: files, rule ids, caveats, why it is ranked there, tasks and free resources.
4. Roadmap: "You are here" on the spine; Weekly plan tab.
5. Projects → open the recommended one → milestones → Proof Check → copy the receipt link.

Sample job description: [samples/jd-backend-intern.txt](samples/jd-backend-intern.txt).

## Security, efficiency, accessibility, testing

| Area | Summary | Detail |
|---|---|---|
| Security | Zod validation at every boundary, origin check, JSON-only, body limits, rate limits, SSRF guard, strict CSP and headers, no secrets in the client, resume never uploaded | [SECURITY.md](docs/SECURITY.md) |
| Efficiency | Parallel batched GitHub GraphQL, snapshot cache, lazy routes and libraries, 119 kB initial JS | [EFFICIENCY.md](docs/EFFICIENCY.md) |
| Accessibility | WCAG 2.2 AA: real buttons everywhere, focus management, keyboard map navigation, skip link, reduced motion, AA contrast in both themes (tested), 320 px layouts | [ACCESSIBILITY.md](docs/ACCESSIBILITY.md) |
| Testing | 508 tests: engine, API routes (invalid input, origins, limits), AI safety, components, full user journeys with axe, live smoke | [TESTING.md](docs/TESTING.md) |

All numbers above are measured; dates and commands are in [docs/EVALUATION_EVIDENCE.md](docs/EVALUATION_EVIDENCE.md).

## Running locally

```bash
npm ci
cp backend/.env.example backend/.env.local   # optional: GITHUB_TOKEN, GEMINI_API_KEY
npm run dev                                   # API on :8787, web on :5173 (Vite proxies /api)
npm run verify                                # lint, typecheck, knip, tests with coverage, build, bundle budget
npm run smoke -- https://roleready-web.vercel.app
```

Without keys the app still works: tokenless GitHub (lower rate limit) and keyword/template AI fallbacks.

## Deployment

Two Vercel projects: `roleready-web` (frontend, rewrites `/api/*` to the API) and `roleready-web-api` (backend Build
Output function). The backend also ships a Dockerfile. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Assumptions and limitations

- Only public repositories are read; private work is invisible. Few repositories means few signals.
- Repository signals show exposure and implementation, not proficiency; each finding states its limits.
- Proof Check reads the repository at check time; receipts record the date.
- Progress is stored in the browser (guest mode); there is no account sync.
- RoleReady never predicts hiring outcomes and shows no readiness percentage.

## Project structure

```
shared/    zod schemas, pure domain engine (detectors, evidence, priority, roadmap, proof, receipt), knowledge base
backend/   Hono API: modules/{github,proof,ai,meta} + platform/{config,lib,middleware,observability}
frontend/  React SPA: app/, pages/, features/, components/ui/, store/, lib/, styles/
docs/      product and engineering documentation       devDocs/  build log, tasks, runbooks
```

## Documentation

[Problem statement](docs/PROBLEM_STATEMENT.md) · [Problem alignment](docs/PROBLEM_ALIGNMENT.md) ·
[Differentiation](docs/PRODUCT_DIFFERENTIATION.md) · [Architecture](docs/ARCHITECTURE.md) ·
[Implementation](docs/IMPLEMENTATION.md) · [Decisions](docs/DECISIONS.md) · [Design](docs/DESIGN.md) ·
[AI orchestration](docs/AI_ORCHESTRATION.md) · [Prompts](docs/PROMPTS.md) · [Security](docs/SECURITY.md) ·
[Efficiency](docs/EFFICIENCY.md) · [Accessibility](docs/ACCESSIBILITY.md) · [Testing](docs/TESTING.md) ·
[Evaluation evidence](docs/EVALUATION_EVIDENCE.md) · [Deployment](docs/DEPLOYMENT.md) · [Demo](docs/DEMO.md)

## License

MIT.
