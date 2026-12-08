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
| Tests (total / passed / failed / skipped) | - | `npm run test` | local | - |
| Coverage global / `shared/domain` | - | `npm run coverage` | local | - |
| E2E flows | - | `npm run test:e2e` | local prod build | - |
| axe violations (light / dark) | - | axe suites | local + prod | - |
| Lighthouse mobile Perf / A11y / BP / SEO | - | `npm run lighthouse -- <url>` | production URL | - |
| Lighthouse desktop Perf / A11y / BP / SEO | - | same, desktop preset | production URL | - |
| LCP / CLS / TBT (mobile) | - | Lighthouse | production URL | - |
| Initial JS (gzip) | - | `npm run size` | build | - |
| API p95 warm (health, analyze cached) | - | `npm run smoke -- <url>` | production URL | - |
| `npm audit` high/critical | - | `npm audit --audit-level=high` | local | - |
| AI JD extraction precision / recall (keyword vs +AI) | keyword-only 95.7% / 95.7%; keyword+AI 95.8% / 100% (12 labelled JDs incl. 2 prompt-injection cases) | `npm run eval:ai` | local, gemini-3.5-flash-lite | 2026-12-08 |
| GitHub snapshot load, 10 repos (presenter account) | 3.1 s warm / 8.5 s cold (parallel plan, D-046); single-batch plan measured 12 s | live probe script against api.github.com | local, server token | 2026-12-08 |
| Repo size: tracked files / `.git` pack | - | `git ls-files -z \| xargs -0 du -cb \| tail -1`, `git count-objects -vH` | local | - |

## Manual checks

| Check | Result | Date |
|---|---|---|
| Keyboard-only run of the demo path | - | - |
| 320 px width, no horizontal scroll | - | - |
| 200% zoom | - | - |
| NVDA spot check (onboarding, Proof Check) | - | - |
| Design review (DESIGN.md §Review) on every route, both themes | - | - |
