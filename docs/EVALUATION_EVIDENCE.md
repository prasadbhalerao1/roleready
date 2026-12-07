# Evaluation evidence

Every row points to real code, real tests and real measurements. Status values: NOT STARTED · IMPLEMENTED ·
TESTED · VERIFIED IN PRODUCTION · BLOCKED. A row moves to VERIFIED only with a dated measurement or live check.

## Category → evidence

| Area | Requirement | Implementation | Verification | Status |
|---|---|---|---|---|
| Problem alignment | GitHub code as primary evidence | `backend/src/services/analyze-profile.ts`, `shared/domain/detectors/` | detector tests, E2E flow 2 | NOT STARTED |
| Problem alignment | Claims vs evidence separated | `shared/domain/evidence/merge.ts` | `merge.test.ts` | NOT STARTED |
| Problem alignment | JD-specific priorities, unmapped terms shown | `shared/domain/skills/match-jd.ts`, `backend/src/services/extract-jd.ts` | matcher + service tests, AI eval | NOT STARTED |
| Problem alignment | Prerequisite-ordered roadmap with reasons | `shared/domain/roadmap/`, `shared/domain/priority/` | roadmap property tests | NOT STARTED |
| Problem alignment | Project recommendation + Proof Check closes the loop | `shared/domain/recommend/`, `shared/domain/proof/` | proof tests, E2E flow 1 | NOT STARTED |
| Code quality | Layered, one-way dependencies | `shared/` · `backend/src/` · `frontend/src/` (ARCHITECTURE.md) | `tests/architecture.test.ts` | NOT STARTED |
| Code quality | Size/complexity limits, documented exports | `eslint.config.js` | `npm run lint` (0 warnings) | NOT STARTED |
| Code quality | No dead code/deps | `knip.json` | `npm run knip` | NOT STARTED |
| Security | Strict validation at every boundary | `shared/schemas/*` | route negative tests | NOT STARTED |
| Security | Origin check, headers, CSP, body limits, rate limits | `backend/src/middleware/*`, `frontend/vercel.json` | middleware tests, live header check in smoke | NOT STARTED |
| Security | GitHub sign-in (PKCE, state), revocable sessions, per-user authorisation, CSRF (SameSite + origin) | `backend/src/services/auth/*`, `backend/src/middleware/session.ts`, `backend/src/db/repositories/*` | auth/session/authz tests | NOT STARTED |
| Problem alignment | Progress kept across devices without overwrites | `backend/src/routes/profile.ts`, `frontend/src/store/sync.ts` | concurrency + import tests, Gate 5B | NOT STARTED |
| Security | SSRF-safe URL check | `backend/src/lib/safe-head.ts` | `safe-head.test.ts` | NOT STARTED |
| Security | Prompt-injection resistance, grounding | `backend/src/ai/*` | `ai-injection.test.ts` | NOT STARTED |
| Security | No secrets in client bundle / repo | `backend/src/config/env.ts` | bundle-grep test, git history grep | NOT STARTED |
| Efficiency | Batched GitHub fetch (~12 vs ~70 requests) | `backend/src/adapters/github/*` | adapter test counts requests | NOT STARTED |
| Efficiency | Content-addressed cache | `backend/src/lib/lru-cache.ts` | "second call makes 0 adapter calls" test | NOT STARTED |
| Efficiency | Bundle budget ≤ 150 KB gz initial | `.size-limit.json` | `npm run size` | NOT STARTED |
| Testing | Unit, integration, AI safety, components, E2E, smoke | see TESTING.md | `npm run coverage`, `npm run test:e2e`, `npm run smoke` | NOT STARTED |
| Accessibility | axe 0 violations, both themes | component + E2E axe suites | test output | NOT STARTED |
| Accessibility | Keyboard, focus, reduced motion, 320 px | ACCESSIBILITY.md | E2E flows 3-4, manual checks | NOT STARTED |
| Testing | No console errors on any route/state | Playwright console listener | E2E output | NOT STARTED |
| Problem alignment | Crawlable public pages, llms.txt, SEO | `frontend/scripts/prerender.mjs`, `frontend/public/llms.txt` | prerender tests, Lighthouse SEO | NOT STARTED |
| Deployment | Live URL, health, headers | `frontend/vercel.json`, `backend/vercel.json`, `backend/src/routes/health.ts` | `npm run smoke -- <url>` | NOT STARTED |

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
