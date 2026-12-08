# Codebase map

Keep this file current: when a file is added or moved, update its row in the same commit.

| Concern | Path | Notes |
|---|---|---|
| Workspace root | `package.json` (workspaces: shared, backend, frontend), `tsconfig.base.json`, `eslint.config.js`, `vitest.config.ts`, `knip.json` | root scripts orchestrate all three; `npm run verify` is the gate CI runs |
| Shared package | `shared/package.json` (`@roleready/shared`, TS source exports) | pure, no I/O |
| Contracts | `shared/schemas/*` | zod, used by frontend and backend |
| Curriculum | `shared/knowledge/{skills,catalog,evidence-rules,resources}.json`, `roles/*`, `projects/*`, loaded by `knowledge/index.ts` | validated on load, integrity-tested |
| Constants | `shared/constants/{weights,evidence,limits}.ts` | every value has a rationale |
| Decision logic | `shared/domain/{skills,detectors,evidence,priority,roadmap,recommend,proof,receipt,repos,briefing}` | pure, coverage thresholds 100% lines/functions |
| API composition | `backend/src/app.ts` | request-id → security headers → origin check → body limits → module routers (rate limits per group) → error handler |
| API entries | `backend/src/vercel.ts` (→ `.vercel/output/functions/api.func` via `backend/scripts/build.mjs`), `backend/src/node.ts` (dev + Docker, graceful shutdown) | |
| Env and budgets | `backend/src/platform/config/{env,limits}.ts` | zod-validated env, every budget with its reason |
| Middleware | `backend/src/platform/middleware/{origin-check,body-limits,rate-limit,error-handler}.ts` | one concern per file |
| Backend utilities | `backend/src/platform/lib/{app-error,logger,lru-cache,rate-limiter,hash,safe-head}.ts` | |
| Tracing | `backend/src/platform/observability/{tracer,langfuse-tracer}.ts` | interface + log tracer + Langfuse OTLP |
| GitHub module | `backend/src/modules/github/{github.routes,github.service}.ts`, `adapter/*` | only place calling GitHub |
| Proof module | `backend/src/modules/proof/{proof.routes,proof.service}.ts` | snapshot → shared Proof Check |
| AI module | `backend/src/modules/ai/{ai.routes,ai.service,orchestrator}.ts`, `prompts/*.v1.ts`, `llm/*`, `__eval__/*` | versioned prompts, grounding, BYOK transports |
| API index | `backend/src/modules/meta/api-index.ts` | HTML/JSON guide at `/api` |
| Backend deploy | `backend/vercel.json`, `backend/Dockerfile`, `backend/.env.example` | |
| App shell | `frontend/src/main.tsx`, `entry-server.tsx`, `app/*` | hydrate or render, routes, layout, error boundary |
| Pages | `frontend/src/pages/*` | one per route, compose features |
| Features | `frontend/src/features/*` | landing, analysis, resume, dashboard, evidence, roadmap, projects, proof, briefing, demo, profile |
| UI kit | `frontend/src/components/ui/*` | accessible primitives |
| API client | `frontend/src/lib/api-client.ts` | only place calling `/api` |
| State | `frontend/src/store/{profile-store,profile-transforms,draft-store,settings-store}.ts` | zustand + versioned, validated persistence |
| Styles | `frontend/src/styles/*` | tokens, globals, motion, theme |
| Build-time HTML | `frontend/scripts/{prerender,static-pages,copy-ocr-assets}.mjs` | prerendered landing, crawlable route pages, sitemap |
| Frontend deploy | `frontend/vercel.json`, `frontend/.env.example` | rewrites + headers + CSP |
| Fixtures | `tests/fixtures/snapshots.ts` | shared repository snapshots for tests |
| Tooling scripts | `scripts/{check-headers,smoke,smoke-accounts,lighthouse,snapshot-demo,verify-resources,import-knowledge-seed}.mjs` | gate checks and live checks |
