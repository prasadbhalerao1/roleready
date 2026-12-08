# Build state

Append one line per completed task: `T-xx | <IST time> | <notes / fallbacks used>` (the commit that ticks the task is found with `git log --grep "T-xx"` or by its message).

## Environment facts (set up 2026-12-07, verified)

- Repo: github.com/prasadbhalerao1/roleready - **private** until submission (owner flips to public). Single branch `main`.
- Frontend Vercel project: `roleready-web` → https://roleready-web.vercel.app (placeholder page deployed to reserve the domain;
  linked from a scratch folder - run `npx vercel link --yes --project roleready-web` inside `frontend/`).
- Backend Vercel project: `roleready-web-api` (created 2026-12-08, production env vars set from backend/.env.local; Langfuse keys empty → tracing off). Function region `sin1`.
- Neon Postgres: project `roleready` (id `orange-block-97524923`), region `aws-ap-southeast-1`, database `roleready`, Postgres 18, free tier.
- GitHub App "RoleReady Placement" (slug `roleready-placement`, zero permissions, webhook off, any account). Callbacks:
  `https://roleready-web.vercel.app/api/auth/github/callback`, `http://localhost:5173/api/auth/github/callback`.
- Server PAT: fine-grained, public repos read-only, expires 2027-01-06 (verified 5,000/h REST + GraphQL).
- Gemini: key pool `GEMINI_API_KEYS`; models `gemini-3.5-flash` → `gemini-3.5-flash-lite` (3.8/latest flash were overloaded on 2026-12-07; 3.5-flash-lite verified).
- Secrets live only in `backend/.env.local` (GITHUB_TOKEN, DATABASE_URL, GEMINI_API_KEYS, GITHUB_CLIENT_ID/SECRET, SESSION_SECRET, ALLOWED_ORIGINS, APP_URL …); `frontend/.env.local` holds only `VITE_APP_URL`.
- Tooling present: Node 22, npm 11, gh (logged in), Vercel CLI (logged in), Docker 29. No GCP / no paid services (owner rule).
- Planning material: `research/` (gitignored).

## Status

- Production URL: https://roleready-web.vercel.app (frontend) · https://roleready-web-api.vercel.app (API, sin1). Deploy: `npm run deploy:api`, `npm run deploy:web` (prebuilt, D-041). Both workspaces linked (`.vercel/` gitignored).
- Current phase: **READY FOR SUBMISSION** (2026-12-08). Live: https://roleready-web.vercel.app

## Resume here (handover for a fresh session)

- Done and green through T-19: shared domain (Gate 1), API with GitHub analysis, Proof Check, AI JD/briefing + BYOK (Gates 2-3 verified live), design tokens.
- Every commit: run `scratchpad`-style blocking gate = secrets grep + `npm run verify` (same as CI). After every push: `gh run list -L 1` must be success AND `npx vercel ls` (in backend/) must show Ready, then curl live URLs.
- Vercel: API project `roleready-web-api` deploys automatically from GitHub pushes (Root Directory = backend, install uses --include=dev). Frontend `roleready-web` deploys with `npm run deploy:web` (prebuilt).
- Local AI: Ollama serves qwen2.5 models from D:\AI\ollama\models (start with OLLAMA_MODELS set); `npm run eval:ai -- --provider ollama --model qwen2.5:7b-instruct`.
- Next: T-20 component library, T-21 app shell + error pages + api-client + store (Gate 4), then Phase 5 features (landing, analysis, dashboard + Evidence Map, roadmap, projects, proof, receipt), BYOK settings UI with the dashboard.

## Log

