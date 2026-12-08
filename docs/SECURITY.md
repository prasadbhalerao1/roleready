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

Guest mode only (D-057): there are no accounts, sessions or databases, so credential, session and cross-user threats
do not apply. Every row below names a real control and the test file that exercises it.

| Threat | Vector | Control | Test |
|---|---|---|---|
| Spoofing | Claiming someone else's repo as proof | `guard.owner` (repo owner must equal the analysed username); forks rejected | `shared/domain/proof/proof.test.ts` |
| Tampering | Forged or edited receipt link | Receipt decoded with zod (`decodeReceipt`); invalid links show a designed error; the check date and limits are always shown | `frontend/src/pages/pages.test.tsx`, `states.test.tsx` |
| Tampering | Corrupt or old browser storage | Versioned zod schema on every load; invalid state is discarded, never trusted | `frontend/src/store/*` via `pages.test.tsx` |
| Repudiation | - | Request id in every API error body and log line | `backend/src/app.test.ts` |
| Info disclosure | Secret leakage | Keys only in server env; logger redacts secrets and token counts; errors never include stack traces; BYOK keys never logged | `backend/src/platform/platform.test.ts`, `llm/byok.test.ts` |
| Info disclosure | Personal data to an LLM | Resume never leaves the browser; the briefing receives only skill ids, levels and evidence ids | `frontend/src/features/profile/derive.test.ts` (briefing input) |
| DoS | Floods and huge bodies | Hashed-IP token bucket (bounded LRU), 16 KB body limit (32 KB for JD), AI call limits, GitHub and Gemini timeouts | `platform.test.ts`, `ai.routes.test.ts` |
| DoS | Very large repositories | At most 10 repos, tree 5,000 entries, README 20 KB, manifests 50 KB, 12 sampled files | `github-client.test.ts` |
| Elevation | Prompt injection through a JD | Injection filter drops instruction-like sentences before matching; JSON schema; skill ids enum-checked; quotes must appear verbatim in the filtered text; output never triggers actions | `shared/domain/skills/match.test.ts`, `orchestrator.test.ts`, AI eval injection cases |
| SSRF | Demo URL check in Proof Check | https only; every resolved IP checked (private, loopback, link-local, CGNAT, IPv6 ranges blocked); at most 2 redirects, each re-validated; HEAD only; 5 s timeout | `platform.test.ts` (safe-head) |
| XSS | README, JD or AI text in the UI | Rendered as React text only; `dangerouslySetInnerHTML` banned by lint; strict CSP without `'unsafe-inline'` scripts | ESLint rule, `frontend/src/csp.test.ts` |
| CSRF | Cross-site POST to the API | Origin allowlist on every non-GET route and JSON-only bodies (415 otherwise) | `platform.test.ts`, live smoke (403/415) |

## Controls

- **Input validation:** every route body is parsed with `z.strictObject` schemas from `shared/schemas` (unknown keys
  rejected); usernames, repo names and URLs use anchored patterns; every string is length-capped.
- **CSRF:** a custom origin check (Hono's built-in `csrf()` only inspects form content types) plus JSON-only bodies.
- **CORS:** no CORS headers; the browser reaches the API only through the frontend's same-origin `/api` rewrite.
- **Headers** (`secureHeaders` on every API response; `frontend/vercel.json` for the web app):
  `Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'sha256-…' 'sha256-…'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://avatars.githubusercontent.com; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://github.com; object-src 'none'`.
  The two hashes allow exactly the inline pre-paint theme script and the JSON-LD block (guarded by `csp.test.ts`);
  `'wasm-unsafe-eval'` allows only WebAssembly compilation, for the on-device OCR engine (D-056). Zod runs in jitless
  mode in the browser so it never probes `eval` (D-058). Plus HSTS (2 years, preload), `nosniff`,
  `strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`,
  `X-Frame-Options: DENY`.
- **Resume uploads:** PDF (magic bytes `%PDF-`) or PNG/JPEG/WebP, at most 5 MB, read on the device with pdf.js or the
  self-hosted OCR engine; never uploaded.
- **Secrets:** `.env*` gitignored and dockerignored; `.env.example` documents every variable; env validated at boot
  with documented degraded modes when optional keys are missing; every commit is scanned for key patterns.
- **Dependencies:** lockfile committed; `npm audit` reports 0 vulnerabilities (all dependencies, 2026-12-08) after
  removing the unused database and Lighthouse CI toolchains; knip keeps unused dependencies out.
- **Container (backend/Dockerfile):** multistage build, production dependencies only, non-root `node` user.

## Measured compliance (production, 2026-12-08)

| Check | Result | How to reproduce |
|---|---|---|
| Mozilla HTTP Observatory | **A+**, score 125, 12/12 tests passed | `https://developer.mozilla.org/en-US/observatory` for `roleready-web.vercel.app` |
| npm audit (all dependencies) | 0 vulnerabilities | `npm run audit` |
| Lighthouse best practices | 100 (mobile and desktop) | `npm run lighthouse` |
| Live security smoke | headers present; foreign origin 403; non-JSON 415; invalid input 400 | `npm run smoke` |

## Responsible AI

- The model never decides a skill level, priority, order, recommendation or proof result.
- Every AI-extracted JD requirement must quote the JD verbatim; quotes not found in the text are dropped.
- Every briefing sentence may cite only evidence IDs we sent; unknown citations or numbers not present in the input cause rejection → template fallback.
- AI and template outputs are visibly labelled. Failures fall back silently to deterministic output with a small "AI unavailable" note - never fake AI text.
- Disclaimer shown on dashboard and receipt: "RoleReady reports signals found in public code. It is a planning aid, not an assessment of ability or a hiring prediction."
