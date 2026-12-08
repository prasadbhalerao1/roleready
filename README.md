# Sarathi

*Sarathi (सारथी) means "the guide who steers": in the Mahabharata, Krishna is Arjuna's sarathi. This one guides
engineering students through placement season.*

**Know where you stand.** Sarathi reads the code a student has already written on GitHub, shows which skills their
target role needs and which of them the code actually demonstrates (with the file and rule behind every finding),
builds a prerequisite-ordered roadmap, recommends an industry-style project, and then checks that project's repository
against real acceptance criteria.

> **Live:** https://midnight-ciphers.cv (also https://roleready-web.vercel.app) · **API index:** https://midnight-ciphers.cv/api ·
> **Health:** https://midnight-ciphers.cv/api/health · **For AI agents:** https://midnight-ciphers.cv/llms.txt

## The flow in 30 seconds

```
Pick a role  →  Enter a public GitHub username  →  (optional) add a resume and a job description
      →  Sarathi reads your repositories (never runs them) and cites every finding: repo, file, line, rule
      →  Dashboard: what your code proves, what is only claimed, what is missing, and your next action
      →  Roadmap: the missing skills in prerequisite order, planned at your weekly hours
      →  Project: an industry-style brief with milestones and acceptance criteria
      →  Proof Check: point it at your project repository; skills it really shows move up to "proof-checked"
```

No sign-up, nothing to install: open https://midnight-ciphers.cv and press **Explore a demo profile** to see the whole
flow on real data in one click. (The repository, URLs and packages keep the original working name, `roleready`.)

## Measured results

| | Result |
|---|---|
| Lighthouse (Google PageSpeed Insights), mobile | **100** Performance · **100** Accessibility · **100** Best Practices · **100** SEO |
| Lighthouse (Google PageSpeed Insights), desktop | **100** · **100** · **100** · **100** |
| Lighthouse Agentic Browsing (llms.txt, ARD manifest) | **4 / 4** audits passed |
| Core Web Vitals (mobile) | LCP 0.9 s · TBT 0 ms · CLS 0.004 |
| axe accessibility violations | **0** on every page and component test |
| Mozilla HTTP Observatory | **A+** (125 / 100, 12 of 12 tests passed) |
| npm audit | **0** vulnerabilities |
| Automated tests | **564** passing; 97.0% statements, 90.4% branches, engine 100% lines |
| Initial JavaScript | **91 kB** gzip (budget 150 kB) |
| Live production smoke | **10 / 10** checks passing |
| AI observability | Langfuse tracing live on production: every Gemini call is an OTLP generation span (model, tokens, latency, outcome; no user text) |
| Any-account robustness (6 real accounts across 3 roles, plus organisation and unknown user) | **8 / 8**: every finding cites its rule and repository; invalid inputs get typed errors, never a 5xx |
| Architecture test | one-way dependencies, a pure `shared` package, and no code path that names a specific account |
| Lint and types | ESLint 0 errors and 0 warnings, strict TypeScript 0 errors, knip clean |

All measured on 2026-12-08 against https://roleready-web.vercel.app or in this repository. How each was reached:
[WEB_QUALITY](docs/WEB_QUALITY.md); raw records: [EVALUATION_EVIDENCE](docs/EVALUATION_EVIDENCE.md).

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
8. **Fast:** 91 kB initial JS (gzip), lazy routes and lazy heavy libraries; parallel batched GitHub fetching (D-046).
9. **Tested:** 564 tests, branches ≥ 90% (engine at 100% lines), axe on every page, live smoke 10/10 on production.
10. **Measured:** PageSpeed Insights 100 / 100 / 100 / 100 on mobile and desktop; Mozilla Observatory A+; npm audit 0 ([evidence](docs/EVALUATION_EVIDENCE.md)).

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

## Proposed solution