- PLAN | 6957b15 | Planning docs, rulebook, checklist, prompts, demo plan committed.
- T-01 | 2026-12-08 00:05 | npm workspaces, Hono /api/health, esbuild bundles, Vite SPA; dev proxy verified. Vite 8 instead of 7 (D-040).
- T-02 | 2026-12-08 00:06 | ESLint strictTypeChecked + jsdoc + a11y + size/complexity limits + layer boundaries, Prettier, knip, size-limit (entry 67.65 KB gz of 150 KB). hono/vercel deprecated -> @hono/vercel.
- T-03 | 2026-12-08 00:20 | CI (verify + audit, e2e gated on specs), frontend vercel.json headers/rewrites, backend Build Output API (D-041), Dockerfile verified: image builds, runs as node, /api/health 200.
- T-04 | 2026-12-08 00:21 | Gate 0 passed: https://roleready-web.vercel.app serves the shell with CSP/HSTS; /api/health via rewrite 200 (API direct 0.45 s). Node pinned 22.x via engines (project default 26.x is rejected by Vercel).
- T-05 | 2026-12-08 00:24 | zod contracts (common, evidence, github incl. NDJSON events, ai, proof, receipt, profile) + limits/evidence constants; 61 shared tests (boundaries, hostile inputs).
- T-06 | 2026-12-08 00:34 | Knowledge base: 3 roles (role-specific why, 5 phases each), 58 skills (3 tasks, hours, detectability), 86 evidence rules, 31 resources (31/31 links verified), integrity suite. Seed corrections D-042, loader D-043.
- T-07 | 2026-12-08 00:34 | 16 project briefs: 7 industry (6 milestones, 4-6 proof criteria, stretch goals), 9 practice (3 milestones, 2-3 proof criteria). Same commit as T-06: base seed projects fail the schema, so the import is only green with the briefs.
- T-08 | 2026-12-08 00:38 | normalize + alias matcher with tech-aware boundaries + JD matcher (must/mentioned per sentence, verbatim quotes, unmapped list). 28 tests; shared/domain 100% covered. Coverage thresholds added (global 90, domain 100).
- T-09 | 2026-12-08 00:44 | Generic rule engine (globs, manifests npm/pip/pyproject/maven/go, round-robin sampler, literal content match, requires chains, ladder mapping), README claims, activity facts; 7 realistic fixtures incl. monorepo + empty tests; 139 tests total, detectors 100% lines/branches.
- T-10 | 2026-12-08 00:46 | weights with rationale, mergeEvidence (resume/self capped at claimed), computePriority with factor breakdown, bands (D-039), reasons; 54-case table + band rules; 213 tests, domain 100%.
- T-11 | 2026-12-08 00:50 | Kahn topo sort with priority/name tie-break + CycleError, buildRoadmap (done/in-progress/locked/next/gap, blockers, bands incl. critical-prereq High, reasons), phases, week schedule within weekly hours, project ranking; property test over all 3 roles. D-044 (backend feature modules), D-045 (domain branch threshold 95%).
- T-12 | 2026-12-08 00:54 | Proof Check: owner/fork guards, 5 generic criteria (README sections, non-empty tests, CI, commit spread UTC, deployed), data matchers, 70% upgrade, proof evidence; receipt codec (URI-encoded JSON, zod, 4 KB cap). GATE 1 PASSED: 244 tests, lint 0, typecheck clean, domain coverage thresholds met.
- T-13 | 2026-12-08 00:59 | platform layer (D-044 layout): zod env + feature flags, limits, AppError catalogue, redacting JSON logger, LRU+TTL, token-bucket limiter (bounded clients, hashed IP), origin+JSON guard (Hono csrf skips JSON), body limit, error mapping (Zod/SyntaxError→400, no stacks), createApp factory; 16 route-level tests.
- T-14 | 2026-12-08 01:09 | GitHub adapter (module github/adapter): transport (8 s timeout, 1 retry on 5xx/network, 403/429 → reset time), GraphQL client, variable-only queries, zod payloads, REST trees, map-snapshot (caps, monorepo manifests), token-less F2. Live: 3 accounts OK; presenter 10 repos 3.1 s warm / 8.5 s cold after D-046. SQL rule false positive fixed.
- T-15 | 2026-12-08 01:15 | GithubService (5-min list cache, owner/name@pushedAt snapshot cache, evidence + README claims + repo facts), NDJSON streaming analyze, ProofService (fresh list for just-pushed repos), SSRF-safe demo HEAD (DNS all addresses, private/CGNAT/link-local/v6 blocked, ≤2 re-validated redirects), auto-select in shared/domain. 61 backend tests. GATE 2 PASSED live: /api/github/repos for prasadbhalerao1 200 in 1.9 s via the frontend rewrite; foreign origin 403.
- T-16 | 2026-12-08 01:21 | AI module: LlmTransport + GeminiTransport (lazy SDK import, JSON mode via responseJsonSchema), GeminiPool (key cooldowns on quota incl. daily → UTC midnight, model fallback on overload/timeout, auth keys parked, 12 s deadline), prompts P1/P2 verbatim with narrowed schemas + grounding, orchestrator (budget, JD cache, validate, ground, trace hash/length only). 22 tests with a fake transport. Note: root node_modules was deleted externally once; restored with npm ci.
- T-17 | 2026-12-08 01:24 | [~] Langfuse via ingestion REST API (D-047) instead of @langfuse/otel SDK; log tracer when keys absent (prod: keys empty → log tracer). 4 tests incl. no-text guarantee and delivery failures.
- T-18 | 2026-12-08 01:33 | /api/ai/jd (keyword + AI merge, keyword wins ties, unmapped union) and /api/ai/briefing (grounded AI or template, always labelled), template briefing in shared/domain, 12-case eval: keyword-only P 95.7/R 95.7, +AI P 95.8/R 100 after the injection filter and alias additions found by the eval. D-048 simple model schema after Gemini 400. GATE 3: without a key both endpoints return keyword/template. Repo-wide em/en dash cleanup (owner request).
- T-18B | 2026-12-08 01:45 | BYOK: OpenAI-compatible (OpenAI, Groq, OpenRouter, Ollama) + Anthropic transports, fixed endpoint allowlist, x-llm-* headers, Ollama refused in production (90 s budget locally), eval runs on any provider (--provider). 11 tests. Ollama restarted with OLLAMA_MODELS=D:\AI\ollama\models (qwen2.5 1.5b/7b/7b-instruct, coder 7b). Live: /api/ai/jd answered mode=ai in production (2.4 s).
- T-19 | 2026-12-08 02:01 | tokens.css (DESIGN.md values, light + dark + data-theme override), Tailwind v4 @theme inline mapping, Fraunces opsz (display only) + system UI stack + mono, fluid clamp() type scale, focus-visible ring, reduced-motion rule, motion.ts tokens (120/200/280, all ≤300), theme hook + pre-paint theme-init.js (CSP-safe), branded first-paint shell; WCAG contrast test on all required pairs in both themes (48 frontend tests).
- T-20 | 2026-12-08 02:35 | UI kit: Button (loading/aria-busy), Field render-prop wiring (label/hint/error ids, aria-invalid), Select/TextArea, StatusPill (icon+label, never colour alone), EvidenceChip (encoded GitHub link), Badge/Card/Alert/EmptyState/Skeleton/SkipLink, Radix Dialog/Drawer (enter <=240 ms, exit 150 ms, focus return to the opener; Radix only returns to its own Trigger) and Tabs. expectAccessible axe helper; 15 component tests incl. focus trap/Escape/arrow keys.
- T-21..T-28 | 2026-12-08 03:05 | Frontend end to end: app shell (wouter + View Transitions, lazy routes with one retry, route focus/title, offline banner, error boundary with stale-chunk detection, designed 404/500/update pages), typed zod-validated API client with NDJSON streaming and BYOK headers, versioned zustand stores (profile in localStorage validated on load; BYOK in sessionStorage), pure profile transforms, derive.ts wiring the shared engine. Pages: Landing (live evidence demo, evidence ladder slider, proof demo, honesty strip), Analyze (repo picker, in-browser resume reading, JD, streamed 3-stage progress, cancel, cause-specific errors), Dashboard (next action, Evidence Map with keyboard + table view, signals by level, top gaps, recommended project, labelled briefing with clickable citations, setup/export/delete), skill drawer (evidence with file links, rule ids and 'does not prove' caveats), Roadmap (phase spine + weekly plan), Projects + workspace (milestones unlock in order), Proof Check (results with citations, guard explanations, receipt link), Receipt (validated fragment, honest disclaimer), Settings (BYOK). Demo snapshot from the live analyser (147 evidence items, 8 repos). 30 new frontend tests incl. axe on every page; tested in Chrome.

