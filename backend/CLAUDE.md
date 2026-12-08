# backend/ - agent rules (read root CLAUDE.md first; this file adds backend specifics)

Hono API service for Sarathi. Deployed as its own Vercel project (`roleready-web-api`) as one esbuild-bundled
serverless function; runs locally / in Docker via `@hono/node-server`. The ONLY workspace holding secrets or doing
network I/O (GitHub, Gemini and BYOK providers, Langfuse). There is no database and no session (D-065).

## Layout and request flow (feature modules, D-044)

```
src/app.ts                  createApp(deps): request-id → secureHeaders → origin check → body limits → module routers → error handler
src/vercel.ts · src/node.ts entry points (serverless Node listener · @hono/node-server with graceful SIGTERM)
src/platform/               cross-cutting only - never imports a module
  config/env.ts, limits.ts  zod-parsed env → typed config + feature flags {github, ai, tracing}; every budget with its reason
  http/types.ts             AppEnv (requestId) for typed c.get()
  middleware/*              origin-check, body-limits, rate-limit, error-handler (one concern per file)
  lib/*                     app-error, logger, lru-cache, rate-limiter, hash, safe-head
  observability/*           Tracer interface, log tracer, Langfuse OTLP tracer (D-047, D-064)
src/modules/<feature>/      github (adapter/: GraphQL + REST clients, payload schemas, snapshot mapping) · proof ·
                            ai (orchestrator, prompts/, llm/ transports, __eval__/) · meta (API index page).
                            Modules import platform + @roleready/shared only, never another module's internals. One exception, by design:
                            proof uses `GithubService` (type import) so Proof Check shares analysis's snapshot caches. Enforced by architecture.test.ts.
```

## Rules

- Relative imports inside `backend/src` use explicit `.js` extensions (NodeNext).
- Routes never touch `fetch` or the LLM directly - only services do, via the module's adapters.
- Every request body: `Schema.safeParse` with the `z.strictObject` contract from `@roleready/shared/schemas/*`; failures → `AppError("VALIDATION_FAILED")`.
- Errors: throw `AppError(code)`; the error middleware returns `{ error: { code, message, requestId } }`. Never return stack traces or upstream bodies.
- Logs: `logger.info({ event, ... })` only - never request bodies, README/JD/resume text, keys or raw IPs.
- LLM: always through `modules/ai/orchestrator.ts`; untrusted text fenced in `<untrusted_input>`; output schema-validated and grounded; deterministic fallback labelled with `mode`.
- Outbound checks of user-supplied URLs only through `platform/lib/safe-head.ts` (SSRF guard, bounded DNS lookup).
- New env var → add to `platform/config/env.ts` schema AND `backend/.env.example` (with a comment) AND the README env table.

## Testing

`app.request()` integration tests per route (happy, invalid, unknown keys, oversize, bad origin, rate limit, upstream
failures), MSW or injected fakes for GitHub/Gemini HTTP, a fake `LlmClient` for the orchestrator. Coverage ≥ 90%.

## Commands

`npm run dev -w backend` · `npm run build -w backend` · `npm run eval:ai` · `npm run deploy:api` (from the root)
