# @roleready/shared

The deterministic core of Sarathi, imported by both the SPA and the API. Pure and isomorphic: no I/O, no clock
reads inside decisions (callers pass `now`), no React or Node APIs, and no imports from `frontend/` or `backend/`.
`backend/src/architecture.test.ts` and ESLint enforce those rules.

| Folder | Owns | Entry points |
|---|---|---|
| `schemas/` | zod contracts for API bodies and replies, profile state, receipt and BYOK settings | `github.ts`, `ai.ts`, `proof.ts`, `profile.ts` |
| `domain/skills` | Alias normalisation and job-description matching (must/mentioned, verbatim quotes) | `match-jd.ts` |
| `domain/detectors` | Evidence rule engine over a repository snapshot: globs, manifests, sampled content, README claims | `engine.ts`, `sampling.ts` |
| `domain/evidence` | Merging GitHub, resume, self and proof evidence into one level per skill | `merge.ts` |
| `domain/priority` | Priority score, bands and the reasons shown to the student | `compute.ts`, `reasons.ts` |
| `domain/roadmap` | Prerequisite order (Kahn), statuses, phases and the week schedule | `build-roadmap.ts`, `schedule.ts` |
| `domain/recommend` | Ranking project briefs against the roadmap | `recommend-project.ts` |
| `domain/proof` | Proof Check guards, generic and project criteria, the 70% upgrade rule | `evaluate.ts` |
| `domain/receipt`, `repos`, `briefing` | Receipt codec, default repository selection, template briefing | `codec.ts`, `auto-select.ts`, `template.ts` |
| `knowledge/` | Versioned curriculum JSON (roles, skills, evidence rules, projects, resources), validated on load | `index.ts` (`loadKnowledge`) |
| `constants/` | Evidence levels, priority weights with their rationale, size and length limits | `evidence.ts`, `weights.ts`, `limits.ts` |

Test with `npx vitest run --project shared`. `shared/domain/**` is held at 100% lines, functions and statements and
95% branches by the thresholds in `vitest.config.ts`. Knowledge integrity tests check that IDs resolve, prerequisites
are acyclic and phases respect prerequisites.
