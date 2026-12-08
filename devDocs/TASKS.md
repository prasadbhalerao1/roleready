# Build checklist (execution order is binding)

Rules: work top to bottom. Do not start a phase before the previous phase's **Gate** passes. Each `### T-xx` is
one commit (message given). Tick boxes in the same commit. Read CLAUDE.md §5-§8 first. Specs: docs/IMPLEMENTATION.md.

Status legend: `[ ]` NOT STARTED · `[x]` IMPLEMENTED + TESTED · `[~]` done with documented fallback (see DECISIONS.md) · `[!]` BLOCKED (reason in STATE.md).
"VERIFIED IN PRODUCTION" is recorded only in docs/EVALUATION_EVIDENCE.md after a live check.

**HARD RULE: no `Co-Authored-By` / "Generated with Claude" / AI attribution in any commit. Plain messages only.**
The GitHub repo is **private** during development; it is made public only at submission time by the owner (see T-35).

---

## Phase 0 - Foundation & deploy skeleton (monorepo: shared / backend / frontend)

### T-01 `build: scaffold npm workspaces for shared, backend and frontend`
- [x] Root `package.json` (private, `workspaces: ["shared","backend","frontend"]`, engines node >=22), `tsconfig.base.json` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `verbatimModuleSyntax`, target ES2022), `.gitattributes` already exists.
- [x] `shared/package.json` (`@roleready/shared`, `type: module`, `exports` for `./schemas/*`, `./domain/*`, `./data/*`, `./constants/*` pointing at `.ts` source), `shared/tsconfig.json`. Deps: `zod`.
- [x] `backend/package.json` deps: `hono @hono/node-server @google/genai zod @neondatabase/serverless drizzle-orm @roleready/shared`; dev: `tsx esbuild drizzle-kit @types/node`. `backend/tsconfig.json` (`module`/`moduleResolution` `NodeNext`). `backend/src/app.ts` with `GET /api/health`; `backend/src/node.ts` (serve on `PORT`, graceful SIGTERM); `backend/src/vercel.ts` (`export default handle(app)` from `hono/vercel`); `backend/scripts/build.mjs` (esbuild: `src/vercel.ts` -> `api/index.js`, `bundle:true, platform:"node", format:"esm", target:"node22"`, only node builtins external; second entry `src/node.ts` -> `dist/node.js`); `backend/vercel.json` (`{"rewrites":[{"source":"/(.*)","destination":"/api"}],"functions":{"api/index.js":{"maxDuration":30}}}`).
- [x] `frontend/package.json` deps: `react react-dom wouter zustand zod @xyflow/react lucide-react pdfjs-dist @radix-ui/react-dialog @radix-ui/react-tabs @radix-ui/react-tooltip @fontsource-variable/fraunces @roleready/shared`; dev: `vite @vitejs/plugin-react tailwindcss @tailwindcss/vite @types/react @types/react-dom`. `frontend/vite.config.ts` (react + tailwind, `server.proxy['/api'] -> http://localhost:8787`, `build.target es2022`), `frontend/index.html` (lang en, meta description, theme-color both schemes, title "RoleReady - Know where you stand"), minimal `frontend/src/main.tsx`.
- [x] Root dev deps: `typescript vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom vitest-axe msw @playwright/test @axe-core/playwright eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-jsx-a11y eslint-plugin-jsdoc globals prettier knip size-limit @size-limit/file @lhci/cli concurrently`.
- [x] Root scripts: `dev` (`concurrently -n api,web "npm:dev -w backend" "npm:dev -w frontend"`), `build` (backend then frontend), `typecheck`, `lint`, `format`, `test`, `coverage`, `test:e2e`, `knip`, `size`, `smoke`, `lighthouse`, `eval:ai`, `db:generate`, `db:migrate`, `verify` (`lint && typecheck && knip && coverage && build && size`). `vitest.workspace.ts` with projects shared (node), backend (node), frontend (jsdom).
- Acceptance: `npm ci && npm run build` succeeds; `npm run dev` serves the web app on :5173 and `curl localhost:5173/api/health` returns JSON through the proxy.