## Resume here (2026-12-08 06:45, account switch)

Pushed and green up to `7528ab7` (redesign) + `0b37ffa` (live NDJSON fix). Frontend production deploy is still the
`064af77` build: run `npm run deploy:web` (stop `npm run dev` first; it wipes node_modules otherwise, then `npm ci`).

Uncommitted work on disk (finish, gate, commit in this order):
1. Resume: `features/resume/{structure-resume,ResumeView,ResumeInput}` + image OCR in `analysis/read-resume.ts`
   (tesseract.js self-hosted via `frontend/scripts/copy-ocr-assets.mjs` -> `public/ocr`, gitignored). TODO: add
   `'wasm-unsafe-eval'` to script-src in `frontend/vercel.json` CSP or OCR fails in production.
2. Roadmap: `features/roadmap/{RoadmapMap,RoadmapLegend}` (roadmap.sh-style spine, React Flow removed again).
3. Dashboard top: `features/dashboard/StatStrip.tsx`, light next-action card beside the recommended project.
4. Landing: `features/landing/{HeroComposer,ProductShot}` (Sklor-style composer: role chips, username, attach resume,
   JD; Linear-style product shot). `store/draft-store.ts` hands resume/JD to Analyze: still TODO in `pages/Analyze.tsx`
   (read `useDraftStore.getState().take()` on mount, pass resume text to ResumeInput as initial text, JD as initial value).
