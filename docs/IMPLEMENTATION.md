# Implementation specification

This is the single source of truth for *what* to build. Names, IDs, formulas and contracts here are
binding; code must match them. If something must change, change this file in the same commit.

---

## 1. Domain model (`shared/domain`, `shared/schemas`)

```ts
type RoleId = "backend" | "ai-engineer" | "ml-specialist";
type SkillCategory = "foundations" | "language" | "backend" | "data" | "infra" | "quality" | "frontend" | "ai" | "ml" | "design";
type Importance = "core" | "important" | "optional";

interface Skill { id: SkillId; name: string; aliases: string[]; category: SkillCategory;
  description: string; prerequisiteIds: SkillId[]; estimatedHours: [min: number, max: number];
  detectable: boolean;            // false → "Can't be detected from code" (e.g. system-design)
  resourceIds: ResourceId[]; projectIds: ProjectId[]; }
interface RoleRequirement { skillId: SkillId; importance: Importance; why: string }  // why = one sentence, role-specific
interface Role { id: RoleId; name: string; summary: string; languages: string[]; requirements: RoleRequirement[] }

type EvidenceLevel = "not-seen" | "claimed" | "used" | "built" | "proof-checked";   // ordered ladder (D-004)
type EvidenceSource = "github" | "resume" | "self" | "proof-check";
interface Evidence { skillId: SkillId; level: EvidenceLevel; source: EvidenceSource; ruleId: string;
  repo?: string; path?: string; detail: string }   // detail: human sentence, e.g. "redis listed in package.json dependencies"

type JdEmphasis = "must" | "mentioned" | "none";
interface JdRequirement { skillId: SkillId; emphasis: JdEmphasis; quote: string; origin: "keyword" | "ai" }

type RoadmapStatus = "done" | "next" | "gap" | "locked" | "in-progress";
interface RoadmapItem { skillId: SkillId; status: RoadmapStatus; priority: number; order: number;
  reasons: string[]; blockedBy: SkillId[] }
```

Student state (`frontend/src/store`, persisted, schema `shared/schemas/profile.ts`, `version: 1`):
`{ version, roleId, githubUsername?, analysis?: AnalysisResult, resumeSkillIds: SkillId[], selfSkillIds: SkillId[],
jd?: { text: string; requirements: JdRequirement[]; unmapped: string[] }, skillOverrides: Record<SkillId,"in-progress"|"known">,
projects: Record<ProjectId, ProjectProgress>, updatedAt }`.
`ProjectProgress = { status: "not-started"|"in-progress"|"proof-checked"; milestonesDone: string[]; repoUrl?; demoUrl?; lastCheck?: ProofResult }`.

---

## 2. Static content (`shared/data/*.ts`) — exact IDs

**Skills (29).** Prerequisites in brackets. `detectable:false` marked ✱.

| ID | Name | Category | Prereqs |
|---|---|---|---|
| git | Git & GitHub | foundations | – |
| programming-fundamentals | Programming fundamentals | foundations | – |
| http | HTTP & the web | foundations | – |
| javascript | JavaScript | language | programming-fundamentals |
| typescript | TypeScript | language | javascript |
| python | Python | language | programming-fundamentals |
| nodejs | Node.js runtime | backend | javascript |
| rest-apis | REST API design | backend | http |
| express | Express / Fastify / Hono | backend | nodejs, rest-apis |
| sql | SQL | data | programming-fundamentals |
| postgresql | PostgreSQL | data | sql |
| orm | ORMs & data modelling | data | sql |
| authentication | Authentication & authorisation | backend | rest-apis |
| api-security | API security (validation, OWASP) | backend | authentication |
| caching-redis | Caching with Redis | data | rest-apis |
| message-queues | Queues & background jobs | backend | nodejs, caching-redis |
| rate-limiting | Rate limiting | backend | caching-redis |
| testing | Automated testing | quality | programming-fundamentals |
| ci-cd | CI/CD pipelines | infra | git, testing |
| docker | Docker & containers | infra | – |
| deployment | Cloud deployment | infra | docker |
| observability | Logging & observability | infra | deployment |
| mongodb | MongoDB | data | programming-fundamentals |
| websockets | Real-time with WebSockets | backend | http, nodejs |
| system-design ✱ | System design fundamentals | design | rest-apis, postgresql, caching-redis |
| react | React | frontend | javascript |
| nextjs | Next.js | frontend | react, nodejs |
| accessibility | Web accessibility | frontend | react |
| llm-apis | LLM APIs & prompting | ai | python |
| embeddings-vector-db | Embeddings & vector search | ai | llm-apis |
| rag | Retrieval-augmented generation | ai | embeddings-vector-db |
| ai-evaluation ✱ | LLM evaluation | ai | rag, testing |
| data-wrangling | Data wrangling (NumPy, pandas) | ml | python |
| statistics ✱ | Statistics & probability for ML | ml | programming-fundamentals |
| ml-fundamentals | Classical ML (scikit-learn) | ml | data-wrangling, statistics |
| model-evaluation | Model evaluation & validation | ml | ml-fundamentals |
| deep-learning | Deep learning (PyTorch / TensorFlow) | ml | ml-fundamentals |
| data-visualisation | Data visualisation | ml | data-wrangling |
| mlops | MLOps: serving, tracking, monitoring | ml | model-evaluation, docker, rest-apis |

