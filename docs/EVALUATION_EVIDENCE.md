# Evaluation evidence

Every row points to real code, real tests and real measurements. Status values: NOT STARTED · IMPLEMENTED ·
TESTED · VERIFIED IN PRODUCTION · BLOCKED. A row moves to VERIFIED only with a dated measurement or live check.

## Category → evidence

| Area | Requirement | Implementation | Verification | Status |
|---|---|---|---|---|
| Problem alignment | GitHub code as primary evidence, every finding cited | `backend/src/modules/github/*`, `shared/domain/detectors/engine.ts`, `shared/knowledge/evidence-rules.json` | `shared/domain/detectors/detectors.test.ts`, `backend/src/modules/github/github.routes.test.ts`, live smoke | VERIFIED IN PRODUCTION |
| Problem alignment | Claims (resume, "I know this") never count as code evidence | `shared/domain/evidence/merge.ts`, `frontend/src/store/profile-transforms.ts` | `frontend/src/features/profile/derive.test.ts` | TESTED |
| Problem alignment | Resume from PDF or image, read on the device, structured with quotes | `frontend/src/features/analysis/read-resume.ts`, `frontend/src/features/resume/*` | `structure-resume.test.ts`, `features.test.tsx` | TESTED |
| Problem alignment | JD-specific priorities, unmapped terms shown, quotes grounded | `shared/domain/skills/match-jd.ts`, `backend/src/modules/ai/*` | `match.test.ts`, `orchestrator.test.ts`, `npm run eval:ai` | VERIFIED IN PRODUCTION |
| Problem alignment | Prerequisite-ordered roadmap with reasons and weekly plan | `shared/domain/roadmap/*`, `shared/domain/priority/*`, `frontend/src/features/roadmap/*` | `roadmap.test.ts`, `priority.test.ts`, page tests | TESTED |
| Problem alignment | Project recommendation + Proof Check closes the loop, receipt | `shared/domain/recommend/*`, `shared/domain/proof/*`, `backend/src/modules/proof/*`, `shared/domain/receipt/codec.ts` | `proof.test.ts`, `pages.test.tsx` (Proof Check + receipt) | TESTED |
| Code quality | Layered, one-way dependencies; feature modules | `shared/` → `backend/src/modules/*` + `backend/src/platform/*`; `frontend/src/{app,pages,features,components,store,lib}` | ESLint `no-restricted-imports` boundaries | TESTED |
| Code quality | Size/complexity limits, documented exports, file headers | `eslint.config.js` (D-050) | `npm run lint` (0 warnings) | TESTED |
| Code quality | No dead code or unused dependencies | `knip.json` | `npm run knip` | TESTED |
| Security | Strict validation at every boundary (shared zod schemas) | `shared/schemas/*` | route negative tests, live smoke (400 on invalid input) | VERIFIED IN PRODUCTION |
| Security | Origin check, JSON-only bodies, body limits, rate limits, CSP and headers | `backend/src/platform/middleware/*`, `frontend/vercel.json` | `platform.test.ts`, live smoke (403, 415, headers) | VERIFIED IN PRODUCTION |
| Security | SSRF-safe demo URL check | `backend/src/platform/lib/safe-head.ts` | `platform.test.ts` | TESTED |
| Security | Prompt-injection resistance, grounding, labelled fallbacks | `shared/domain/skills/match-jd.ts` (injection filter), `backend/src/modules/ai/orchestrator.ts` | `orchestrator.test.ts`, AI eval injection cases | TESTED |
| Security | BYOK keys never stored or logged; tab-only storage in the browser | `backend/src/modules/ai/llm/*`, `frontend/src/store/settings-store.ts` | `byok.test.ts`, `api-client.test.ts` | TESTED |
| Security | Resume never uploaded; OCR engine self-hosted | `read-resume.ts`, `frontend/scripts/copy-ocr-assets.mjs`, CSP `connect-src 'self'` | code review, CSP header in smoke | TESTED |
| Efficiency | Parallel batched GitHub fetch, cached snapshots | `backend/src/modules/github/adapter/github-client.ts` (D-046), `platform/lib/lru-cache.ts` | `github-client.test.ts`, measurements below | VERIFIED IN PRODUCTION |
| Efficiency | Lazy routes, lazy knowledge chunks, lazy pdf.js/OCR | `frontend/src/app/App.tsx`, `shared/knowledge/index.ts`, `read-resume.ts` | `npm run size` | TESTED |
| Testing | Domain, API, components, pages (journeys + failure states), AI eval, live smoke | see TESTING.md | `npm run coverage`, `npm run eval:ai`, `npm run smoke` | VERIFIED IN PRODUCTION |
| Accessibility | axe 0 violations on every page and component | `frontend/src/test/axe.ts` used by component and page tests | test output | TESTED |
| Accessibility | Keyboard paths: drawers, dialogs, tabs, Evidence Map arrows, focus return, skip link | `components/ui/Overlay.tsx`, `features/evidence/*` | `Overlay.test.tsx`, `pages.test.tsx` | TESTED |
| Accessibility | Responsive to 320 px without horizontal scroll, reduced motion, AA contrast both themes | `styles/*`, `app/Layout.tsx` | `tokens.test.ts` (contrast), iframe 375 px check in Chrome | TESTED |
| Problem alignment | SEO and agent-readable docs | `frontend/index.html` (meta, OG, JSON-LD), `frontend/public/{robots.txt,sitemap.xml,llms.txt}` | live smoke, Lighthouse SEO | IMPLEMENTED |
| Deployment | Live URL, health, API index | `frontend/vercel.json`, `backend/vercel.json` | `npm run smoke` | VERIFIED IN PRODUCTION |

