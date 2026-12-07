# Observability

## Signals

| Signal | Where | Contents | Never contains |
|---|---|---|---|
| Request ID | `x-request-id` response header, every log line, every error body | UUID per request (accepts a well-formed incoming ID) | - |
| Structured logs | `backend/src/lib/logger.ts` → stdout (Vercel function logs of `roleready-web-api`; container logs when self-hosted) | `{ts, level, requestId, route, status, durationMs, event, cache: hit/miss, upstream: github/gemini, upstreamMs}` | request bodies, README/JD/resume text, tokens, IPs (hashed only for rate-limit diagnostics) |
| AI traces | Langfuse via `backend/src/observability/langfuse-tracer.ts` | trace per AI request; generation span with model, prompt version, latency, token usage, outcome (`ok`, `schema_fail`, `grounding_fail`, `timeout`, `budget`, `disabled`), fallback reason, cache hit, input length + SHA-256 | raw prompts with user text, personal data |
| Health | `GET /api/health` | status, version (git SHA), feature flags (github/ai/tracing as booleans) | secret values |

## Configuration

Set `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL`. Without them the `NoopTracer` is used and
the Langfuse packages are never imported (zero cold-start cost). In serverless mode the tracer flushes before the
response is returned so traces are not lost when the function freezes.

## Using it

- Debug a user report: take the `requestId` from the error message shown in the UI → search logs → if an AI call
  was involved, open the Langfuse trace with the same `requestId` in its metadata.
- Watch AI quality: Langfuse filter `outcome != ok` shows schema/grounding failures by prompt version; compare
  versions before promoting a prompt change (`npm run eval:ai` gives the offline baseline).
- Watch GitHub limits: log events `github.rate_limited` include the reset time; the UI shows the same time to the user.