(39 skills; keep all. `react`, `nextjs`, `accessibility` stay as shared nodes even though no current role requires them as core — they surface as strengths when found.) Each skill: 2–3 aliases, 1–2 sentence original description,
2–3 resources (official docs preferred: MDN, nodejs.org, postgresql.org/docs, redis.io/docs,
docs.docker.com, docs.github.com/actions, react.dev, nextjs.org/docs, ai.google.dev, owasp.org).

**Role requirements.**
- backend (deepest): core = git, http, rest-apis, nodejs, express, sql, postgresql, testing, authentication;
  important = typescript, orm, mongodb, caching-redis, docker, api-security, ci-cd, message-queues, rate-limiting, websockets, deployment, system-design;
  optional = observability. Languages: JavaScript, TypeScript, Python, Java, Go.
- ai-engineer: core = git, python, http, rest-apis, llm-apis, embeddings-vector-db, rag, testing; important = ai-evaluation,
  docker, deployment, sql, api-security, caching-redis; optional = observability, websockets. Languages: Python, TypeScript, JavaScript.
- ml-specialist: core = git, python, data-wrangling, statistics, ml-fundamentals, model-evaluation, sql, testing; important =
  deep-learning, data-visualisation, mlops, docker, rest-apis, deployment; optional = llm-apis, embeddings-vector-db.
  Languages: Python, Jupyter Notebook, R.

**Projects (7)** — each has: id, title, roleIds, difficulty, hours range, problem (2 sentences, realistic product
context), skillIds, requirements[], milestones[6] (`{id, title, tasks[3], deliverable}`), acceptanceCriteria
(grouped: functional / reliability / quality), stretchGoals[2–3], proofCriteria[] (see §4).

| ID | Title | Roles | Skills covered |
|---|---|---|---|
| api-rate-limiter | API Rate Limiter Service | backend | rest-apis, express, caching-redis, rate-limiting, testing, ci-cd, docker |
| url-shortener | Production URL Shortener | backend | rest-apis, postgresql, orm, caching-redis, authentication, testing, deployment |
| job-queue | Background Job Processing Service | backend | message-queues, caching-redis, postgresql, testing, observability, docker |
| rag-assistant | Citation-Grounded RAG Assistant | ai-engineer | llm-apis, embeddings-vector-db, rag, ai-evaluation, python, testing |
| ticket-triage | Support-Ticket Triage Service | ai-engineer | llm-apis, rest-apis, ai-evaluation, caching-redis, testing, deployment |
| churn-pipeline | Reproducible Churn-Prediction Pipeline | ml-specialist | data-wrangling, ml-fundamentals, model-evaluation, data-visualisation, testing, sql |
| model-serving | Model Serving & Drift Monitoring Service | ml-specialist | mlops, deep-learning, rest-apis, docker, model-evaluation, deployment |

**Demo profile, sample resume and sample JD:** see docs/DEMO.md (real analyser snapshot of the author's public repos,
labelled and dated; never calls GitHub at runtime).

---

## 3. GitHub analysis