## Measurements (fill only from real runs)

| Metric | Result | Command | Environment | Date |
|---|---|---|---|---|
| Tests (total / passed / failed / skipped) | 564 / 564 / 0 / 0 across 39 files (shared, backend, frontend projects) | `npm run coverage` (inside `npm run verify`) | local, Node 22.23.4 | 2026-12-08 |
| Coverage global (statements / branches / functions / lines) | 96.97% / 90.42% / 96.49% / 97.62%; `shared/domain/**` held at 100% lines/functions/statements, ≥ 95% branches by enforced thresholds. Supersedes earlier same-day readings (96.3/90.2/95.5/97.0, 96.91/90.39/96.3/97.6 and 97.08/90.46/96.49/97.69) taken at older commits | `npm run coverage` | local, Node 22.23.4 | 2026-12-08 |
| User journeys (full router, jsdom, D-054) | demo → dashboard → skill → roadmap → project → Proof Check → receipt; analysis stream; every failure state: all pass | `npm run coverage` | local | 2026-12-08 |
| axe violations | 0 on every page and component test (light); Lighthouse accessibility 100 on production | `expectAccessible`, Lighthouse | local + production | 2026-12-08 |
| PageSpeed Insights mobile Perf / A11y / BP / SEO | 100 / 100 / 100 / 100 (FCP 0.9 s, LCP 0.9 s, TBT 0 ms, CLS 0.004); screenshot `docs/screenshots/pagespeed-mobile.jpg` | https://pagespeed.web.dev (Lighthouse run by Google) | https://roleready-web.vercel.app | 2026-12-08 |
| PageSpeed Insights desktop Perf / A11y / BP / SEO | 100 / 100 / 100 / 100 (FCP 0.3 s, LCP 0.3 s, TBT 10 ms, CLS 0.002); screenshot `docs/screenshots/pagespeed-desktop.jpg` | https://pagespeed.web.dev | https://roleready-web.vercel.app | 2026-12-08 |
| PageSpeed Insights Agentic Browsing | 4 / 4 (was 2 / 4: llms.txt had no Markdown links and `/.well-known/ard.json` returned HTML; fixed in D-063). Mobile still 100 / 100 / 100 / 100, FCP and LCP 0.9 s, after the zod and font changes (D-062) | https://pagespeed.web.dev | https://roleready-web.vercel.app | 2026-12-08 |
| Any-account robustness | 8 / 8: prasadbhalerao1 (backend) 147 cited findings 8.6 s; Aayush-Deshpande (AI) 146, 7.2 s; Laukikrathod2007 (backend) 161, 4.3 s; torvalds (backend) 23, 6.6 s; karpathy (ML) 97, 6.2 s; karpathy (AI) 101, 1.9 s; `github` org 422 GITHUB_ORG_NOT_SUPPORTED; unknown user 404 GITHUB_USER_NOT_FOUND | `npm run smoke:accounts` | https://roleready-web.vercel.app | 2026-12-08 |
| Live Proof Check on the presenter repos (no demo URL given) | `interviewAI` vs API Rate Limiter: 2 found, 1 partial, 7 missing (6 s). `High_Throughput_System` vs Background Job Service: 2 found, 8 missing (3 s); "Queue library used" was missing although the repo uses kafkajs, because the criterion listed 5 of the 10 libraries its rule accepts. 16 criteria had this gap; fixed with an integrity test | `POST /api/github/proof` | https://roleready-web.vercel.app | 2026-12-09 |
| Cold end-to-end run in a fresh headless browser (prasadbhalerao1, Backend Developer) | Repo list 15.1 s (cold function), analysis of 10 repos 5.7 s; 15 of 23 skills proven by code, 2 mentioned, 6 not found; next action SQL fundamentals. Screenshots in `docs/screenshots/` are from this run | Playwright, production UI | https://roleready-web.vercel.app | 2026-12-08 |
| Langfuse tracing | Production `jd-extract.v1` call appears as a GENERATION trace in Langfuse Cloud; `/api/health` reports `tracing: true`; legacy ingestion API returned 410, fixed by OTLP (D-064) | Langfuse UI, `vercel logs` | https://roleready-web.vercel.app | 2026-12-08 |
| Local Lighthouse CLI mobile / desktop Performance | 96 / 99 (A11y, BP, SEO 100 on both); the gap to PageSpeed is server response time from a home connection in India under simulated throttling | `npm run lighthouse` | https://roleready-web.vercel.app | 2026-12-08 |
| Initial JS (gzip) | 91.58 kB (budget 150 kB); pdf.js, OCR and demo data load on demand. Was 119.13 kB before D-062 removed zod from the landing | `npm run size` | build | 2026-12-08 |
| Live smoke | 10 / 10 checks pass (pages, deep links, headers, robots/sitemap/llms.txt, health, 400/403/404/415 contracts, real repo listing); health 0.7 s, repos 1.4 s | `npm run smoke` | production URL | 2026-12-08 |
| `npm audit` high/critical | - | `npm audit --audit-level=high` | local | - |
| AI JD extraction precision / recall (keyword vs +AI) | keyword-only 95.7% / 95.7%; keyword+AI 95.8% / 100% (12 labelled JDs incl. 2 prompt-injection cases) | `npm run eval:ai` | local, gemini-3.5-flash-lite | 2026-12-08 |
| GitHub snapshot load, 10 repos (presenter account) | 3.1 s warm / 8.5 s cold (parallel plan, D-046); single-batch plan measured 12 s | live probe script against api.github.com | local, server token | 2026-12-08 |
| Repo size: tracked files / `.git` pack | - | `git ls-files -z \| xargs -0 du -cb \| tail -1`, `git count-objects -vH` | local | - |