### T-02 `chore: enforce code-quality gates (eslint, prettier, knip, size-limit)`
- [x] Root `eslint.config.js`: typescript-eslint `strictTypeChecked` + `stylisticTypeChecked` (projectService), react-hooks + jsx-a11y for `frontend/**`, jsdoc (`require-jsdoc` publicOnly, `require-param`, `require-returns`), limits: `max-lines 200` (`frontend/src/pages/**` 250), `max-lines-per-function 50`, `complexity 10`, `max-params 4`, `max-depth 3`, `no-console error`, `@typescript-eslint/no-explicit-any error`, `@typescript-eslint/consistent-type-assertions {assertionStyle:"never"}` (allow `as const`), ban `dangerouslySetInnerHTML` via `no-restricted-syntax`, `no-restricted-imports` for layer boundaries (CLAUDE.md §4). Tests: relax function length.
- [x] `.prettierrc` (printWidth 100), `knip.json` (workspace-aware), `frontend/.size-limit.json` (initial JS <= 150 KB gz).
- Acceptance: `npm run lint` -> 0 warnings.

### T-03 `ci: add GitHub Actions pipeline, Vercel configs and backend container`
- [x] `.github/workflows/ci.yml`: Node 22, `npm ci` -> lint -> typecheck -> knip -> coverage -> build -> size -> `npm audit --audit-level=high`; Playwright job after build (chromium only).
- [x] `frontend/vercel.json`: `outputDirectory: "dist"`, rewrites in order: `{ "source": "/api/(.*)", "destination": "https://roleready-web-api.vercel.app/api/$1" }`, then SPA fallback `{ "source": "/(.*)", "destination": "/index.html" }`; headers for `/(.*)` (all headers from SECURITY.md) and `/assets/(.*)` immutable cache. Vercel project Root Directory = `frontend` with "Include source files outside of the Root Directory" enabled so the workspace install works.
- [x] `backend/Dockerfile` (node:22-alpine multistage, repo-root build context: install workspaces -> build backend -> runtime with production deps of backend + shared, `USER node`, `EXPOSE 8787`, `HEALTHCHECK` /api/health, `CMD ["node","backend/dist/node.js"]`); review `.dockerignore` for the repo-root context.
- Acceptance: workflow valid; `docker build -f backend/Dockerfile .` succeeds (Docker is installed).

### T-04 `chore: deploy backend and frontend as separate Vercel projects`
- [x] GitHub remote `origin` already exists (private repo `roleready`). Do NOT change its visibility. Push `main` only.
- [x] Backend: `cd backend && npx vercel link --yes --project roleready-web-api`; add env vars from `backend/.env.local` with `npx vercel env add <NAME> production` (value via stdin; never echo); `npx vercel --prod --yes`; verify `<api-url>/api/health`.
- [x] Frontend: put the real API URL into `frontend/vercel.json`; `cd frontend && npx vercel link --yes --project roleready-web`; `npx vercel --prod --yes`; verify `/` and `/api/health` through the frontend origin.
- [x] Add the frontend production origin to backend `ALLOWED_ORIGINS` and redeploy the backend.
- [x] Record both URLs in README and `devDocs/STATE.md`. If any step fails -> Fallback F1.
- **Gate 0:** frontend URL serves the shell and `<frontend>/api/health` returns JSON via the rewrite.

---

## Phase 1 - Shared domain (pure, 100% covered)

### T-05 `feat(shared): add zod contracts and domain types`
- [x] `shared/schemas/{common,github,ai,profile,proof,receipt}.ts` exactly per IMPLEMENTATION §1, §3.2, §6. Export inferred types. Username/repo/url regexes with tests (valid, invalid, boundary: 39 chars, leading hyphen, double hyphen, unicode, `../`).

### T-06 `feat(knowledge): import and validate the curated knowledge base`
- [x] `shared/schemas/knowledge.ts`, `scripts/import-knowledge-seed.mjs` (reads `research/knowledge-seed/roleready_seed.json`, writes `shared/knowledge/**` per IMPLEMENTATION §2), `shared/knowledge/index.ts` typed loaders (sync for backend, dynamic per-role for frontend), `knowledge.test.ts` integrity suite.
- [x] Hand-complete per §2: role-specific `why` for every requirement, `mongodb` + `websockets`, phases per role, 3 tasks per skill, last-verified resources (`scripts/verify-resources.mjs`).

