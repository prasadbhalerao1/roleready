# Decision log

Each entry: decision · alternatives considered · why. Newest at the bottom. Add an entry whenever a
choice is made that a reviewer might question.

| ID | Decision | Alternatives | Why |
|---|---|---|---|
| D-001 | GitHub is the **primary** evidence source; resume = claims, JD = requirements | Resume-first intake; self-rating questionnaire | Code a student wrote is far stronger evidence than self-description. Separating the three roles prevents a resume mention from ever counting as proof. |
| D-002 | Deterministic engine decides every status, priority and order | LLM-generated roadmap | Reproducible, testable to 100%, explainable line by line, works without any API key. |
| D-003 | Priority = `importance × (1 + jdBoost) × gapFactor`, constants in `shared/constants/weights.ts` with a rationale per value | Opaque ML score; percentage readiness | Transparent planning heuristic, not a prediction. Every factor is shown in the UI ("why is this first?"). |
| D-004 | Evidence depth ladder: Not seen < Claimed < Used < Built < Proof-checked | Binary have/missing | A dependency in package.json is exposure, not mastery; implementation files and tests are stronger. The ladder makes that honest distinction visible. |
| D-005 | Public GitHub via a **server-held, read-only token**; never a token in the browser | Ask students for a PAT; unauthenticated calls | Students should never handle tokens. Unauthenticated limit (60/h/IP) would break live demos; server token gives 5,000/h and stays secret. |
| D-006 | One aliased **GraphQL** query for all selected repos + one REST recursive tree per repo | REST per resource (~7 calls/repo) | ~11 requests for 10 repos instead of ~70: faster, cheaper, rate-limit safe. GraphQL has no recursive tree, so REST is used only there. |
| D-007 | Cache repo snapshots by `owner/name@pushedAt` (LRU + TTL) | Time-only TTL; no cache | Content-addressed key: automatically invalidated when the student pushes, free otherwise. |
| D-008 | Hono, one app for Vercel functions and a Node container | Express; Next.js API routes | Web-standard, ~14 KB, first-class Vercel adapter and Node server; built-in secure-headers, CSRF and body-limit middleware avoid extra dependencies. |
| D-009 | Vite SPA instead of Next.js | Next.js App Router | All decision logic runs client-side or in 4 API routes; SSR adds weight without user value. Smaller first load, simpler deployment. |
| D-010 | Gemini only for (a) JD requirement extraction with verbatim-quote grounding, (b) plain-language briefing citing computed evidence IDs | AI chat; AI roadmap; no AI | These are language tasks where an LLM genuinely adds value; both are validated and both have deterministic fallbacks. Chat would invite unverifiable advice. |
| D-011 | Small in-house AI orchestrator (guard → prompt → call → validate → ground → fallback) + Langfuse tracing; **no LangChain/LangGraph** | LangChain / LangGraph | Two single-step, schema-bound calls do not need a graph runtime; those frameworks would add megabytes of dependencies and cold-start latency for no behavioural gain. Langfuse still gives production observability. |
| D-012 | Private repos are future scope via a read-only GitHub App (metadata + contents: read) | OAuth App; PAT paste | GitHub Apps give fine-grained, per-repo, revocable access. Not built for the hackathon; designed so only the adapter's auth changes. |
| D-013 | Resume text never leaves the browser and is never sent to the LLM | Server-side parsing | Personal data minimisation: parsing with pdf.js locally; only confirmed skill IDs are stored. |
| D-014 | localStorage persistence with zod-validated, versioned schema; no accounts | Database + auth | No personal data on our servers; refresh-safe; reset button deletes everything. Corrupt or old data is migrated or discarded safely. |
| D-015 | Proof Receipt encoded in the URL fragment (`#r=`), validated with zod on open | Server-stored receipts | Shareable without storing personal data server-side; fragment is never sent to servers or logs. |
| D-016 | `wouter` + `zustand` instead of React Router + Redux | Heavier standard libs | ~2 KB + ~1 KB; the app has 8 routes and one store. |
| D-017 | Static content as typed `.ts` modules validated by zod in a test | JSON files | Type-safe IDs (skill/project references checked at compile time) and a test that fails on dangling references or prerequisite cycles. |
