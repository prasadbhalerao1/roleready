# Implementation specification

This is the single source of truth for *what* to build. Names, IDs, formulas and contracts here are
binding; code must match them. If something must change, change this file in the same commit.

---

## 1. Domain model (`shared/domain`, `shared/schemas`)

```ts
type RoleId = string; // slug from shared/knowledge/roles/*.json — validated against the loaded catalogue (no hard-coded union)
type SkillCategory = "foundations" | "language" | "backend" | "data" | "infra" | "quality" | "frontend" | "ai" | "ml" | "design";
type Tier = "core" | "supporting" | "advanced";

interface Skill { id: SkillId; name: string; aliases: string[]; category: SkillCategory;
  description: string; prerequisiteIds: SkillId[]; estimatedHours: [min: number, max: number];
  detectable: boolean;            // false → "Can't be detected from code" (e.g. system-design)
  resourceIds: ResourceId[]; projectIds: ProjectId[]; }
interface RoleRequirement { skillId: SkillId; tier: Tier; importance: 1|2|3|4|5; targetLevel: "awareness"|"working"|"strong"; why: string }  // why = role-specific sentence
interface Role { id: RoleId; name: string; summary: string; languages: string[]; requirements: RoleRequirement[] }

type EvidenceLevel = "not-observed" | "claimed" | "dependency" | "implementation" | "tested" | "proof-checked";   // ordered ladder (D-004, D-037)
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

## 2. Knowledge base (`shared/knowledge/`) — curated content as code

Source of truth for roles, skills, prerequisites, resources, projects and evidence rules. JSON files validated by zod
schemas in `shared/schemas/knowledge.ts`; `shared/knowledge/index.ts` exposes typed loaders. **Adding a role = adding
files, no code changes.**

```
shared/knowledge/
  catalog.json                 dataset version, generatedAt, roles {slug,name,summary}[], project slugs[] (D-043)
  skills.json                  {slug, name, description, domain, aliases[], prerequisites:[{slug, strength:"required"|"recommended"}], estimatedHours:[min,max], detectable, tasks[3], resourceSlugs[]}
  resources.json               {slug, title, provider, type, url, costStatus, level, language, lastVerifiedAt, skillSlugs[], notes}
  evidence-rules.json          generic detector rules (see §3.3)
  roles/<role>.json            {slug, name, summary, languages[], phases:[{id,title,summary,skillSlugs[]}], requirements:[RoleRequirement]}
  projects/<project>.json      {slug, title, roleSlugs[], type:"practice"|"industry", difficulty, hours, problem, outcome, scope,
                                skillSlugs[], milestones:[{seq,title,description,tasks[],acceptanceCriteria:[{criterion,verification}]}],
                                stretchGoals[], proofCriteria:[{id,label,skillSlugs[],anyOf: Matcher[]}], datasetUrl?}
```

**Initial content** is imported from the curated seed in `research/knowledge-seed/roleready_seed.json` (3 roles, 57 skills,
58 prerequisite links, 31 resources, 16 projects — 6 backend, 5 AI engineer, 5 ML specialist — 32 evidence rules) by a
one-off script `scripts/import-knowledge-seed.mjs` (committed for traceability; reads the local seed, writes the files
above). The import must then be **reviewed and completed by hand**:
- rewrite generic rationales ("Testing is used in this role.") into role-specific `why` sentences;
- add `mongodb` and `websockets` skills (+ aliases, prerequisites, rules) if absent, and `phases` (4–6) per role;
- add 3 `tasks` per skill and `proofCriteria` (≥ 4) per industry project (practice projects: ≥ 2);
- set `lastVerifiedAt` only for links actually checked (HEAD request in `scripts/verify-resources.mjs`); drop dead links.
Role slugs: `backend-developer`, `ai-engineer`, `ml-specialist`.

**Integrity tests** (`shared/knowledge/knowledge.test.ts`): every file passes its schema; slugs unique; all references
resolve; prerequisite graph acyclic; every role requirement's prerequisites are also reachable; phases contain each
required skill exactly once and respect prerequisite order; each industry project has 6 milestones and ≥ 4 proof criteria;
every evidence rule targets an existing skill and compiles (patterns valid).

**Delivery:** the backend imports the whole catalogue; the frontend loads `skills.json` + the selected role and its projects
via dynamic `import()` (one chunk per role), so first load carries no curriculum data.

**Demo profile, sample resume and sample JD:** see docs/DEMO.md.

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

### 3.3 Detectors — a generic rule engine over `evidence-rules.json`

`shared/domain/detectors/engine.ts` evaluates rules against a `RepoSnapshot`; no skill-specific code. Rule shape:
```ts
{ key: string; skill: SkillSlug; evidenceType: "dependency"|"implementation"|"testing"|"workflow"|"artifact";
  strength: "weak"|"medium"|"strong"; weight: 1|2|3;
  dependencies?: string[];        // manifest package names (npm, pip, pyproject, maven, go)
  pathPatterns?: string[];        // globs over the file tree
  contentPatterns?: string[];     // literal/regex tokens searched in SAMPLED file contents only
  requires?: string[];            // other rule keys that must also match (e.g. implementation needs the dependency)
  caveat: string }                // shown in the UI next to the finding