5. Projects: `features/projects/ProjectCard.tsx` (Frontend Mentor-style). TODO: use it in `pages/Projects.tsx`
   (grid `md:grid-cols-2 lg:grid-cols-3`).
Then: gate (scratchpad precommit: whitespace, secrets, em dash, `npm run verify`), commit, deploy, Lighthouse on prod,
SEO files (robots, sitemap, llms.txt), README rewrite, EVALUATION_EVIDENCE with measured numbers, submit before 14:00.
- T-22..T-31B | 2026-12-08 07:05 | Composer hero (role chips, username, resume PDF/image read on device, JD), product shot, roadmap spine map, stat strip, FM-style project cards, resume viewer with quotes, SEO files + OG/JSON-LD, live smoke 10/10, live E2E on 4 real accounts, Gemini JD live (mode ai), Ollama BYOK fallback verified, Lighthouse mobile 97/100/96/100 desktop 100/100/96/100. Auth/DB (T-36..T-38) not built: guest mode only.

## Resume here (2026-12-08 07:40)

Live and green at `9602a63`: frontend deployed (smoke 10/10), API auto-deployed, CI passing. Remaining:
1. Lighthouse best-practices 96: one CSP console issue left (not the JSON-LD, already hashed). Find it with
   `npx lighthouse@12.8.2 <url> --only-categories=best-practices` and the browser console on production.
2. Owner: `gh repo edit --visibility public --accept-visibility-change-consequences`, then submit before 14:00.
Guest-only is a recorded decision (D-057); auth/DB tasks stay unticked on purpose.

## Resume here (2026-12-08 08:10)