1. Pick a role, enter a public GitHub username, optionally attach a resume (PDF or image) and a job description.
2. Sarathi reads the public repositories (never runs them) and maps evidence to the role's skills.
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
- **What counts as implementation:** a rule token must sit on a code line (comments are skipped) in a source file;
  test files and prose (`.md`, `.txt`) never count as implementation, and a test only lifts a skill to *tested* when
  the same repository also implements it.
- **Proof Check:** each project criterion needs its own matcher (a dependency, file path or README term) to hit; a
  dependency or README match counts as *found* only when the evidence engine also finds the skill implemented in that
  repository's source, otherwise it is *partial* and says what code is missing. Test and CI files must be read and
  contain assertions or steps. Owner and fork guards; at least 70% found upgrades only skills the code itself shows.
- System diagram (mermaid): [docs/ARCHITECTURE.md#system-diagram](docs/ARCHITECTURE.md#system-diagram). Details:
  [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md), [docs/PRODUCT_DIFFERENTIATION.md](docs/PRODUCT_DIFFERENTIATION.md).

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

## How it works (main features and usage)

1. Open the live app and press **Explore a demo profile** (a dated snapshot of the real analyser), or enter any public
   GitHub username.
2. Dashboard: the role's skills sorted by name into "your code proves", "mentioned, not shown" and "not found yet";
   the next action; the Evidence Map (hover a repo, select a skill).
3. Skill drawer: files, rule ids, caveats, why it is ranked there, tasks and free resources.
4. Roadmap: "You are here" on the spine; Weekly plan tab.
5. Projects → open the recommended one → milestones → Proof Check → copy the receipt link.

Sample job description: [samples/jd-backend-intern.txt](samples/jd-backend-intern.txt).

## Screenshots

| Landing | Dashboard |
|---|---|
| ![Landing page with role picker, GitHub username field and resume upload](docs/screenshots/landing.jpg) | ![Dashboard with signal counts, next action and recommended project](docs/screenshots/dashboard.jpg) |
| **Evidence map** | **PageSpeed Insights (mobile): 100 / 100 / 100 / 100, Agentic 4/4** |
| ![Roadmap spine showing where the student is and where to start](docs/screenshots/evidence-map.jpg) | ![PageSpeed Insights mobile report: 100 in all four categories](docs/screenshots/pagespeed-mobile.jpg) |
| **Roadmap** | **Skill detail with cited evidence** |
| ![Roadmap ordered by prerequisites with progress and the next skill](docs/screenshots/roadmap.jpg) | ![Skill drawer listing the repo, file and rule behind each finding and what it does not prove](docs/screenshots/skill-evidence.jpg) |
| **Projects** | |
| ![Project cards showing what Proof Check looks for, level, hours and milestones](docs/screenshots/projects.jpg) | |

## Compliance and quality checks

Every number below was measured on the production deployment or in this repository on 2026-12-08; each has a
command so anyone can re-run it.

| Check | Result | Command |
|---|---|---|
| Lighthouse (mobile / desktop): Performance, Accessibility, Best Practices, SEO | **100 / 100 / 100 / 100 on mobile and on desktop** in Google PageSpeed Insights (mobile FCP 0.9 s, LCP 0.9 s, TBT 0 ms, CLS 0.004; desktop LCP 0.3 s). Local CLI runs from India vary with server response time; see [EVALUATION_EVIDENCE](docs/EVALUATION_EVIDENCE.md) | [pagespeed.web.dev](https://pagespeed.web.dev/analysis?url=https://roleready-web.vercel.app/), `npm run lighthouse`; how: [WEB_QUALITY](docs/WEB_QUALITY.md) |
| Mozilla HTTP Observatory | **A+** (125, 12/12 tests) | [observatory](https://developer.mozilla.org/en-US/observatory) on `roleready-web.vercel.app` |
| axe accessibility | 0 violations on every page and component test; Lighthouse accessibility 100 | `npm run coverage` |
| npm audit (all dependencies) | 0 vulnerabilities | `npm run audit` |
| Live smoke (pages, headers, robots/sitemap/llms.txt/ard.json, API contracts, real GitHub call) | 10/10 | `npm run smoke` |
| Any-account robustness | 8/8 (prasadbhalerao1, Aayush-Deshpande, Laukikrathod2007, torvalds, karpathy x2 roles; org and unknown user rejected with typed errors) | `npm run smoke:accounts` |
| Architecture (dependency direction, nothing special-cased) | passing | `backend/src/architecture.test.ts` |
| Real AI end to end in the UI (Gemini) | JD extraction mode `ai` with grounded quotes; briefing "Written by AI" with working citations | [EVALUATION_EVIDENCE](docs/EVALUATION_EVIDENCE.md) |
| CSP inline-script hashes | enforced by a test; no `'unsafe-inline'` scripts | `frontend/src/csp.test.ts` |
| Coverage gate | ≥ 90% statements, branches, functions, lines; engine 100% lines | `npm run coverage` |
| Bundle budget | 91 kB initial JS (gzip), budget 150 kB | `npm run size` |
| Lint, types, dead code | ESLint 0 warnings (type-checked, size/complexity limits), strict TypeScript, knip clean | `npm run verify` |
| Crawlability | Landing prerendered to HTML, `robots.txt`, `sitemap.xml`, `llms.txt`, Open Graph, JSON-LD | `curl https://roleready-web.vercel.app/` |

## How Sarathi meets each evaluation criterion

| Criterion | What we did | Proof |
|---|---|---|
| **Code quality** (structure, readability, maintainability, separation) | npm workspaces with one-way dependencies (`frontend` and `backend` depend on `shared`, never on each other), enforced by ESLint and an architecture test that also pins the network boundary (only the GitHub adapter, LLM transports, SSRF-guarded demo check and trace exporter make outbound calls; only `api-client.ts` in the SPA) and the one allowed cross-module import. Every decision (evidence level, priority, next skill, proof evidence, citation parsing) lives once in the pure engine in `shared/domain`; the UI and API call it rather than re-deriving it. Feature folders in the UI with an index README; one error type on the API. Strict TypeScript, no `any`, no casts, file/function size and complexity limits, a four-part header on every file (checked in CI), knip for dead code, zero lint warnings. | `npm run verify`, [`architecture.test.ts`](backend/src/architecture.test.ts), [`check-headers.mjs`](scripts/check-headers.mjs), [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| **Security** (user data, keys, input validation, responsible AI) | Zod validation at every boundary; origin check, JSON-only bodies, body limits, hashed-IP rate limits, SSRF guard; strict CSP with hashes (no `'unsafe-inline'` scripts), HSTS and the rest of the headers (Observatory **A+**). Secrets only on the server; no accounts, no cookies, nothing stored about a student; the resume is read in the browser and never uploaded. AI output is schema-validated and grounded, prompt injection is blocked (eval 2/2), and AI never sets a level. | [SECURITY.md](docs/SECURITY.md), [AI_ORCHESTRATION.md](docs/AI_ORCHESTRATION.md), `npm run audit` (**0**) |
| **Efficiency** (resources, response times, no redundancy) | Landing prerendered and hydrated, inlined CSS, preloaded fonts, **91 kB** initial JS (budget 150 kB), lazy routes, PDF and OCR libraries loaded only on use. One batched GitHub GraphQL call per analysis, an in-memory snapshot cache, AI only where code cannot decide. Unused packages removed (React Flow, Playwright, Drizzle, Neon). | PageSpeed **100** mobile and desktop, LCP 0.9 s; [EFFICIENCY.md](docs/EFFICIENCY.md), [WEB_QUALITY.md](docs/WEB_QUALITY.md) |
| **Testing** (core, invalid inputs, workflows, deployed reliability) | **564** tests: engine at 100% lines; API routes with invalid input, wrong origins, oversized bodies and rate limits; AI safety and fallbacks; full user journeys with axe. On production: live smoke **10/10** and an any-account check **8/8** (real accounts across all roles, organisations and unknown users rejected with typed errors). | [TESTING.md](docs/TESTING.md), `npm run coverage`, `npm run smoke`, `npm run smoke:accounts` |
| **Accessibility** (clear UI, responsive, contrast, inclusive) | WCAG 2.2 AA: real buttons and links, skip link, visible focus, keyboard-only flows, live regions, reduced motion, tested contrast in both themes, layouts checked at 320 px. Skills are named in plain language, never shown as a bare score. | Lighthouse accessibility **100**, axe **0** violations, [ACCESSIBILITY.md](docs/ACCESSIBILITY.md) |
| **Problem statement alignment** (relevance, practicality, value) | Built for Indian engineering students preparing for campus placements: it answers "what does my target role need, what does my real code already prove, and what should I build next?" with cited evidence, a prerequisite-ordered roadmap, an industry-style project and a Proof Check of that project's repository. Free, no sign-up, works for any public GitHub account. | [PROBLEM_ALIGNMENT.md](docs/PROBLEM_ALIGNMENT.md), [PRODUCT_DIFFERENTIATION.md](docs/PRODUCT_DIFFERENTIATION.md) |

All numbers above are measured; dates and commands are in [docs/EVALUATION_EVIDENCE.md](docs/EVALUATION_EVIDENCE.md).

## Deployment instructions (running locally)

```bash
npm ci
cp backend/.env.example backend/.env.local   # optional: GITHUB_TOKEN, GEMINI_API_KEYS
npm run dev                                   # API on :8787, web on :5173 (Vite proxies /api)
npm run verify                                # lint, format check, file headers, typecheck, knip, tests with coverage, build, bundle budget
npm run smoke -- https://roleready-web.vercel.app
```

Without keys the app still works: tokenless GitHub (lower rate limit) and keyword/template AI fallbacks.

### Environment variables (names only; values live in `backend/.env.local` and the Vercel project settings)

| Variable | Required | Purpose |
|---|---|---|
| `GITHUB_TOKEN` | No | Fine-grained, public-repos read-only token; without it GitHub is read tokenless at a lower rate limit |
| `GEMINI_API_KEYS` | No | Comma-separated Gemini keys for JD extraction and the briefing; without them keyword/template fallbacks run |
| `GEMINI_MODELS` | No | Model order, first is tried first |
| `AI_DAILY_CALL_LIMIT` | No | Server-wide daily AI call budget |
| `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL` | No | AI tracing (metadata only); without them traces go to the JSON log |
| `ALLOWED_ORIGINS`, `APP_URL` | Yes in production | Origin check for API calls |
| `RATE_LIMIT_GITHUB_PER_MIN`, `RATE_LIMIT_AI_PER_MIN` | No | Per-client rate limits |
| `NODE_ENV`, `PORT`, `LOG_LEVEL` | No | Runtime settings |
| `VITE_APP_URL` (frontend) | No | Public site URL used in meta tags; never a secret |

## Deployment

Two Vercel projects: `roleready-web` (frontend, rewrites `/api/*` to the API) and `roleready-web-api` (backend Build
Output function). The backend also ships a Dockerfile. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Assumptions and limitations

- **Public code only.** Only public repositories are read; nothing is cloned, installed or executed.
- **Signals, not verdicts.** Each finding says what it shows and what it does not prove.
- **Dated proof.** Proof Check reads the repository at check time, and every receipt records the date.
- **Private by default.** Progress stays in the student's browser: no account, no sign-up, no server-side profile.
- **No fake certainty.** No readiness percentage and no hiring prediction, by design.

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
[Efficiency](docs/EFFICIENCY.md) · [Accessibility](docs/ACCESSIBILITY.md) · [Web quality (Lighthouse 100)](docs/WEB_QUALITY.md) · [Testing](docs/TESTING.md) ·
[Evaluation evidence](docs/EVALUATION_EVIDENCE.md) · [Deployment](docs/DEPLOYMENT.md) · [Demo](docs/DEMO.md)

## License

MIT ([LICENSE](LICENSE)). Third-party packages, fonts and the self-hosted OCR engine keep their own licenses:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