### 3.1 Adapter (`backend/src/adapters/github`)
- `listRepos(username)` — GraphQL `user(login){ repositories(first:30, privacy:PUBLIC, ownerAffiliations:OWNER, isFork:false, orderBy:{field:PUSHED_AT,direction:DESC}) { nodes { name pushedAt primaryLanguage{name} isArchived } } }`.
- `fetchSnapshots(owner, names[≤10])` — ONE query with aliases `r0…r9`, each:
  `repository(owner,name){ name url pushedAt description isFork stargazerCount
  languages(first:8, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{name} } }
  readme: object(expression:"HEAD:README.md"){ ... on Blob { text byteSize } }
  pkg: object(expression:"HEAD:package.json"){ ... on Blob { text } }
  req: object(expression:"HEAD:requirements.txt"){ ... on Blob { text } }
  pyproject: object(expression:"HEAD:pyproject.toml"){ ... on Blob { text } }
  pom: object(expression:"HEAD:pom.xml"){ ... on Blob { text } }
  gomod: object(expression:"HEAD:go.mod"){ ... on Blob { text } }
  defaultBranchRef{ name target{ ... on Commit { oid history(first:100){ totalCount nodes{ committedDate author{ user{ login } } } } } } }
  pullRequests{ totalCount } }`.
  Also try `readme.md` lowercase only if `README.md` is null.
- **Monorepo manifests:** after the trees arrive, collect nested manifest paths (`**/package.json`, `**/requirements.txt`,
  `**/pyproject.toml`, `**/pom.xml`, `**/go.mod`; skip `node_modules`, `vendor`, `.venv`, `dist`, `build`, depth ≤ 3, max 4 per
  repo) and fetch them in **one more aliased GraphQL query** (`object(expression:"HEAD:backend/package.json")`). Total for
  10 monorepos stays ~13 requests. Each manifest is attributed by path, so citations read `repo / backend/package.json`.
- `fetchTree(owner, name, oid)` — REST `GET /repos/{owner}/{name}/git/trees/{oid}?recursive=1`; keep `path`, `type`, `size`; respect `truncated`.
- All calls: `AbortSignal.timeout(8000)`, 1 retry on 5xx/network with 300 ms jitter, **no retry on 4xx**.
  Map 404 → `AppError("GITHUB_USER_NOT_FOUND")`, 403/429 with rate headers → `GITHUB_RATE_LIMITED` (include reset time), others → `GITHUB_UNAVAILABLE`.
- Caps: README text truncated to 20 KB, manifest to 50 KB, tree to 5,000 entries; text never logged.

### 3.2 Snapshot (`shared/schemas/github.ts` → `RepoSnapshot`)
`{ name, url, pushedAt, description, languages: {name, bytes}[], readme?: string, manifests: { npm?: string; pip?: string; pyproject?: string; maven?: string; go?: string },
paths: {path, size}[], commitDates: string[], commitAuthors: string[], totalCommits, pullRequests, ownerLogin }`.

### 3.3 Detectors (`shared/domain/detectors`) — pure `(snapshot) => Evidence[]`
Rule IDs are stable and shown in the UI. Highest level per skill wins; all evidence items are kept for citations.