## Live end-to-end on real public profiles (production API + shared engine, no fixtures)

| Account / role | Repos analysed | Evidence items | Skills at implementation | Next skill | Recommended project | Time |
|---|---|---|---|---|---|---|
| prasadbhalerao1 / Backend | 6 | 98 | 16 | Programming fundamentals | be-background-jobs | 6.1 s |
| octocat / Backend | 6 | 5 | 1 | Command line and Linux | be-notes-api | 2.2 s |
| karpathy / AI Engineer | 6 | 82 | 8 | Programming fundamentals | ai-citation-rag | 4.9 s |
| torvalds / Backend | 6 | 21 | 3 | Programming fundamentals | be-notes-api | 5.4 s |

Same sample resume for all four: matched claims `python, deep-learning, docker, postgresql, retrieval-rag` (counted as claimed only).
Production JD extraction (Gemini): mode `ai`, 11 keyword requirements plus 1 AI-added grounded requirement, unmapped `kafka, kubernetes, fastify`.
Local BYOK with Ollama `qwen2.5:7b-instruct`: reply failed grounding checks, labelled keyword fallback returned (by design). Measured 2026-12-08.

## Evidence-engine audit (2026-12-08, D-066, D-067)

Measured on production after the fixes in commits 4a73754, 9301868, 102eeb3, d61c40f and acd7d67:

| Check | Before | After |
|---|---|---|
| Proof Check `be-url-shortener` on `prasadbhalerao1/e-commerse-Nexus`, criterion `auth` | found from `bcryptjs` in package.json only | first partial ("listed, no source file read uses it"); after path-hint sampling found, citing `backend/src/core/security/bcrypt.js` |
| Comment-line false positive | `websocket-code` matched `// Initialize socket.io connection handlers` (server.js:19) | not reported |
| Demo profile next action (backend, 8 repos) | "Programming fundamentals", with SQL/PostgreSQL locked behind it | SQL and PostgreSQL unlocked; fundamentals implied by built JavaScript, level unchanged |
| AI briefing with grouped citations `[E:a, E:b]` | ids skipped grounding, raw markers shown on the dashboard | split and grounded; an invented id in a group is rejected |
| Live smoke | 10/10 | 10/10 (one transient 9/10 immediately after the alias switch, 10/10 on re-run) |
| Any-account robustness | 8/8 | 8/8 warm (1.4-4.8 s per account); first cold run 6/8, two accounts took 22.7 s and 24.1 s against a 20 s budget |
| JD with an embedded "ignore previous instructions" line, through the UI | - | no effect on levels; 8 requirements matched |

## Manual checks

| Check | Result | Date |
|---|---|---|
| Keyboard-only run of the demo path | - | - |
| 320-375 px width, no horizontal scroll (every route, 375 px iframe in Chrome) | pass after clipping decorative hero overflow | 2026-12-08 |
| 200% zoom | - | - |
| NVDA spot check (onboarding, Proof Check) | - | - |
| Design review (DESIGN.md §Review) on every route, both themes | - | - |
