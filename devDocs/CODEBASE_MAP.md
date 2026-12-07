# Codebase map

Keep this file current: when a file is added or moved, update its row in the same commit.
Planned paths come from docs/IMPLEMENTATION.md; mark rows ✅ once the file exists.

| Concern | Path | Notes |
|---|---|---|
| Workspace root | `package.json` (workspaces: shared, backend, frontend), `tsconfig.base.json`, `eslint.config.js`, `vitest.workspace.ts` | root scripts orchestrate all three |
| Shared package | `shared/package.json` (`@roleready/shared`, TS source exports) | pure |
| Contracts | `shared/schemas/*` | zod, used by frontend and backend |
| Static content | `shared/data/*` | skills, roles (+phases), resources, projects, demo profile |
| Constants | `shared/constants/*` | weights (with rationale), limits |
| Decision logic | `shared/domain/{skills,detectors,evidence,priority,roadmap,recommend,proof,receipt,briefing}` | pure, 100% covered |
| API composition | `backend/src/app.ts` | request-id → security headers → origin check → body limit → rate limit → session → routes → error handler |
| API entries | `backend/src/vercel.ts` (→ `.vercel/output/functions/api.func/index.js` via esbuild), `backend/src/node.ts` (dev + Docker, graceful shutdown) | |
| Env & flags | `backend/src/config/env.ts` | zod-validated |
| Middleware | `backend/src/middleware/*` | one concern per file |
| Routes | `backend/src/routes/{health,github,ai,auth,profile}.ts` | parse → service → respond |
| Services | `backend/src/services/*` | one use case per file |
| Database | `backend/src/db/{client,schema}.ts`, `backend/src/db/repositories/*`, `backend/drizzle/` | every repo fn takes `userId` |
| AI pipeline | `backend/src/ai/{orchestrator,budget,grounding}.ts`, `backend/src/ai/prompts/*.v1.ts` | versioned prompts |
| GitHub / LLM I/O | `backend/src/adapters/{github,llm}/*` | only places calling external APIs |
| Tracing | `backend/src/observability/*` | interface + Langfuse + noop |
| Backend utilities | `backend/src/lib/*` | app-error, logger, lru-cache, rate-limiter, hash, session-token, signed-cookie, safe-head |
| Backend deploy | `backend/vercel.json`, `backend/Dockerfile`, `backend/.env.example` | |
| App shell | `frontend/src/app/*` | router, layout, error boundary, route focus, providers |
| Pages | `frontend/src/pages/*` | one per route, compose features |
| Features | `frontend/src/features/*` | onboarding, analysis, evidence, roadmap, projects, proof, receipt, briefing, account |
| UI kit | `frontend/src/components/ui/*` | accessible primitives |
| API client | `frontend/src/lib/api-client.ts` | only place calling `/api` |
| State | `frontend/src/store/{profile-store,sync}.ts` | zustand + versioned persistence + account sync |
| Styles | `frontend/src/styles/*` | tokens, globals, motion |
| Frontend deploy | `frontend/vercel.json`, `frontend/.env.example` | rewrites + headers |
| E2E / smoke / fixtures | `tests/e2e/*`, `scripts/smoke.mjs`, `tests/fixtures/*` | |
