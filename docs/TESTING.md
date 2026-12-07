# Testing strategy

Run everything: `npm run verify` (lint → typecheck → knip → unit/integration with coverage → build).
E2E: `npm run test:e2e`. Live smoke: `npm run smoke -- https://<deployed-url>`.

## Layers

| Layer | Tool | Scope | Target |
|---|---|---|---|
| Domain unit | Vitest | `shared/domain/**` - detectors, matcher, priority, roadmap, recommend, proof, receipt codec | **100% lines/functions/statements, ≥ 95% branches** (enforced, D-045) |
| Data integrity | Vitest | every skill/project/resource ID resolves; prerequisites form a DAG; each role's skills exist; each project has 6 milestones and ≥ 4 proof criteria | must pass |
| Server integration | Vitest + Hono `app.request()` + MSW | every route: happy path, malformed body, unknown keys, oversize body, bad origin (CSRF), rate limit, GitHub 404/403/5xx/timeout, AI fallback paths, cache hit | ≥ 90% |
| AI safety | Vitest | injection fixtures, hallucinated quotes/citations, digits not in input, budget exhausted | must pass |
| Components | Testing Library + `vitest-axe` | each page and key feature: loading / empty / error / success states; **axe 0 violations in light and dark** | ≥ 85% |
| Reduced motion | Testing Library | with `prefers-reduced-motion: reduce`, content is visible (no opacity 0 left) | must pass |
| Contrast tokens | Vitest | computes WCAG contrast for every text/background token pair in both themes (≥ 4.5:1; UI/focus ≥ 3:1) | must pass |
| Architecture | Vitest | import-direction rules; no external `fetch` outside adapters; no `dangerouslySetInnerHTML`; no secrets in `dist/` | must pass |
| E2E | Playwright + `@axe-core/playwright` (every spec fails on any browser console error/warning or page error) | (1) demo profile → dashboard → roadmap → skill drawer → project → proof result (mocked API); (2) fresh onboarding with mocked GitHub; (3) keyboard-only run of flow 1; (4) 320 px viewport no horizontal scroll; (5) error pages: unknown route → 404, API 500 → ServerError, 429 → RateLimited, offline → Offline | must pass |
| Deployed reliability | `scripts/smoke.mjs` | live URL: `/` 200 + CSP header present, `/api/health` ok, `/api/github/repos` real call for a known user, `/api/ai/jd` returns `mode` | run before each submission |
| Lighthouse | `@lhci/cli` | deployed URL, mobile + desktop: Performance ≥ 95, Accessibility = 100, Best Practices = 100, SEO = 100 | recorded in EVALUATION_EVIDENCE.md |

## Conventions

- Tests sit next to code (`foo.ts` → `foo.test.ts`); shared fixtures in `tests/fixtures/` (real-shaped GitHub GraphQL/REST payloads, trimmed).
- Parametrised cases (`it.each`) for boundaries instead of copy-pasted tests.
- Mocks only in tests (MSW for HTTP, fake `LlmClient` for the orchestrator). Production code never ships mock data except the clearly labelled demo profile.
- Coverage thresholds in `vitest.config.ts`: global 90/90/90/90; `shared/domain/**` 100 lines/functions/statements and 95 branches (D-045).
