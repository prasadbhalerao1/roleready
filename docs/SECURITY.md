# Security

## Data we handle

| Data | Where it lives | Retention |
|---|---|---|
| GitHub username, public repo metadata | Browser localStorage; server memory cache (public data) | Until "Reset"; cache TTL 1 h |
| Resume file | **Never leaves the browser**, never stored | Discarded after text extraction |
| Confirmed resume skill IDs | Browser localStorage | Until "Reset" |
| Job description text | Browser; sent to server for extraction; to Gemini only if AI enabled | Not stored server-side; JD extraction cache keyed by hash, 24 h |
| Secrets (GitHub token, Gemini key, Langfuse keys) | Server env only | - |
| Student's own AI key (optional BYOK) | Browser tab memory; sent per request in the `x-llm-key` header over HTTPS to our API, which forwards it only to the chosen provider's allowlisted endpoint | Never stored, cached, logged or traced on the server (D-049) |

Accounts are optional ("Sign in with GitHub"). Stored per user: GitHub id, login, name, avatar URL, profile JSON, proof-check history (Neon Postgres). **No passwords and no GitHub user tokens are stored.** Cookies: session cookie and a 10-minute OAuth state cookie. Users can delete their account and all data. The Proof Receipt travels in the URL fragment, which browsers never send to servers.

## Threat model (STRIDE, condensed)

| Threat | Vector | Control | Test |
|---|---|---|---|
| Spoofing | Login CSRF / OAuth code injection | `state` + PKCE S256 in a signed `__Host-` cookie, constant-time compare, single use | `oauth.test.ts` |
| Spoofing | Open redirect after login | `returnTo` must match `^/[a-z0-9/-]*$` | `oauth.test.ts` |
| Spoofing | Session theft | 32-byte random token, only SHA-256 stored, `__Host-` cookie HttpOnly+Secure+SameSite=Lax, 30-day expiry, revoked on logout and account deletion | `session.test.ts` |
| Elevation | Reading/writing another user's profile or history | every query filtered by session user id; no user id accepted from the client | `profile-authz.test.ts` (two users) |
| Tampering | Lost updates across devices | optimistic `version` check → 409 | `profile-concurrency.test.ts` |
| Spoofing | Claiming someone else's repo as proof | `guard.owner` - repo owner must equal profile username; forks rejected | `proof/guards.test.ts` |
| Tampering | Forged receipt link | Receipt decoded with zod; values re-derived for display; labelled "from public GitHub data"; check-time shown | `receipt.test.ts` |
| Tampering | Corrupt/old localStorage | Versioned zod schema; invalid state discarded with a notice | `storage.test.ts` |
| Repudiation | - | Request IDs in every response and log line | `request-id.test.ts` |
| Info disclosure | Secret leakage | Keys only in server env; `VITE_` prefix forbidden for secrets (lint rule + test greps `dist/`); errors never include stack traces | `no-secrets-in-bundle.test.ts` |
| Info disclosure | PII to LLM | Resume never sent; briefing receives only skill IDs/levels; logs exclude bodies | `briefing-input.test.ts` |
| DoS | Request floods / huge bodies | Per-IP token bucket (bounded LRU of IPs), body limit 16 KB (JD route 32 KB), daily AI cap, GitHub/Gemini timeouts | `rate-limit.test.ts`, `body-limit.test.ts` |
| DoS | Large repos | Caps: ≤10 repos, tree ≤5,000 entries, README ≤20 KB, manifest ≤50 KB | `snapshot-caps.test.ts` |
| Elevation | Prompt injection via JD/README | Untrusted text fenced in `<untrusted_input>` blocks, system rule to treat as data, strict JSON schema, enum-checked skill IDs, verbatim-quote grounding, LLM output never triggers actions | `ai-injection.test.ts` (fixtures of attack strings) |
| SSRF | `demoUrl` HEAD check | https only, DNS-resolved IP must not be private/loopback/link-local, 5 s timeout, no redirects followed beyond 2, HEAD only | `ssrf-guard.test.ts` |
| XSS | README / JD / AI text rendered | Rendered as React text nodes only; no `dangerouslySetInnerHTML` (lint-banned); strict CSP | `xss-render.test.tsx` |

## Controls

- **Input validation:** every route body parsed with `z.strictObject` schemas from `shared/schemas` (unknown keys rejected); usernames, repo names and URLs validated with anchored regexes; strings length-capped.
- **CSRF:** the session cookie is `SameSite=Lax` (not sent on cross-site POSTs) **and** every state-changing route enforces an **Origin allowlist** (`hono/csrf` + `ALLOWED_ORIGINS`) on all non-GET routes and require `Content-Type: application/json`, which blocks cross-site form posts. Both layers are tested (cross-origin POST with a valid cookie → 403).
- **SQL:** Drizzle query builder only (parameterised); no string-built SQL; DB role limited to the app schema.
- **GitHub sign-in:** GitHub App with zero permissions; client secret server-only; user token discarded after `GET /user`.
- **CORS:** no CORS headers are emitted - the browser reaches the API only through the frontend's same-origin rewrite; direct cross-origin browser calls fail by default.
- **Headers** (Hono `secureHeaders` on every API response; `frontend/vercel.json` for the SPA - Vite emits no inline scripts, so a strict nonce-free CSP works):
  `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://avatars.githubusercontent.com; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`
  (`'unsafe-inline'` for styles only - required by React Flow's inline positioning; scripts stay strict),
  `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Cross-Origin-Opener-Policy: same-origin`.
- **Uploads:** PDF only, ≤ 5 MB, magic-byte check `%PDF-`, parsed in a pdf.js worker, never uploaded.
- **Secrets:** `.env*` gitignored and dockerignored; `backend/.env.example` and `frontend/.env.example` document every variable (frontend holds no secrets); server validates env at boot and runs in documented degraded mode when optional keys are absent.
- **Dependencies:** lockfile committed; `npm audit --audit-level=high` in CI must pass; minimal dependency set (DECISIONS.md D-008/D-011/D-016).
- **Container (backend/Dockerfile, optional):** multistage build, production deps only, runs as non-root `node` user, no secrets baked into the image.

## Responsible AI

- The model never decides a skill level, priority, order, recommendation or proof result.
- Every AI-extracted JD requirement must quote the JD verbatim; quotes not found in the text are dropped.
- Every briefing sentence may cite only evidence IDs we sent; unknown citations or numbers not present in the input cause rejection → template fallback.
- AI and template outputs are visibly labelled. Failures fall back silently to deterministic output with a small "AI unavailable" note - never fake AI text.
- Disclaimer shown on dashboard and receipt: "RoleReady reports signals found in public code. It is a planning aid, not an assessment of ability or a hiring prediction."