**STEP 0 (do before anything else, owner's explicit request): full real-AI run through the UI on production from a
fresh load** - random GitHub user + PDF resume + typed JD; confirm on screen: resume claims, JD mode "ai" in Your
setup, briefing labelled "Written by AI" with working citation buttons, skill drawer, roadmap, Proof Check on a real
repo. Then the same with Ollama via Settings on the local build. Record results in EVALUATION_EVIDENCE.md.

Live at `b6bc40f` (bundle index-BrYu_BbO.js). Open items, in order:
1. Verify the zod jitless fix removed the CSP eval report (ReportingObserver buffered on production), then re-run
   Lighthouse mobile+desktop and record in EVALUATION_EVIDENCE (last: mobile 94-97/100/96/100, desktop 100/100/96/100).
2. Mobile performance 94-97: CSS is render-blocking (~300-450 ms); consider inlining critical CSS or preloading.
3. Real-user E2E through the UI on production: composer with `tj`, PDF resume (scratchpad e2e/rohan-resume.pdf, read
   on device OK), JD typed. The page had been open across a deploy, so the stale-chunk page appeared (designed) and
   the in-memory draft was lost; re-run from a fresh load and confirm the AI briefing is "Written by AI" and the JD
   mode is "ai" in the setup panel, then skill drawer, roadmap, Proof Check on a real repo.
4. Owner: make the repo public, submit before 14:00.

## Final handover (2026-12-08 12:40) - READY FOR SUBMISSION

Product renamed to Sarathi (D-068, commit 6d248cc); README screenshots retaken after the rename; CI green on
14f3f3e; smoke 10/10; 539 tests; production uses 2 Gemini keys with flash-lite first.


Live: https://roleready-web.vercel.app (API https://roleready-web-api.vercel.app). Latest commit 1833b2f (code), CI green.
Verified 2026-12-08 (details in docs/EVALUATION_EVIDENCE.md): PageSpeed 100/100/100/100 mobile and desktop, Agentic
Browsing 4/4, axe 0, Observatory A+, npm audit 0, 539 tests, 91 kB initial JS, smoke 10/10, smoke:accounts 8/8,
Gemini JD extraction mode `ai`, Langfuse traces arriving via OTLP (D-064), health `{github, ai, tracing}` all true.

Owner actions left:
1. Optional: in Vercel `roleready-web-api`, delete DATABASE_URL, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, SESSION_SECRET
   (unused since D-065) and set GEMINI_MODELS=gemini-3.5-flash-lite,gemini-3.5-flash, then redeploy.
2. `gh repo edit --visibility public --accept-visibility-change-consequences`, then submit before 14:00 IST.

Optional follow-ups: plain-language labels in the skill drawer, roadmap and projects pages; T-188 presenter Proof
Check; T-199 prerender of other public routes.
- QUALITY | 2026-12-08 14:15 | Code-quality pass (local, not pushed): misleading 403 check, duplicated timeout/JD minimum, boolean-flag API, repeated inline types, proof thresholds named, one client error path (health now BAD_RESPONSE), Roadmap list views moved to features/roadmap, network-boundary architecture test (doc claimed it, nothing enforced it), shared + features READMEs. 548 tests; coverage 97.08/90.46/96.49/97.69; 91.37 kB; audit 0.
- QUALITY-2 | 2026-12-08 | Second pass on a Gemini audit (each claim checked first): proof evidence and next-skill choice owned by shared/domain, Proof Check form keyed per project, resume image signatures + newest-read-wins, stable snapshot order, shared citation parser and login parser, module-boundary test, dead SessionUser removed, stale paths fixed. 564 tests; coverage 96.97/90.42/96.49/97.62; 91.59 kB; audit 0. Local only, not pushed.
- RELEASE | 2026-12-08 | Pushed d6ebfa9+ (CI and CodeQL green), API and web redeployed (midnight-ciphers.cv), 4 Gemini keys verified active and set in production. Fresh-browser E2E on prasadbhalerao1: landing (@ stripped, JD handed off) → analysis (16 proven / 2 mentioned / 5 not found) → briefing "Written by AI" → roadmap → Proof Check on roleready (3 of 8, 1 partial); no app console errors.
