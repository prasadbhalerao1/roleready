# Product differentiation: why RoleReady is more than a prompt

The question we design against: *"Why not paste my resume and GitHub link into ChatGPT or Claude and ask?"*
A capable LLM can read code and give an opinion. RoleReady's value is the **integrated, repeatable, evidence-grounded
workflow** around that: structured evidence, a deterministic engine, a roadmap tied to real gaps, projects with
acceptance criteria, and an independent Proof Check that feeds back into the assessment.

## 1. The problem with the conventional approach

- **Resumes are self-reported.** Campus screening and most "readiness" tools score what students *say*.
- **One-off LLM answers are not repeatable.** The same profile can get a different verdict on each run, and the
  answer rarely says which file supports which claim.
- **Generic advice.** "Learn DSA, build projects" does not tell a student which gap matters most for *their* target
  role, in what order, or how they will know they closed it.
- **No closing of the loop.** Nothing checks the project the student builds next.

## 2. What RoleReady does differently

| Step | What happens | Where it lives |
|---|---|---|
| Evidence collection | Public repos are read (never run): manifests, file paths, sampled source, tests, CI, activity | `backend/src/modules/github/adapter/*`, `shared/domain/detectors/*` |
| Rule-based detection | 86+ data-driven rules in `shared/knowledge/evidence-rules.json`; each finding records `ruleId`, `repo`, `path`, optional `line` and a **caveat** (what it does not prove) | `shared/domain/detectors/engine.ts` |
| Evidence ladder | not observed < claimed < dependency < implementation < tested < proof-checked; resume and "I know this" are capped at *claimed* | `shared/constants/evidence.ts`, `shared/domain/evidence/merge.ts` |
| Priority | `tier × importance/5 × (1 + JD boost) × gap factor`, shown as bands with human reasons | `shared/domain/priority/*` |
| Roadmap | Kahn topological sort over prerequisites, grouped into role phases, scheduled at the student's weekly hours | `shared/domain/roadmap/*` |
| Projects | 16 industry-style briefs with milestones, tasks, acceptance criteria and machine-checkable proof criteria | `shared/knowledge/projects/*.json`, `shared/domain/recommend/recommend-project.ts` |
| Proof Check | The submitted repo is evaluated against the project's criteria with owner and fork guards; 70% found upgrades the covered skills to *proof-checked* | `shared/domain/proof/*`, `backend/src/modules/proof/*` |
| Proof Receipt | A shareable, tamper-evident (schema-validated) link stating what was found and its limits | `shared/domain/receipt/codec.ts`, `frontend/src/pages/Receipt.tsx` |

**AI reads and explains; code decides.** Gemini (or the student's own provider) only extracts JD requirements,
each with a quote that must appear in the JD text, and rephrases computed facts into a briefing whose citations must
be real evidence ids. Every AI output is schema-validated and grounded, and the app labels when a template or
keyword fallback was used (`backend/src/modules/ai/orchestrator.ts`, `docs/AI_ORCHESTRATION.md`).

## 3. Architecture supporting the claims

- Pure, shared engine: `shared/domain/**` (100% line coverage gate) runs identically on the server and in the browser
  (`frontend/src/features/profile/derive.ts`), so every screen agrees on a skill's level.
- Streamed analysis with real stage progress: `POST /api/github/analyze` (NDJSON), `frontend/src/lib/api-client.ts`.
- Visible provenance: the Evidence Map (`frontend/src/features/evidence/EvidenceMap.tsx`) and the skill panel
  (`frontend/src/features/evidence/SkillPanel.tsx`) show file links, rule ids and "Does not prove" caveats.
- Tests: domain unit tests, API route tests, component and page tests with axe (`frontend/src/**/*.test.tsx`).

## 4. Repeatability and transparency

The same repositories, role and JD always produce the same levels, priorities and roadmap: the engine is
deterministic and the AI never sets a level. Uncertainty is explicit: "Not observed" means *not established*, not
*absent*; undetectable skills (e.g. probability theory) are labelled as such instead of counted as gaps; partial
analyses (large repos, truncated trees) say what was skipped.

## 5. Limitations (stated in the product too)

- Repository inspection shows **signals**, not proficiency. A dependency is exposure; a test file is not proof the
  tests pass. Every finding carries its caveat.
- Only public repositories are read. Private work, coursework and team contributions in other accounts are not seen.
- Few repositories means few signals; the roadmap still works from the role definition and claims.
- Proof Check reads the repo as it was at check time; the receipt records that date.
- Human judgement remains necessary: RoleReady never predicts hiring outcomes or shows a readiness percentage.

## 6. Working demonstration (about two minutes)

1. Landing → pick **Backend Developer**, enter a GitHub username (or *Explore a demo profile*).
2. Analyze → confirm suggested repos, optionally add a resume and a job description → watch the three stages.
3. Dashboard → stats, next action, Evidence Map; hover a repo to see the skills it proves.
4. Open a skill → evidence with file links, rule ids, caveats, why it is ranked there, tasks, free resources.
5. Roadmap → phases in prerequisite order, weekly plan at your hours.
6. Projects → recommended brief, milestones and acceptance criteria.
7. Proof Check → submit the project repo → criteria found/missing with files → skills upgrade → copy the receipt.

## 7. Honest comparison with a manual ChatGPT/Claude workflow

| Capability | Manual LLM chat | RoleReady |
|---|---|---|
| Read code and comment on it | Yes | Yes (rules, not opinions) |
| Same answer for the same input | Not guaranteed | Yes (deterministic engine) |
| Each claim linked to a file and rule | Only if asked, unverified | Always, with caveat |
| Distinguishes claimed vs demonstrated | Depends on prompt | Built into the evidence ladder |
| Role-specific, prerequisite-ordered plan | Ad hoc | Curated role graph + topological order |
| Checks the project you build next | No | Proof Check with guards |
| Progress that persists | Chat history | Saved profile, milestones, proof history |
| Works when AI is unavailable | No | Yes (labelled template and keyword fallbacks) |

## Evaluator questions

- **Why not just use ChatGPT?** See the table above: repeatability, provenance, the proof loop and persistence.
- **How do you know someone knows a skill?** We do not claim to. We show the strongest signal found and what it does
  not prove; Proof Check against acceptance criteria is the strongest signal we offer.
- **How do you prevent hallucinations?** AI never sets levels; JD requirements need a verbatim quote, briefing
  citations must be real evidence ids, outputs are schema-validated, failures fall back to labelled templates.
- **How are repos assessed?** Manifests, paths, sampled files and CI configs matched by versioned rules; nothing runs.
- **Very few repos?** The roadmap still comes from the role definition; the dashboard says signals are few.
- **Can someone game it?** Claims are capped at *claimed*; Proof Check requires the student's own non-fork repo and
  70% of criteria; receipts are validated and dated.
- **Does a higher result guarantee a job?** No, and the product says so on every receipt.
- **How is this different from an ATS?** An ATS matches keywords in a resume; RoleReady looks for evidence in code
  and tells the student what to build.
- **Is the roadmap relevant?** Role requirements carry importance, tiers and a written "why"; JD emphasis boosts them.
- **GitHub or Gemini down?** Designed error states with retry; AI features fall back to labelled keyword/template
  modes; the rest of the app keeps working.
