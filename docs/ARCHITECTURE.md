# Architecture

## Design principle

**AI reads and explains. Code decides. The student confirms.** All decisions (evidence levels,
priorities, ordering, recommendations, proof results) are pure, deterministic, unit-tested functions in
`shared/domain`. Network I/O lives only in `server/adapters`. The LLM is an optional, validated helper.

## System diagram

```mermaid
flowchart LR
  subgraph Browser["Browser — React SPA (src/)"]
    UI[Pages & features] --> Store[(zustand store<br/>localStorage, zod-validated)]
    UI --> Engine[shared/domain engine<br/>priority · roadmap · recommend]
    UI --> Resume[Resume parser<br/>pdf.js, in-browser]
    UI --> Client[api-client.ts]
  end

  subgraph Server["Hono API (server/) — Vercel function / Node container"]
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

  Client -->|JSON, zod contracts| MW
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

## Request flow — "Analyse my GitHub"

1. Client posts `{ username, roleId, repoNames? }` (validated by `shared/schemas/github.ts`).
2. Middleware: request id → origin check → body ≤ 16 KB → per-IP rate limit.
3. `analyze-profile` lists public repos (1 GraphQL call), auto-selects ≤ 10 (most recently pushed, role
   languages first), then fetches **all selected repos in one aliased GraphQL query** (languages,
   README, manifests, commit dates, PR count) plus **one REST recursive tree per repo**.
4. Each repo snapshot is cached under `owner/name@pushedAt` — unchanged repos cost zero calls.
5. Pure detectors (`shared/domain/detectors/*`) turn snapshots into `Evidence[]`, each with `ruleId`, `repo`, `path`.
6. Response: `AnalysisResult` (zod-validated on the way out). The browser runs the priority/roadmap
   engine locally, so re-prioritising after any user edit needs no network.

Budget: ~11 GitHub requests for 10 repos (vs ~70 with naive REST). See EFFICIENCY.md.

## Request flow — "Proof Check"

Same adapter + snapshot, then `shared/domain/proof/*` evaluates the project's criteria and guards
(ownership, non-empty tests, commit spread). Output: per-criterion `{ status: found | missing | partial, evidence[] }`.

## Module map

```
api/[[...route]].ts           Vercel entry → server/app
server/
  app.ts                      composes middleware + routes
  node.ts                     Node/Docker entry (serves dist/ + API)
  config/env.ts               zod-validated environment, feature flags
  middleware/                 request-id, security-headers, origin-check, rate-limit, error-handler
  routes/                     health, github, ai  (thin: parse → service → respond)
  services/                   analyze-profile, check-proof, extract-jd, write-briefing
  ai/                         orchestrator, prompts/ (versioned), guards, grounding
  adapters/github/            graphql-client, rest-client, queries, map-snapshot
  adapters/llm/               gemini-client
  db/                         schema, client, migrations, repositories (profiles, sessions, users, proof-checks)
  observability/              tracer interface, langfuse tracer, noop tracer
  lib/                        app-error, logger, lru-cache, hash, rate-limiter
shared/
  domain/                     skills/, detectors/, evidence/, priority/, roadmap/, recommend/, proof/, receipt/
  schemas/                    zod contracts: github, ai, profile, receipt
  data/                       roles, skills, projects, resources, demo-profile (typed .ts, not JSON)
  constants/                  weights, limits
src/
  app/                        App, router, providers, error boundary
  pages/                      Landing, Analyze, Dashboard, Roadmap, Projects, ProjectWorkspace, Receipt, NotFound
  features/                   onboarding, analysis, evidence, roadmap, projects, proof, receipt, briefing
  components/ui/              Button, Card, Badge, Dialog, Tabs, Field, Skeleton, EmptyState, StatusPill…
  lib/                        api-client, storage, format
  store/                      profile store (persist + schema migration)
  styles/                     tokens.css, globals.css, motion.ts
```

## Boundaries enforced by tests

`tests/architecture.test.ts` fails if `shared/` imports from `src/` or `server/`, if `src/` imports
`server/`, or if any file outside `server/adapters` calls `fetch` to an external host.