### T-07 `feat(knowledge): complete 16 project briefs with milestones and proof criteria`
- [x] Every industry project: 6 milestones with tasks + acceptance criteria, ≥ 4 `proofCriteria`, 2-3 stretch goals; practice projects ≥ 3 milestones, ≥ 2 proof criteria. Write like engineering tickets with concrete thresholds. Integrity tests extended.

### T-08 `feat(domain): add alias matcher for JD and resume text`
- [x] `shared/domain/skills/{normalize,match-aliases,match-jd}.ts` per §5. Tests: `Java` vs `JavaScript`, `Go` vs `Google`/`go-getter`, `Node.js`/`nodejs`/`node`, `C++`, `CI/CD`, `Postgres`→postgresql, must/mentioned emphasis by sentence, unmapped terms, empty/whitespace/12k-char inputs.

### T-09 `feat(domain): add data-driven evidence rule engine`
- [x] `shared/domain/detectors/{engine,manifests,globs,content-match,languages,readme,activity}.ts` per IMPLEMENTATION §3.3 - generic interpreter of `evidence-rules.json`, no skill-specific branches; every finding carries `ruleId`, `path`, optional `line`, `caveat`.
- [x] Fixtures `tests/fixtures/snapshots/*.ts` (express+pg+jest API, React site, Python RAG, empty repo, repo with empty test files, **backend/+frontend/ monorepo with nested manifests**, express+mongoose+socket.io+kafkajs service).
- [x] Tests per detector incl. malformed package.json (invalid JSON → no crash, note), huge path lists, empty tests ignored.

### T-10 `feat(domain): merge evidence and compute transparent priorities`
- [x] `shared/constants/weights.ts` (rationale comments), `shared/domain/evidence/merge.ts` (highest level per skill, keep citations, self/resume capped at claimed), `shared/domain/priority/compute.ts` + `reasons.ts`. Table-driven tests for every importance × emphasis × level combination (45 cases).

### T-11 `feat(domain): build prerequisite-ordered roadmap and project recommender`
- [x] `shared/domain/roadmap/{topo-sort,build-roadmap,group-phases,schedule}.ts`, `shared/domain/recommend/recommend-project.ts`. Tests: prerequisites always before dependents (property-style over all roles), single `next`, locked logic, overrides, cycle detection throws, tie-breaks deterministic.

### T-12 `feat(domain): add Proof Check evaluator with ownership and activity guards`
- [x] `shared/domain/proof/{guards,criteria,evaluate}.ts` and `shared/domain/receipt/codec.ts` (URI-encoded JSON in the fragment, zod on decode, size cap 4 KB). Tests: owner mismatch, fork, 70% threshold boundary (69/70/71), partial states, commit spread 1/2/3 days across timezones (UTC), tampered/oversize receipt.
- **Gate 1:** `npm run coverage` → shared/domain 100%. Lint clean.

---

## Phase 2 - Server (secure, tested)

### T-13 `feat(server): add env config, structured logger, AppError and security middleware`
- [x] `backend/src/config/env.ts` (zod; derives `features: {github, ai, tracing}`), `backend/src/lib/{logger,app-error,hash,lru-cache,rate-limiter}.ts`, `backend/src/middleware/{request-id,security-headers,origin-check,body-limit,rate-limit,error-handler}.ts` (use Hono built-ins `secureHeaders`, `csrf`, `bodyLimit` where they fit; rate limiter = token bucket per IP with LRU capacity 5,000; IP from `x-forwarded-for` first hop on Vercel, else socket).
- [x] Tests via `app.request()`: headers present, bad origin → 403, wrong content-type → 415, oversize → 413, rate limit → 429 with `Retry-After`, unknown error → 500 without stack, requestId echoed.

