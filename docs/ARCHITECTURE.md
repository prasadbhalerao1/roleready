# Architecture

## Design principle

**AI reads and explains. Code decides. The student confirms.** All decisions (evidence levels,
priorities, ordering, recommendations, proof results) are pure, deterministic, unit-tested functions in
`shared/domain`. Network I/O lives only in `backend/src/adapters`. The LLM is an optional, validated helper.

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
    S1[analyze-profile service]
    S2[check-proof service]
    S3[AI orchestrator<br/>guard → prompt → call → validate → ground → fallback]
    D[shared/domain detectors & proof rules]
    C[(LRU+TTL cache<br/>key: repo@pushedAt / input hash)]
    GH[GitHub adapter<br/>1 GraphQL batch + REST trees]
    GM[Gemini adapter<br/>timeout · retry · model fallback]
    AU[/auth + profile routes/]
    DB[(Neon Postgres<br/>users · sessions · profiles · proof_checks)]
    T[Tracer → Langfuse<br/>no-op without keys]
  end

  Client -->|same-origin /api via Vercel rewrite proxy| MW
  MW --> R1 & R2 & R3 & R4 & R5 & AU
  AU --> DB
  S2 -->|history when signed in| DB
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
3. `analyze-profile` lists public repos (1 GraphQL call), auto-selects ≤ 10 (most recently pushed, role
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
backend/   src/app.ts · routes/ · services/ · adapters/{github,llm}/ · db/ · ai/ · middleware/ · observability/ · lib/ · config/
           entries: src/vercel.ts (serverless) · src/node.ts (local dev / Docker)
frontend/  src/main.tsx · app/ · pages/ · features/ · components/ui/ · lib/api-client.ts · store/ · styles/
```

## Deployment shape

Two independent Vercel projects on the free tier. The frontend project reverse-proxies `/api/*` to the backend
project, so the browser talks to one origin (first-party session cookie, no CORS) while the tiers deploy and scale
independently. Details: DEPLOYMENT.md.

## Boundaries enforced by tests

`tests/architecture.test.ts` fails if `shared/` imports from `frontend/src/` or `backend/src/`, if `frontend/src/` imports
`backend/src/`, or if any file outside `backend/src/adapters` calls `fetch` to an external host.
