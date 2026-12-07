# Codebase map

Keep this file current: when a file is added or moved, update its row in the same commit.
Planned paths come from docs/IMPLEMENTATION.md; rows are marked ✅ once the file exists.

| Concern | Path | Notes |
|---|---|---|
| Vercel entry | `api/[[...route]].ts` | ≤ 15 lines, imports `server/app.js` |
| App composition | `server/app.ts` | middleware order: request-id → security headers → origin check → body limit → rate limit → routes → error handler |
| Container entry | `server/node.ts` | static `dist/` + API, graceful shutdown |
| Env & feature flags | `server/config/env.ts` | zod-validated |
| Middleware | `server/middleware/*` | one concern per file |
| Routes | `server/routes/{health,github,ai}.ts` | parse → service → respond |
| Services | `server/services/*` | one use case per file |
| AI pipeline | `server/ai/{orchestrator,budget,grounding}.ts`, `server/ai/prompts/*.v1.ts` | versioned prompts |
| GitHub I/O | `server/adapters/github/*` | only place calling GitHub |
| LLM I/O | `server/adapters/llm/gemini-client.ts` | only place calling Gemini |
| Tracing | `server/observability/*` | interface + Langfuse + noop |
| Server utilities | `server/lib/*` | app-error, logger, lru-cache, rate-limiter, hash, safe-head |
| Contracts | `shared/schemas/*` | zod, used by client and server |
| Static content | `shared/data/*` | skills, roles, resources, projects, demo profile |
| Constants | `shared/constants/*` | weights (with rationale), limits |
| Decision logic | `shared/domain/{skills,detectors,evidence,priority,roadmap,recommend,proof,receipt,briefing}` | pure, 100% covered |
| App shell | `src/app/*` | router, layout, error boundary, route focus |
| Pages | `src/pages/*` | one per route, compose features |
| Features | `src/features/*` | onboarding, analysis, evidence, roadmap, projects, proof, receipt, briefing |
| UI kit | `src/components/ui/*` | accessible primitives |
| Client I/O | `src/lib/api-client.ts` | only place calling `/api` |
| State | `src/store/profile-store.ts` | zustand + versioned persistence |
| Styles | `src/styles/*` | tokens, globals, motion |
| E2E / smoke / fixtures | `tests/*`, `scripts/smoke.mjs` | |