| Detector | Rule examples (ruleId → skill, level) |
|---|---|
| languages | `lang.<name>` → javascript/typescript/python … `used` if ≥ 5% of repo bytes |
| npm-deps | parse package.json deps+devDeps: `express|fastify|hono|koa`→express `used`; `pg|postgres|@prisma/client|drizzle-orm|typeorm|sequelize`→postgresql/orm `used`; `redis|ioredis|@upstash/redis`→caching-redis `used`; `mongoose|mongodb`→mongodb `used`; `socket.io|ws|socket.io-client`→websockets `used`; `bullmq|bull|amqplib|kafkajs`→message-queues `used`; `jest|vitest|mocha|supertest|@playwright/test`→testing `used`; `jsonwebtoken|passport|bcrypt|next-auth|@auth/core`→authentication `used`; `express-rate-limit|rate-limiter-flexible|@upstash/ratelimit`→rate-limiting `used`; `react`→react `used`; `next`→nextjs `used`; `zod|joi|helmet`→api-security `used`; `pino|winston|@opentelemetry/api`→observability `used` |
| python-deps | requirements/pyproject: `fastapi|flask|django`→rest-apis `used`; `openai|google-genai|anthropic|langchain`→llm-apis `used` (npm: `openai|@google/genai|@anthropic-ai/sdk|langchain` too); `chromadb|faiss-cpu|pinecone|qdrant-client|pgvector`→embeddings-vector-db `used`; `pytest`→testing `used`; `psycopg|sqlalchemy`→postgresql/orm `used`; `numpy|pandas|polars`→data-wrangling `used`; `scikit-learn|sklearn|xgboost|lightgbm`→ml-fundamentals `used`; `torch|tensorflow|keras|jax`→deep-learning `used`; `matplotlib|seaborn|plotly`→data-visualisation `used`; `mlflow|wandb|bentoml|onnxruntime|evidently`→mlops `used`; `pymongo`→mongodb `used` |
| structure | paths: `routes/|controllers/|api/` + server dep → rest-apis `built`; `prisma/schema.prisma` containing provider postgresql, `migrations/`, `*.sql` → postgresql `built`; `Dockerfile`, `docker-compose.y*ml` → docker `built`; `.github/workflows/*.y*ml` → ci-cd `built`; `middleware/auth*`, `auth/` → authentication `built`; `queue|worker|jobs/` dirs + queue dep → message-queues `built`; `components/*.tsx|jsx` + react → react `built`; `app/**/page.tsx` → nextjs `built`; `*rag*|*retriev*|*embed*` + vector dep → rag `built` |
| ml-structure | paths: `*.ipynb` (≥ 2 non-empty notebooks) → data-wrangling `used`; `train*.py`, `models/`, `pipeline*.py` + ML dep → ml-fundamentals `built`; `eval*.py`, `metrics*`, `*confusion*` → model-evaluation `built`; `serve*.py`/`app.py` + model dep + API dep → mlops `built`; `Dockerfile` + model dep → mlops `used` |
| tests | test files `**/*.test.*`, `**/*.spec.*`, `tests/**`, `test_*.py` with **size ≥ 200 bytes** (empty files ignored) → testing `built`; if also CI workflow present → testing evidence detail notes "runs in CI" |
| readme | README mentions of skill aliases (word-boundary match) → `claimed` with source github (weak); README length < 300 chars adds a "thin README" note, no level |
| activity | not a skill: produces repo-level facts (distinct commit days, first/last commit, PR count) shown on the repo card |

### 3.4 Repo auto-selection
Score = `recency (days since push, newer better) + 2 × (primaryLanguage ∈ role.languages) + 1 × (size > 0) − 3 × isArchived`; exclude forks and empty repos;
take top 10. The UI lets the student toggle repos before analysis; max 10 enforced by schema.

---

## 4. Proof Check (`shared/domain/proof`)

Input: project, snapshot of the submitted repo, `githubUsername`. Output `ProofResult = { projectId, repo, checkedAt, criteria: ProofCriterionResult[], summary: {found, partial, missing}, guardFailures: string[] }`.

Guards (any failure → result shows guard banner, no skill upgrades):
- `guard.owner` — repo owner login equals the profile username (case-insensitive).
- `guard.not-fork` — repo is not a fork.

