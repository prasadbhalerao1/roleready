# Architecture

## Design principle

**AI reads and explains. Code decides. The student confirms.** All decisions (evidence levels,
priorities, ordering, recommendations, proof results) are pure, deterministic, unit-tested functions in
`shared/domain`. Network I/O lives only in the backend's adapter and transport files (see "Network boundary"
below). The LLM is an optional, validated helper.

## System diagram

```mermaid
flowchart LR
  subgraph Browser["Browser - React SPA (frontend/, Vercel project roleready-web)"]
    UI[Pages & features] --> Store[(zustand store<br/>localStorage, zod-validated)]
    UI --> Engine[shared/domain engine<br/>priority · roadmap · recommend]
    UI --> Resume[Resume parser<br/>pdf.js, in-browser]
    UI --> Client[api-client.ts]
  end

  subgraph Server["Hono API (backend/, Vercel project roleready-web-api)"]
    MW[Middleware<br/>request-id · secure headers · CSRF origin check<br/>body limit · rate limit · error mapper]
    R1[/POST /api/github/analyze/]
    R2[/POST /api/github/proof/]
    R3[/POST /api/ai/jd/]
    R4[/POST /api/ai/briefing/]
    R5[/GET /api/health/]
    S1[GithubService<br/>list · analyze]
    S2[ProofService]
    S3[AI orchestrator<br/>guard → prompt → call → validate → ground → fallback]
    D[shared/domain detectors & proof rules]
    C[(LRU+TTL cache<br/>key: repo@pushedAt / input hash)]
    GH[GitHub adapter<br/>1 GraphQL batch + REST trees]
    GM[LLM pool<br/>Gemini keys or BYOK · timeout · model fallback]
    T[Tracer → Langfuse<br/>no-op without keys]
  end

  Client -->|same-origin /api via Vercel rewrite proxy| MW
  MW --> R1 & R2 & R3 & R4 & R5
  R1 --> S1 --> GH
  R2 --> S2 --> GH
  S1 & S2 --> D
  S1 & S2 & S3 --> C
  R3 & R4 --> S3 --> GM
  S3 --> T
  GH -->|HTTPS, server token| GitHubAPI[(GitHub API)]
  GM --> Gemini[(Gemini API)]
```

## Request flow - "Analyse my GitHub"

1. Client posts `{ username, roleId, repoNames? }` (validated by `shared/schemas/github.ts`).
2. Middleware: request id → origin check → body ≤ 16 KB → per-IP rate limit.
3. `GithubService.analyze` lists public repos (1 GraphQL call), auto-selects ≤ 10 (most recently pushed, role
   languages first), then fetches **all selected repos in one aliased GraphQL query** (languages,
   README, manifests, commit dates, PR count) plus **one REST recursive tree per repo**.
4. Each repo snapshot is cached under `owner/name@pushedAt` - unchanged repos cost zero calls.
5. Pure detectors (`shared/domain/detectors/*`) turn snapshots into `Evidence[]`, each with `ruleId`, `repo`, `path`.
6. Response: `AnalysisResult` (zod-validated on the way out). The browser runs the priority/roadmap
   engine locally, so re-prioritising after any user edit needs no network.

Budget: ~11 GitHub requests for 10 repos (vs ~70 with naive REST). See EFFICIENCY.md.

## Request flow - "Proof Check"

Same adapter + snapshot, then `shared/domain/proof/*` evaluates the project's criteria and guards
(ownership, non-empty tests, commit spread). Output: per-criterion `{ status: found | missing | partial, evidence[] }`.

## Module map

File-level map: `devDocs/CODEBASE_MAP.md`. Summary:

```
shared/    @roleready/shared - domain/, schemas/, data/, constants/   (pure, used by both apps)
backend/   src/app.ts (composition root) · modules/{github,proof,ai,meta}/ (routes + service per use case;
           github/adapter, ai/llm) · platform/{config,http,lib,middleware,observability}/ (cross-cutting, D-044)
           entries: src/vercel.ts (serverless) · src/node.ts (local dev / Docker)
frontend/  src/main.tsx · app/ · pages/ · features/ · components/ui/ · lib/api-client.ts · store/ · styles/
```

## Deployment shape

Two independent Vercel projects on the free tier. The frontend project reverse-proxies `/api/*` to the backend
project, so the browser talks to one origin (no CORS, and the API's origin check sees the app's own origin) while
the tiers deploy and scale
independently. Details: DEPLOYMENT.md.

## Boundaries enforced by tests

`backend/src/architecture.test.ts` runs in every `npm run coverage` (and so in CI). It fails when:

- `shared/` imports app code, Node APIs or React, or calls `fetch`;
- `frontend/src/` imports `backend/` code, or `backend/src/` imports `frontend/` code;
- **Network boundary:** a backend file outside this allowlist uses the global `fetch`, `node:http(s)`/`net`/`tls`/`dns`/`dgram`
  or the Gemini SDK: `modules/github/adapter/**`, `modules/ai/llm/**`, `platform/lib/safe-head.ts` (SSRF-guarded demo
  check), `platform/observability/langfuse-tracer.ts`. The test also fails if an allowlist entry no longer contains
  network code, so the list cannot go stale;
- an SPA file other than `frontend/src/lib/api-client.ts` uses `fetch`, `XMLHttpRequest`, `WebSocket` or `sendBeacon`;
- product code names a development account (results must never be special-cased).

ESLint (`no-restricted-imports`) enforces the same import directions in the editor.