### T-14 `feat(server): add GitHub adapter with batched GraphQL snapshots and REST trees`
- [x] `backend/src/adapters/github/{http,graphql-client,rest-client,queries,map-snapshot}.ts` per §3.1 (timeouts, single retry on 5xx, error mapping, caps). Without `GITHUB_TOKEN`: GraphQL unavailable → use REST fallback path (repos list + contents for README/package.json + tree) limited to 5 repos and set `partial: true` with note.
- [x] MSW tests: happy path, 404 user, 403 rate limit (reset time surfaced), 502 then success (retry), timeout, truncated tree, missing README, binary/oversize blobs.

### T-15 `feat(api): add repo listing, profile analysis and proof endpoints`
- [x] `backend/src/services/{list-repos,analyze-profile,check-proof}.ts` (cache by `owner/name@pushedAt`; auto-select per §3.4), `backend/src/routes/github.ts`. SSRF-safe `demoUrl` HEAD check in `backend/src/lib/safe-head.ts` (https only, `dns.lookup` all addresses, block private/loopback/link-local/CGNAT ranges, 5 s, ≤ 2 redirects re-validated).
- [x] Route tests: validation errors, guards → 422, cached second call makes 0 adapter calls, SSRF cases (127.0.0.1, 10.x, 169.254.x, ::1, http://).
- **Gate 2:** all server tests green; deployed `/api/github/repos` works for a real public user (if token set).

---

## Phase 3 - AI orchestration & observability

### T-16 `feat(ai): add guarded Gemini orchestrator with schema validation and fallbacks`
- [x] `backend/src/adapters/llm/{gemini-client,gemini-pool}.ts` (interface `LlmClient { generateJson(opts): Promise<{text, usage, model, keyIndex}> }`; key pool + model chain per AI_ORCHESTRATION step 4), `backend/src/ai/{orchestrator,budget,grounding}.ts`, `backend/src/ai/prompts/{jd-extract.v1,briefing.v1}.ts` copied verbatim from docs/PROMPTS.md, per AI_ORCHESTRATION.md.
- [x] Tests with fake client: every outcome listed in AI_ORCHESTRATION §Evaluation.

### T-17 `feat(observability): trace AI calls to Langfuse behind a tracer interface`
- [~] `backend/src/observability/{tracer,noop-tracer,langfuse-tracer}.ts`; install `@langfuse/tracing @langfuse/otel @opentelemetry/sdk-trace-node` (verify exact setup in installed types/README); lazy import; `forceFlush` before response; tests assert noop when keys absent and that no raw text goes into metadata.

### T-18 `feat(api): add JD extraction and briefing endpoints`
- [x] `backend/src/services/{extract-jd,write-briefing}.ts`, `backend/src/routes/ai.ts`; template briefing generator in `shared/domain/briefing/template.ts` (pure, tested). Merge AI + keyword results (keyword wins ties).
- [x] `backend/src/ai/__eval__/jd-cases.ts` (12 original JDs) + `scripts/eval-ai.mjs`.
### T-18B `feat(ai): bring-your-own-key providers (Gemini, OpenAI, Claude, Groq, OpenRouter, local Ollama)`
- [x] `shared/schemas/byok.ts` (providers, model/key validation, header names), `backend/src/modules/ai/llm/{http-transports,providers}.ts` (OpenAI-compatible + Anthropic transports, fixed endpoint allowlist, Ollama only off production with a 90 s budget), BYOK headers on `/api/ai/*`, eval runnable on any provider. Tests: transports via MSW, guards, routes. Settings UI ships with the dashboard (T-24).

- **Gate 3:** all AI tests green; with no key the endpoints return `mode:"keyword"/"template"`.

---

## Phase 4 - Frontend foundation (premium + accessible)

### T-19 `feat(ui): add design tokens, typography, themes and motion primitives`
- [x] `frontend/src/styles/{tokens.css,globals.css}`, Tailwind v4 `@theme` mapping to tokens, Fraunces import (latin subset only), `frontend/src/styles/motion.ts`, theme toggle hook, `tokens.test.ts` contrast test (implement WCAG relative luminance).

### T-20 `feat(ui): add accessible component library`
- [x] `frontend/src/components/ui/`: Button (variants primary/secondary/ghost, loading state), Field (label, hint, error wiring), Select, TextArea, Card, StatusPill, EvidenceChip, Badge, Dialog/Drawer (Radix), Tabs (Radix), Skeleton, EmptyState, Alert, VisuallyHidden, SkipLink. Each with header comment + axe test.

### T-21 `feat(app): add app shell, routing, route focus and error boundary`
- [x] `frontend/src/app/{App,router,Layout,ErrorBoundary,use-route-focus}.tsx`, lazy routes, header/nav/footer (privacy + disclaimer). **Error pages** in `frontend/src/pages/errors/`: `NotFound` (404, suggests routes + search of skills/projects), `ServerError` (500 / boundary fallback with requestId + retry), `RateLimited` (429 with reset time), `Offline` (navigator.onLine + retry), `SessionExpired` (401 → sign-in or continue as guest), `ChunkLoadError` (stale deploy → reload). Global handlers: `window.onerror`/`unhandledrejection` → show toast + keep app usable, never log to console in production. Lazy-route import failures retried once, then ChunkLoadError page. `frontend/src/lib/api-client.ts` (typed, zod-parsed responses, `AbortController`, maps error codes to friendly messages), `frontend/src/store/profile-store.ts` (zustand persist, versioned zod schema, migration, reset, export JSON).
- **Gate 4:** shell deployed; axe clean in both themes; 320 px OK.

---

## Phase 5 - Features (the product)

- [x] Loading system per DESIGN.md §Loading & waiting: branded shell + critical CSS in `frontend/index.html`, `RouteProgress` (150 ms delay, stepped bar), `useDelayedFlag`, prefetch-on-hover for lazy routes, `StageProgress` component, `SlowRequestNotice` (Cancel / Continue with partial), optimistic save indicator. Tests: no full-page spinner exists (grep test), skeleton → content without layout shift, slow-request actions appear after 6 s (fake timers).

- [x] Demo assets per docs/DEMO.md: `samples/resume-sample.md` → `scripts/make-sample-resume.mjs` (pdf-lib, devDep) → `samples/resume-sample.pdf` (< 50 KB); `samples/jd-backend-intern.txt`; `scripts/snapshot-demo.mjs` runs the real analyser on `prasadbhalerao1` and writes `shared/data/demo-profile.ts` (6 repos, dated). Verify DEMO.md acceptance table against live analysis; fix detectors where it fails.

### T-22 `feat(onboarding): landing with role + GitHub entry and demo profile`
- [x] `frontend/src/pages/Landing.tsx` + `frontend/src/features/landing/*` (one component per section: Hero, HeroEvidenceDemo, SourcesSection, EvidenceLadder, RoadmapPreview, ProofDemo, HonestyStrip, FinalCta) exactly per DESIGN.md §Landing; micro-interactions per §Micro-interaction catalogue. Tests: axe, reduced-motion shows final states, demo pause control, slider keyboard. "Explore a demo profile" loads `shared/data/demo-profile.ts` into the store and navigates to dashboard.

### T-23 `feat(analysis): repo picker, optional context and live analysis sequence`
- [x] `frontend/src/pages/Analyze.tsx`, `frontend/src/features/analysis/*`: repo list fetch, toggles (max 10), resume upload (pdf.js dynamic import, magic bytes, size, scanned-PDF fallback, paste box, confirm checkboxes), JD textarea → `/api/ai/jd` with unmapped terms shown, skills combobox, 3-stage progress driven by real API progress (analyze endpoint streams stage events via NDJSON: `{stage, done, total}`) with `aria-live`; errors (user not found, rate limited with reset time, partial analysis note).

### T-24 `feat(dashboard): next action, evidence summary, gaps, project and briefing`
- [x] **Evidence Map** (signature interaction, DESIGN.md §Signature): `frontend/src/features/evidence/EvidenceMap.tsx` (SVG, keyboard buttons, live region, table toggle) + tests (keyboard, axe, table equivalence).
- [x] `frontend/src/pages/Dashboard.tsx` + `frontend/src/features/{evidence,briefing}/*`: counts by level (no %), top gaps with reasons, recommended project card ("because…"), briefing panel (`/api/ai/briefing`, labelled mode, citations rendered as chips), repo cards with activity facts, reset + export.

### T-25 `feat(roadmap): role roadmaps and personalised path on one spine canvas`
- [x] Per IMPLEMENTATION §9: `frontend/src/pages/{Roadmap,RoleRoadmap}.tsx` (lazy), `frontend/src/features/roadmap/{layout.ts,SpineMap,TimelineView,ListView,DetailPanel,LensToggle,PathLine,RoadmapToolbar}.tsx`. Public `/roadmaps/:roleId(/:skillId)` (generic lens, no sign-in) and `/roadmap` (personal lens, toggle to generic). Opening + lens animations per §9 (≤ 300 ms steps, viewport-only, reduced-motion final state). Tests: layout determinism and no overlaps (property test over all roles), keyboard navigation, focus return, axe on all views, lens switch keeps node positions.

### T-26 `feat(projects): project catalogue and workspace with milestones`
- [x] `frontend/src/pages/{Projects,ProjectWorkspace}.tsx` + `frontend/src/features/projects/*`: cards, recommended badge, brief, milestones (sequential unlock, persisted), acceptance criteria section separate from milestones, stretch goals.

### T-27 `feat(proof): Proof Check flow that upgrades evidence and re-ranks the roadmap`
- [x] `frontend/src/features/proof/*`: form (repo URL prefilled `https://github.com/<username>/`, demo URL), call `/api/github/proof`, per-criterion results with citation chips, guard banners, summary "N of M signals found", store update → roadmap/dashboard re-rank, success announcement.

### T-28 `feat(receipt): shareable Proof Receipt`
- [x] `frontend/src/pages/Receipt.tsx` + "Share receipt" button (copies link; Web Share API when available). Read-only view, disclaimer, check date, invalid/tampered link → friendly error.
- **Gate 5:** full demo path works on the deployed URL (demo profile and a real username).

---

## Phase 5B - Accounts & server persistence (only after Gate 5; guest mode must keep working)

### T-36 `feat(db): add Postgres schema, migrations and repositories`
- [~] (Superseded: product is guest-only with no login pages by owner decision; progress stays in the browser. See DECISIONS.) `backend/src/db/{client,schema}.ts`, `drizzle.config.ts`, migration generated by drizzle-kit and applied to the Neon DB (`DATABASE_URL` from .env.local), repositories in `backend/src/db/repositories/*` (every function takes `userId`). Tests run against a mocked repository interface (unit) and, if `DATABASE_URL_TEST` is set, against a Neon branch.

### T-37 `feat(auth): add Sign in with GitHub (GitHub App, PKCE) and revocable sessions`
- [~] (Superseded: product is guest-only with no login pages by owner decision; progress stays in the browser. See DECISIONS.) Per IMPLEMENTATION §8 and D-030..D-033: `backend/src/lib/{session-token,signed-cookie}.ts`, `backend/src/middleware/session.ts`, `backend/src/adapters/github/oauth-client.ts`, `backend/src/services/auth/*`, `backend/src/routes/auth.ts`, `DELETE /api/account`. Tests (GitHub mocked with MSW): happy path, bad/missing/reused state, PKCE verifier mismatch, GitHub error responses, open-redirect attempts, cookie attributes, logout revokes, account deletion cascades, cross-origin POST with cookie → 403.

### T-38 `feat(profile): sync progress to the account with conflict-safe saves`
- [~] (Superseded: product is guest-only with no login pages by owner decision; progress stays in the browser. See DECISIONS.) `backend/src/routes/profile.ts`, proof-check history insert + list, `frontend/src/features/account/*` (Sign in with GitHub button, avatar menu, login page with errors), `frontend/src/store/sync.ts` (import guest data, debounced save, 409 dialog). Tests: two-user authorisation, version conflict, guest import never overwrites, history append-only.
- **Gate 5B:** sign in with GitHub on production → complete a milestone → sign in from a fresh browser → progress present; guest demo still works logged-out.

---

## Phase 6 - Reliability, accessibility & performance verification

### T-29 `test(e2e): cover demo, onboarding, keyboard-only and mobile flows with axe`
- [~] (D-054 fallback: full-router journey tests in jsdom with axe, plus live smoke) `playwright.config.ts` (webServer = `npm run build && npm start`, API mocked via `page.route` with fixtures), `tests/e2e/*.spec.ts` (4 flows per TESTING.md, axe each page both themes).

### T-30 `test(smoke): add live deployment smoke and Lighthouse CI config`
- [x] `scripts/smoke.mjs` (checks + timings, exit code), `lighthouserc.json` (mobile+desktop, assertions per TESTING.md), run against production; fix anything below target before continuing.

### T-30B `test(live): presenter-account acceptance and any-account robustness on production`
- [x] **Any-account robustness** (`scripts/smoke-accounts.mjs`, `npm run smoke:accounts -- <url>`; 8/8 on production 2026-12-08, budget 15 s per cold analysis): analyse a fixed list of diverse
  public accounts across all three roles - the presenter, a prolific backend/JS author, a prolific ML/Python researcher, an
  account with only forks, a brand-new account with zero repos, and an organisation login (must return a clear "organisations
  are not supported yet" state). Assert: no 5xx, valid schema, every evidence item has ruleId + path, a recommendation or a
  clear empty state, < 6 s. Pick the concrete logins by checking them live with the API first; record the list in DEMO.md.
- [x] No code path may special-case a username, repo name or role output (architecture test greps `shared/` and `backend/src` for the presenter's login and repo names).
- [~] (2026-12-09: Proof Check run live via POST /api/github/proof for both repos; guest mode has no signed-in profile (D-065), so no presenter spec; detector gap fixed: 16 criteria now accept every library their skill's rules accept) Per docs/DEMO.md §Live demo: `tests/live/presenter-account.spec.ts` + `npm run smoke:presenter -- <url>`; store last analysis in the signed-in profile; verify Proof Check results for `interviewAI` and `High_Throughput_System`; fix any detector gaps found. Run after every production deploy from Gate 5 onward.

### T-31 `perf: verify bundle budgets, lazy chunks and caching headers`
- [x] Run `npm run size`, inspect `dist/assets`; confirm graph and pdf.js are separate chunks; fix regressions. (2026-12-08: 91.3 kB gzip initial JS; pdf.js and OCR lazy; React Flow removed; zod off the landing, D-062.)
- **Gate 6:** Lighthouse A11y 100 & BP 100 on prod, axe 0, E2E green, smoke green.

---

## Phase 7 - Documentation & submission readiness

### T-31B `feat(seo): crawlable pages, llms.txt, sitemap and structured data`
- [x] (e849f78; verified live 2026-12-09: 24 sitemap URLs, project pages serve their own <h1>) Build-time prerender of public routes (`/`, `/roadmaps/:roleId`, `/roadmaps/:roleId/:skillId`, `/projects`, `/projects/:id`, `/how-it-works`) to static HTML (`frontend/scripts/prerender.mjs` using `react-dom/server` `renderToString` + shared data; client hydrates) so crawlers and AI agents read real content without JS.
- [x] `frontend/public/robots.txt`, generated `sitemap.xml`, `llms.txt` (product summary, how it works, links to public pages and docs) and `llms-full.txt` (projects, skills, methodology), per-route `<title>`/meta description/canonical/Open Graph/Twitter tags (`frontend/src/app/seo.ts`), JSON-LD `WebApplication` + `Course`-like `ItemList` for projects. Private routes (`/dashboard`, `/roadmap`, `/receipt`) get `noindex`.
- [~] (landing covered by entry-server.test.tsx; other routes verified live, no per-route unit test) Tests: prerendered HTML contains h1 + description per route; sitemap lists only public routes; Lighthouse SEO 100.

### T-32 `docs: complete README with required sections and measured quality results`
- [x] README sections (exact order; "Assumptions and limitations" is "Design principles" by owner request): Title + one-line pitch + **Live link**; Chosen vertical; Problem identified; Target audience & persona; Proposed solution; Approach and logic (workflows, decision rules, formula, evidence ladder, Proof Check, mermaid diagram link); How AI is used responsibly; Technology stack (table with why); How it works (features + 2-minute demo path + sample inputs/outputs); Security / Efficiency / Accessibility / Testing summaries (link docs, numbers only from EVALUATION_EVIDENCE); Running locally; Deployment (Vercel + Docker); Assumptions and limitations; Project structure; Documentation index; License (MIT) + `THIRD_PARTY_NOTICES.md`.
- [x] README opens with a 10-line **Engineering highlights** block (each line = a fact + link to the file/test/doc proving it) and a **Reviewer's path** ("read these 8 files to understand the system": domain engine, Proof Check, GitHub adapter, AI orchestrator, auth service, Evidence Map, a route test, the CI workflow).
- [x] Fill `docs/EVALUATION_EVIDENCE.md` with real measured values and dates. Update PROBLEM_ALIGNMENT file paths to actual paths.
- [x] Verify (2026-12-08: only main, 3.6 MB, 0 secret matches in history): `git branch -a` → only main; `git count-objects -vH` < 10 MB; no secrets (`git log -p | grep -iE "AIza|ghp_|github_pat_|sk-lf-"` empty).

---

## Phase 8 - Fine-tuning pass (only after Gate 6; no new features)

### T-33 `refactor: polish pass across UI copy, empty/error states and micro-interactions`
- [~] (2026-12-08: 320 px checked on production, no horizontal overflow; nav scrollbar hidden, wrapped role switch uses a rounded rectangle, username placeholder shortened) Review every screen against DESIGN.md at 320 / 768 / 1280 px in both themes (Playwright screenshots into `test-results/`, not committed); tighten copy (short, human, specific); ensure every empty state has a sample-data action; signature analysis animation done; reduced-motion verified.

### T-34 `refactor: code-quality audit - file sizes, docs headers, dead code`
- [x] Script check (`scripts/check-headers.mjs`, run in CI and `npm run verify`; 194 files, 0 violations on 2026-12-08): every source file starts with the §5A header containing `@file`, `Owns:`, `Does not:`, `Why:`; no file > limits, `knip` clean, no TODO/console. Split any oversized file. Re-run `npm run verify`.

### T-35 `chore: final verification and redeploy`
- [x] Full gate (TASKS Gate 6 + Phase 7 checks), redeploy prod, smoke, update EVALUATION_EVIDENCE dates, update `devDocs/STATE.md` with "READY FOR SUBMISSION" and the live URL.
- [x] Write the final handover report in STATE.md: features (IMPLEMENTED / TESTED / VERIFIED IN PRODUCTION / BLOCKED), exact test counts from tool output, Lighthouse + axe results with URLs, repo sizes, commit list, remaining blockers, start commands.
- [x] Leave the repo **private**. Add a line to STATE.md: "Owner action: `gh repo edit --visibility public --accept-visibility-change-consequences` before submitting."

---

## Fallbacks (use instead of stalling; log in DECISIONS.md)

- **F1 Vercel deploy of a workspace fails:** (a) if the backend function cannot resolve `@roleready/shared`, confirm esbuild bundles it (no `external`); (b) if Vercel cannot install from a subfolder, set the project Root Directory and enable "Include source files outside of the Root Directory" (Vercel dashboard/API); (c) last resort: deploy from repo root with `vercel.json` `functions` pointing at `backend/api/index.js`. Never switch to paid hosting. Record the outcome in DECISIONS.md and STATE.md.
- **F2 No GITHUB_TOKEN:** REST fallback path (T-14), demo profile still full; note on UI.
- **F3 No GEMINI_API_KEY:** keyword + template modes; all features still work.
- **F4 Langfuse API differs from docs:** implement against installed types; if blocked > 20 min, keep NoopTracer + structured logs, record decision.
- **F5 React Flow layout trouble:** ship list view + a simple SVG layered graph; never leave the roadmap broken.
- **F6 pdf.js worker/CSP issue:** use `pdfjs-dist/legacy` with worker via `new URL(..., import.meta.url)`; if still broken, paste-text only with an honest note.
- **F7 Test flake in E2E:** fix the cause (await visible states); never skip or delete a test to go green.