Generic criteria (all projects): `proof.readme-sections` (README has ≥2 of headings: setup/installation, usage/api, design/architecture, testing),
`proof.tests-present` (non-empty test files), `proof.ci` (workflow file), `proof.commit-spread` (commits on ≥ 3 distinct UTC days → found; 2 → partial),
`proof.deployed` (demoUrl given and the server's HEAD request returns 2xx/3xx within 5 s → found; not given → missing; failing → partial).

Project-specific (`proofCriteria` in data, each = `{ id, label, skillIds, anyOf: Matcher[] }`, Matcher = `{dep}` | `{path}` | `{readmeTerm}`):
- api-rate-limiter: redis dep; rate-limit implementation path (`*rate*limit*`, `*limiter*`, `*token*bucket*`); README mentions `429`; docker file.
- url-shortener: db dep (pg/prisma/drizzle); redis dep; auth dep; README mentions `expire` or `ttl`.
- job-queue: queue dep; worker path; retry term in README (`retry`/`backoff`); docker.
- ticket-triage: llm dep; API framework dep; eval path or README `precision`/`recall`; README mentions `routing` or `triage`.
- churn-pipeline: `scikit-learn` + `pandas` deps; `*train*`/`pipeline` path; metrics/eval path or README `ROC`/`F1`; README mentions `data card` or `reproduc`.
- model-serving: `fastapi|flask|bentoml` + `torch|tensorflow|onnxruntime|scikit-learn` deps; Dockerfile; README mentions `drift` or `monitoring`.
- rag-assistant: llm dep; vector dep; eval path (`eval*`) or README term `evaluation`; README mentions `citation`.

When ≥ 70% of criteria are `found` and guards pass, every skill in `project.skillIds` with a found criterion gets an
`Evidence{level:"proof-checked", source:"proof-check", ruleId:criterion.id, path}`. Below 70%: shown as progress, no upgrade.
`deployed` uses a HEAD request only to the student-supplied https URL; block private/loopback IPs (SSRF guard, see SECURITY.md).

---

## 5. Engine (`shared/domain/priority`, `roadmap`, `recommend`)

Weights (`shared/constants/weights.ts`, each with a one-line rationale comment):
`IMPORTANCE = { core: 3, important: 2, optional: 1 }`, `JD_BOOST = { must: 0.5, mentioned: 0.25, none: 0 }`,
`GAP = { "not-seen": 1, claimed: 0.85, used: 0.6, built: 0.25, "proof-checked": 0 }`.

`priority(skill) = IMPORTANCE[req.importance] × (1 + JD_BOOST[emphasis]) × GAP[effectiveLevel]`, rounded to 2 dp.
`effectiveLevel` = highest evidence level; user override "known" ⇒ treat as `claimed` (self-report never exceeds claimed).

Roadmap: Kahn topological sort over the role's required skills (+ transitive prerequisites marked "prerequisite");
ties broken by priority desc, then name. Status: `done` if level ≥ built; `in-progress` if override; `locked` if any
prerequisite is below `used` and not done; `next` = the single highest-priority unlocked non-done skill; else `gap`.
`reasons[]` are generated strings, e.g. "Core for Backend", "JD says must have (\"Redis\")", "Only claimed on resume".
Cycle in data ⇒ throw in tests (data test guarantees DAG).

Recommendation: for each project of the role, `score = Σ priority(s) for s in project.skillIds where level < built`
minus `0.5 × count(prerequisites of project skills that are locked)`; pick max; tie → fewer hours. Return
`{ projectId, score, covers: SkillId[], because: string }`.

JD keyword matcher (`shared/domain/skills/match-jd.ts`): normalise text (lowercase, unicode NFKC, collapse spaces),
word-boundary regex per alias (escape regex chars; treat `c++`, `node.js`, `ci/cd` correctly; `go` only as `golang` or
`go (language)` to avoid "go-getter"), emphasis `must` if within the same sentence as `must|required|mandatory|strong`,
`mentioned` otherwise. Unmapped: capitalised tech-like tokens and known-but-unsupported terms (`kafka`, `kubernetes`,
`graphql`, `aws`, `gcp`) not in taxonomy → `unmapped[]`.

Resume extraction (`frontend/src/features/onboarding/resume`): pdf.js text → same alias matcher → `claimed` suggestions the
student confirms with checkboxes. Scanned/empty PDF (< 50 chars text) → friendly message + paste box. Max 5 MB, MIME
`application/pdf` and magic bytes `%PDF-`.

---

## 6. API contracts (`shared/schemas`, all `z.strictObject`)

| Route | Request | Response 200 | Errors |
|---|---|---|---|
| `GET /api/health` | – | `{ status:"ok", version, github:boolean, ai:boolean, tracing:boolean }` | – |
| `POST /api/github/repos` | `{ username }` (`^[a-zA-Z0-9-]{1,39}$`, no leading/trailing/double hyphen) | `{ repos: {name, pushedAt, language?, archived}[] }` | 400, 404 user, 429, 503 |
| `POST /api/github/analyze` (streams `application/x-ndjson`: `{type:"progress",stage,done,total}` lines, then `{type:"result",data}`; non-streaming clients get the final JSON with `Accept: application/json`) | `{ username, roleId, repoNames: string[1..10] }` (repo name `^[\w.-]{1,100}$`) | `AnalysisResult { username, analyzedAt, repos: RepoSummary[], evidence: Evidence[], partial: boolean, notes: string[] }` | same |
| `POST /api/github/proof` | `{ username, projectId, repoUrl (https://github.com/<user>/<repo>), demoUrl? (https) }` | `ProofResult` | same + 422 guard |
| `POST /api/ai/jd` | `{ roleId, text (40..12000 chars) }` | `{ requirements: JdRequirement[], unmapped: string[], mode:"ai"|"keyword", note? }` | 400, 429 |
| `POST /api/ai/briefing` | `{ roleId, topGaps: {skillId, priority, reasons[]}[≤5], strengths: {skillId, level, evidenceId}[≤8], recommendedProjectId }` | `{ paragraphs: string[1..4], citations: string[], mode:"ai"|"template" }` | 400, 429 |

Error body always `{ error: { code, message, requestId } }`. Codes listed in `backend/src/lib/app-error.ts`.

---

## 7. Screens (`frontend/src/pages`) — see DESIGN.md for look

1. **Landing `/`** — H1 "Know where you stand.", sub "Your code says more than a questionnaire.", role select, GitHub
   username field (primary CTA "Analyse my GitHub"), secondary "Explore a demo profile". Below: 3-step "How it works"
   (Connect → See your evidence → Build the proof), a visual sample of an evidence card with file citation, privacy line.
2. **Analyze `/analyze`** — repo picker (auto-selected 10, toggles), optional context accordion: resume upload / paste,
   JD paste, "skills I know" combobox. CTA "Build my roadmap". Then the 3-stage progress sequence (Fetching repos →
   Reading your code → Mapping to {role}) with `aria-live` updates; skeletons sized like results.
3. **Dashboard `/dashboard`** — **Evidence Map** (repos ↔ skills, DESIGN.md §Signature), next action card, evidence summary counts (Proof-checked / Built / Used / Claimed / Not seen
   — counts, no %), top 3 gaps with "why", recommended project card, AI briefing panel (labelled AI or template),
   repo cards with activity facts, reset/export buttons.
4. **Roadmap `/roadmap`** — React Flow DAG (lazy chunk) + list view toggle (list is default under 768 px), legend with
   icons+text, filters (status, category), node click → skill drawer (Radix Dialog): what/why/why-for-you, prerequisites,
   effort, resources, evidence list with repo/path citations, actions "I know this" / "Start learning".
5. **Projects `/projects`** — cards (role, difficulty, hours, skills covered, "Recommended because…").
6. **Project workspace `/projects/:id`** — brief, milestones checklist (sequential unlock), acceptance criteria (separate
   from milestones), Proof Check form (repo URL, demo URL) → per-criterion results with citations, then skills updated.
7. **Receipt `/receipt#r=…`** — read-only proof receipt; "Generated by RoleReady from public GitHub data on {date}.
   Signals, not a grade."
8. **404** and an app-level error boundary with recovery.

---

## 8. Accounts and persistence — "Sign in with GitHub" (guest mode remains)

Identity: GitHub App **RoleReady Placement** (client ID in `GITHUB_CLIENT_ID`, secret in `GITHUB_CLIENT_SECRET`), callback
URLs `https://roleready-web.vercel.app/api/auth/github/callback` and `http://localhost:5173/api/auth/github/callback`
(both reach the backend through the frontend's `/api` proxy). The app requests **no permissions**: we only learn who the
user is. The user's GitHub token is used once to call `GET /user` and is **never stored**. Repository analysis always
uses our server-side read-only PAT against **public** data.

Flow (`backend/src/services/auth/*`):
1. `GET /api/auth/github/start?returnTo=/dashboard` → create `state` (32 random bytes) + PKCE `code_verifier`; store both in
   a short-lived `__Host-rr_oauth` cookie (HttpOnly, Secure, SameSite=Lax, 10 min, HMAC-signed with `SESSION_SECRET`);
   302 to `https://github.com/login/oauth/authorize?client_id&redirect_uri&state&code_challenge&code_challenge_method=S256`.
   `returnTo` must be a same-site relative path (allowlist regex) — no open redirects.
2. `GET /api/auth/github/callback?code&state` → constant-time compare state with cookie; POST
   `https://github.com/login/oauth/access_token` (client id/secret, code, code_verifier, redirect_uri); `GET https://api.github.com/user`
   → upsert `users(github_id, login, name, avatar_url)`; discard the GitHub token; create session; clear oauth cookie;
   302 to `returnTo`. Any failure → 302 `/login?error=<code>` (no details leaked).
3. Session: opaque 32-byte token in `__Host-rr_session` (HttpOnly, Secure, SameSite=Lax, Path=/, 30-day rolling); DB stores SHA-256 only.

**Tables** (`backend/src/db/schema.ts`, Drizzle; migrations in `backend/drizzle/`):
- `users(id uuid pk, github_id bigint unique not null, login text not null, name text, avatar_url text, created_at, last_login_at)`
- `sessions(token_hash text pk, user_id uuid fk→users on delete cascade, expires_at timestamptz, created_at)` + index `user_id`
- `profiles(user_id uuid pk fk, data jsonb not null, version int not null default 1, updated_at)` — `data` zod-validated on read/write
- `proof_checks(id uuid pk, user_id uuid fk, project_id text, repo text, result jsonb, created_at)` + index `(user_id, created_at desc)` — append-only

**Routes**

| Route | Request | Response | Notes |
|---|---|---|---|
| `GET /api/auth/github/start` | `?returnTo` | 302 to GitHub | 503 `ACCOUNTS_UNAVAILABLE` if DB or app credentials missing |
| `GET /api/auth/github/callback` | `?code&state` | 302 | state + PKCE verified |
| `POST /api/auth/logout` | – | 204 | deletes session, clears cookie |
| `GET /api/auth/me` | – | `{user:{id,login,name,avatarUrl}}` or 401 | |
| `DELETE /api/account` | – | 204 | deletes user + cascade (right to erasure) |
| `GET /api/profile` | – | `{data, version}` or 404 | |
| `PUT /api/profile` | `{data, version}` | `{version}` | `UPDATE … WHERE user_id=$1 AND version=$2`; 0 rows → 409 `{current}` |
| `GET /api/proof-checks` | `?projectId` | `{items ≤ 50}` | own rows only |

Signed-in users: the analysed username is their GitHub `login` (ownership guard is now **proven**). Guests: type any
username (fallback mode), progress in localStorage, Proof Check guard compares against the typed username and the UI
labels results "unverified owner". `POST /api/github/proof` records history when a session exists.

**Client:** `frontend/src/features/account/*` — "Sign in with GitHub" button (plain link to `/api/auth/github/start`),
avatar menu (logout, delete account), `/login` page with error messages. `frontend/src/store/sync.ts`: on sign-in, if
server profile missing → upload guest data; if both exist and differ → dialog "Keep account progress" / "Replace with this
device" (default keep). Debounced saves (1.5 s); 409 → same dialog.

## 9. Roadmap canvas (replaces the plain DAG view of §7.4)

Data: each role has `phases: {id, title, summary, skillIds}[]` (4–6 phases) in `shared/data/roles.ts`; integrity test: every
required skill in exactly one phase, and every prerequisite in the same or an earlier phase.

Views (tabs, `role="tablist"`): **Mind map** (default ≥ 768 px), **Timeline**, **List** (default < 768 px).
- Mind map: React Flow, custom nodes — role card (left, title + one-line goal), phase nodes (number badge + title +
  "≈ N–M weeks" from Σ skill hours ÷ weekly hours), skill leaves (name + status icon). Bezier edges coloured per phase
  (`--phase-1..6` tokens, each ≥ 3:1 vs bg, always paired with the number). Controls: zoom −/+, %, fit view, fullscreen,
  reset. Nodes are focusable; Enter opens the panel; arrow keys move between siblings.
- Timeline: phases as horizontal bands across weeks computed from the student's weekly hours (`shared/domain/roadmap/schedule.ts`, pure, tested: never exceeds hours/week, respects order).
- List: ordered, grouped by phase, same status pills.
- **Detail panel** (right side ≥ 1024 px, bottom sheet below): phase or skill details — summary, effort, "Why this is here
  for you" (priority reasons), tasks checklist (from skill data, persisted), personal notes (textarea, ≤ 2,000 chars,
  persisted, plain text), resources, evidence citations, actions "I know this" / "Start learning".
Weekly hours: chip selector on Analyze page (`<5`, `5–10`, `10–20`, `20+`; default 5–10) stored in profile.
