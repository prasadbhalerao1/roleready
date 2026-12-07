# backend/ — agent rules (read root CLAUDE.md first; this file adds backend specifics)

Hono API service for RoleReady. Deployed as its own Vercel project (`roleready-web-api`) as one esbuild-bundled
serverless function; runs locally / in Docker via `@hono/node-server`. The ONLY workspace holding secrets or doing
network I/O (GitHub, Gemini, Postgres, Langfuse).

## Layout and request flow (feature modules, D-044)

```
src/app.ts                  createApp(deps): request-id → secureHeaders → origin check → body limit → module routers → error handler
src/vercel.ts · src/node.ts entry points (serverless Node listener · @hono/node-server with graceful SIGTERM)
src/platform/               cross-cutting only — never imports a module
  config/env.ts, limits.ts  zod-parsed env → typed config + feature flags {github, ai, db, auth, tracing}; every budget with its reason
  http/types.ts             AppEnv (requestId, user) for typed c.get()
  middleware/*              origin-check, rate-limit, error-handler (one concern per file)
  lib/*                     app-error, logger, lru-cache, rate-limiter, hash, signed-cookie, session-token, safe-head, ndjson
  db/*                      drizzle client + schema (migrations in backend/drizzle/)
  observability/*           Tracer interface, NoopTracer, LangfuseTracer (lazy)
src/modules/<feature>/      github · proof · ai · auth · profile — each: <feature>.routes.ts, *.service.ts, adapters or
                            repositories, tests. Modules import platform + @roleready/shared only, never another module's internals.
```

## Rules

- Relative imports inside `backend/src` use explicit `.js` extensions (NodeNext).
- Routes never touch `fetch`, the DB, or the LLM directly — only services do, via the module's adapters/repositories.
- Every request body: `Schema.safeParse` with the `z.strictObject` contract from `@roleready/shared/schemas/*`; failures → `AppError("VALIDATION_FAILED", 400, details)`.
- Every DB query is scoped by the session user id; never accept a user id from the client.
- Errors: throw `AppError(code, status, safeMessage)`; the error middleware returns `{ error: { code, message, requestId } }`. Never return stack traces or upstream bodies.
- Logs: `logger.info({ event, ... })` only — never request bodies, README/JD/resume text, tokens, passwords, raw IPs.
- LLM: always through `modules/ai/orchestrator.ts`; untrusted text fenced in `<untrusted_input>`; output schema-validated and grounded; deterministic fallback labelled with `mode`.
- Outbound URL fetches of user-supplied URLs only through `platform/lib/safe-head.ts`.
- New env var → add to `platform/config/env.ts` schema AND `backend/.env.example` (with a comment) AND DEPLOYMENT.md table.

## Testing

`app.request()` integration tests per route (happy, invalid, unknown keys, oversize, bad origin, rate limit, upstream
failures, auth/authorisation), MSW for GitHub/Gemini HTTP, fake `LlmClient`, in-memory repository fakes; optional real
DB tests when `DATABASE_URL_TEST` is set. Coverage ≥ 90%.

## Commands

`npm run dev -w backend` · `npm run build -w backend` · `npm run test -w backend` · `npm run db:generate` · `npm run db:migrate`