```
Mapping to the evidence ladder: `dependency` → **dependency**; `implementation`/`artifact`/`workflow` (path + content match)
→ **implementation**; `testing` rule matched for a skill that also has implementation → **tested**. README alias mentions →
**claimed** (weak). A dependency alone never yields implementation (D-037).

**Content sampling (bounded):** per repo, choose ≤ 12 source files whose paths match any rule's `pathPatterns` (prefer
`src/`, `routes/`, `services/`, `middleware/`, `*train*`, `*serve*`, tests), each ≤ 30 KB, skip binaries/notebook outputs,
and fetch them in the same aliased GraphQL batch as nested manifests (§3.1). Notebooks: only path/size signals, never
executed or parsed beyond JSON cell sources ≤ 30 KB. Content is matched in memory and discarded; only `{rule, path, line}`
is kept as the citation.

Starter rules come from the seed (32) plus additions needed for MongoDB, WebSockets, Kafka, Upstash, Next.js app dir,
notebooks and ML pipelines (`Pipeline`, `ColumnTransformer`, `cross_val_score`, `train_test_split`, `joblib.dump`, MLflow,
Evidently). Activity facts (distinct commit days, PR count) are repo-level context, never a skill level.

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
`TIER = { core: 3, supporting: 2, advanced: 1 }` (× role `importance`/5 as a 0.2–1.0 fine-tuner), `JD_BOOST = { must: 0.5, mentioned: 0.25, none: 0 }`,
`GAP = { "not-observed": 1, claimed: 0.85, dependency: 0.65, implementation: 0.3, tested: 0.1, "proof-checked": 0 }`.

`priority(skill) = TIER[req.tier] × (req.importance / 5) × (1 + JD_BOOST[emphasis]) × GAP[effectiveLevel]`, rounded to 2 dp.
**Displayed band** (categorical, D-036): **Critical** = core skill + JD `must` + level ≤ dependency; **High** = core skill with
level ≤ dependency, or a prerequisite blocking a Critical skill; **Medium** = supporting skill or JD `mentioned`; **Later** =
advanced and not in the JD. Numbers order the list; bands are what the student sees.
`effectiveLevel` = highest evidence level; user override "known" ⇒ treat as `claimed` (self-report never exceeds claimed).

Roadmap: Kahn topological sort over the role's required skills (+ transitive prerequisites marked "prerequisite");
ties broken by priority desc, then name. Status: `done` if level ≥ implementation; `in-progress` if override; `locked` if any
required prerequisite is below `dependency` and not done; `next` = the single highest-priority unlocked non-done skill; else `gap`.
`reasons[]` are generated strings, e.g. "Core for Backend", "JD says must have (\"Redis\")", "Only claimed on resume".
Cycle in data ⇒ throw in tests (data test guarantees DAG).

Recommendation: for each project of the role, `score = Σ priority(s) for s in project.skillIds where level < implementation`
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
| `GET /api/health` | – | `{ status:"ok", version, github:boolean, ai:boolean, db:boolean, tracing:boolean }` | – |
| `POST /api/github/repos` | `{ username }` (`^[a-zA-Z0-9-]{1,39}$`, no leading/trailing/double hyphen) | `{ username, avatarUrl?, repos: {name, pushedAt, language?, archived, description}[], suggested: string[] }` (auto-selection §3.4) | 400, 404 user, 429, 503 |
| `POST /api/github/analyze` (streams `application/x-ndjson`: `{type:"progress",stage,done,total}` lines, then `{type:"result",data}`; non-streaming clients get the final JSON with `Accept: application/json`) | `{ username, roleId, repoNames: string[1..10] }` (repo name `^[\w.-]{1,100}$`) | `AnalysisResult { username, analyzedAt, repos: RepoSummary[], evidence: Evidence[], partial: boolean, notes: string[] }` | same |
| `POST /api/github/proof` | `{ username, projectId, repoUrl (https://github.com/<user>/<repo>), demoUrl? (https) }` | `ProofResult` (+ `upgradesSkills`, `upgradedSkillIds`; guard failures are reported inside the result, not as an error) | same |
| `POST /api/ai/jd` | `{ roleId, text (40..12000 chars) }` | `{ requirements: JdRequirement[], unmapped: string[], mode:"ai"|"keyword", note? }` | 400, 429 |
| `POST /api/ai/briefing` | `{ roleId, weeklyHours, topGaps: {skillId, band, reasons[]}[≤5], strengths: {skillId, level, evidenceId}[≤8], nextSkillId?, recommendedProjectId? }` | `{ paragraphs: string[1..4], citations: string[], mode:"ai"|"template" }` | 400, 429 |

Error body always `{ error: { code, message, requestId, retryAfterSeconds? } }`. All contracts live in `shared/schemas/{common,evidence,github,ai,proof,receipt,profile}.ts`. Codes listed in `backend/src/lib/app-error.ts`.

---

## 7. Screens (`frontend/src/pages`) — see DESIGN.md for look

1. **Landing `/`** — H1 "Know where you stand.", sub "Your code says more than a questionnaire.", role select, GitHub
   username field (primary CTA "Analyse my GitHub"), secondary "Explore a demo profile". Below: 3-step "How it works"
   (Connect → See your evidence → Build the proof), a visual sample of an evidence card with file citation, privacy line.
2. **Analyze `/analyze`** — repo picker (auto-selected 10, toggles), optional context accordion: resume upload / paste,
   JD paste, "skills I know" combobox. CTA "Build my roadmap". Then the 3-stage progress sequence (Fetching repos →
   Reading your code → Mapping to {role}) with `aria-live` updates; skeletons sized like results.
3. **Dashboard `/dashboard`** — **Evidence Map** (repos ↔ skills, DESIGN.md §Signature), next action card, evidence summary counts (Proof-checked / Built / Used / Claimed / Not observed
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

## 9. Roadmaps — one graph, two lenses

**Data:** each role has `phases: {id, title, summary, skillIds}[]` (4–6) in `shared/data/roles.ts`; integrity test: every
required skill in exactly one phase, every prerequisite in the same or an earlier phase. Content is original.

**Lens A — Role roadmap (generic):** the full curated graph of a role, identical for everyone. Public routes
`/roadmaps/:roleId` and `/roadmaps/:roleId/:skillId`, prerendered to HTML (T-31B) for crawlers; no sign-in needed.
**Lens B — My path (personalised):** the same nodes and positions with `buildRoadmap()` output overlaid: status per node,
"You are here" marker on the `next` skill, an ordered **path line** through the next ≤ 8 skills by priority, done nodes
dimmed (still readable, ≥ 4.5:1), "From your JD" badge on JD-emphasised skills, unmapped JD terms listed beside the map.
Same layout in both lenses so switching never moves nodes — only colour, opacity, badges and the path line change.

**Layout (`frontend/src/features/roadmap/layout.ts`, pure, tested, no layout library):** vertical spine of numbered
phases top → bottom; each phase's skills branch alternately left/right in prerequisite order; bezier connectors coloured
per phase (`--phase-n` + number); prerequisite edges across phases drawn as thin dashed lines. Deterministic coordinates
from data, so the generic page can be prerendered as static SVG.

**Views (Radix tabs):** **Map** (spine canvas, React Flow for zoom/pan/fit/fullscreen; default ≥ 768 px), **Timeline**
(phases as week bands from weekly hours, `shared/domain/roadmap/schedule.ts`, never exceeds hours/week), **List**
(grouped by phase; default < 768 px and the accessible equivalent).

**Opening animation (all steps ≤ 300 ms, reduced motion → final state):** spine line grows phase by phase (each segment
200 ms); phase badge pops (scale .8 → 1, 160 ms); its skill branches draw (`stroke-dashoffset`, 240 ms) and nodes fade
in (160 ms), staggered 40 ms, phases chained. Only nodes in or near the viewport animate (IntersectionObserver); the rest
render in their final state. Lens switch: node colour/opacity 200 ms, path line draws 280 ms, "You are here" marker
drops in 200 ms. Node select: ring + scale 1.02 (160 ms); detail panel slides in 240 ms (bottom sheet on mobile).

**Detail panel:** summary, effort, *why this is here for you* (priority reasons; generic lens shows *why the role needs
it*), prerequisites (clickable), 3 tasks checklist, notes (≤ 2,000 chars, plain text), resources, evidence citations
(personal lens), actions "I know this" / "Start learning" → store → re-rank + path redraw.

**Keyboard:** nodes are buttons in phase order; arrow keys move along the spine/branches; Enter opens the panel; Escape
closes it and returns focus to the node.
