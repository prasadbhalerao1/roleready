# backend/ — agent rules (read root CLAUDE.md first; this file adds backend specifics)

Hono API service for RoleReady. Deployed as its own Vercel project (`roleready-web-api`) as one esbuild-bundled
serverless function; runs locally / in Docker via `@hono/node-server`. The ONLY workspace holding secrets or doing
network I/O (GitHub, Gemini, Postgres, Langfuse).

## Layout and request flow

```
src/app.ts              compose: request-id → secureHeaders → origin check → body limit → rate limit → session → routes → error handler
src/vercel.ts           export default getRequestListener(app.fetch)  (bundled to .vercel/output/functions/api.func — D-041)
src/node.ts             serve(app) on PORT, graceful SIGTERM (stop accepting, drain ≤10 s, exit)
src/config/env.ts       zod-parsed process.env → typed config + feature flags {github, ai, db, tracing}
src/middleware/*        one concern per file
src/routes/*            thin: parse body with shared zod schema → call ONE service → return typed JSON
src/services/*          one use case per file; orchestrate adapters + shared/domain; no HTTP objects here
src/adapters/github/*   GraphQL batch + REST tree, timeouts, retry policy, error mapping (IMPLEMENTATION §3.1)
src/adapters/llm/*      LlmClient interface + Gemini implementation
src/ai/*                orchestrator, budget, grounding, prompts/*.v1.ts (AI_ORCHESTRATION.md)
src/db/*                drizzle schema, client, repositories (every function takes userId), migrations in drizzle/
src/observability/*     Tracer interface, LangfuseTracer (lazy import), NoopTracer
src/lib/*               app-error, logger, lru-cache, rate-limiter, hash, session-token, signed-cookie, safe-head (SSRF)
```

## Rules

- Relative imports inside `backend/src` use explicit `.js` extensions (NodeNext).
- Routes never touch `fetch`, the DB, or the LLM directly — only services do, via adapters/repositories.
- Every request body: `Schema.safeParse` with the `z.strictObject` contract from `@roleready/shared/schemas/*`; failures → `AppError("VALIDATION_FAILED", 400, details)`.
- Every DB query is scoped by the session user id; never accept a user id from the client.
- Errors: throw `AppError(code, status, safeMessage)`; the error middleware returns `{ error: { code, message, requestId } }`. Never return stack traces or upstream bodies.
- Logs: `logger.info({ event, ... })` only — never request bodies, README/JD/resume text, tokens, passwords, raw IPs.
- LLM: always through `ai/orchestrator.ts`; untrusted text fenced in `<untrusted_input>`; output schema-validated and grounded; deterministic fallback labelled with `mode`.
- Outbound URL fetches of user-supplied URLs only through `lib/safe-head.ts`.
- New env var → add to `config/env.ts` schema AND `backend/.env.example` (with a comment) AND DEPLOYMENT.md table.

## Testing

`app.request()` integration tests per route (happy, invalid, unknown keys, oversize, bad origin, rate limit, upstream
failures, auth/authorisation), MSW for GitHub/Gemini HTTP, fake `LlmClient`, in-memory repository fakes; optional real
DB tests when `DATABASE_URL_TEST` is set. Coverage ≥ 90%.

## Commands

`npm run dev -w backend` · `npm run build -w backend` · `npm run test -w backend` · `npm run db:generate` · `npm run db:migrate`
