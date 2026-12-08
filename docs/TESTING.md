# Testing strategy

Run everything: `npm run verify` (lint → typecheck → knip → unit/integration/page tests with coverage → build → bundle
budget). Live smoke against a deployment: `npm run smoke -- https://<deployed-url>`. AI evaluation: `npm run eval:ai`.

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
| Architecture | ESLint (`no-restricted-imports` layer boundaries, `react/no-danger`), `knip` | import direction shared → apps only; no unused code or dependencies; no raw HTML rendering | must pass (CI) |
| User journeys (D-054) | Testing Library + user-event + MSW, full app router in jsdom | `pages.test.tsx`, `states.test.tsx`, `features.test.tsx`: demo → dashboard → skill drawer → roadmap → project → Proof Check → receipt; fresh analysis with streamed progress; keyboard paths (map arrows, tabs, dialogs, Escape and focus return); every failure state (404, crash, stale chunk, offline, rate limit, user not found, empty account); axe on each page | must pass |
| Deployed reliability | `scripts/smoke.mjs` | live URL: pages and SPA deep links, security headers, robots/sitemap/llms.txt content, `/api/health`, 400/403/404/415 error contracts, a real `/api/github/repos` call | run after every deploy |
| Lighthouse | `lighthouse` CLI | deployed URL, mobile + desktop: Performance ≥ 95, Accessibility = 100, Best Practices = 100, SEO = 100 | recorded in EVALUATION_EVIDENCE.md |

## Conventions

- Tests sit next to code (`foo.ts` → `foo.test.ts`); shared fixtures in `tests/fixtures/` (real-shaped GitHub GraphQL/REST payloads, trimmed).
- Parametrised cases (`it.each`) for boundaries instead of copy-pasted tests.
- Mocks only in tests (MSW for HTTP, fake `LlmClient` for the orchestrator). Production code never ships mock data except the clearly labelled demo profile.
- Coverage thresholds in `vitest.config.ts`: global 90/90/90/90; `shared/domain/**` 100 lines/functions/statements and 95 branches (D-045).
