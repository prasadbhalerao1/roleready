# Problem alignment - requirement traceability

Each requirement from the brief and our problem statement maps to a visible feature, the code that implements it,
the tests that prove it, and where to see it in the 2-minute demo. Keep this table in sync with the code.

| ID | Requirement | Feature | Implementation | Tests | Demo step |
|---|---|---|---|---|---|
| R1 | Real campus problem: placement prep for engineering students | Role-targeted evidence profile (Backend, AI Engineer, ML Specialist) | `shared/knowledge/roles/*.json`, `frontend/src/features/landing/HeroComposer.tsx` | `shared/knowledge/knowledge.test.ts`, `landing.test.tsx` | Landing composer |
| R2 | Use the student's real work as evidence | GitHub analysis with file-level citations and caveats | `backend/src/modules/github/*`, `shared/domain/detectors/*`, `shared/knowledge/evidence-rules.json` | `detectors.test.ts`, `github.routes.test.ts`, live run in EVALUATION_EVIDENCE | Analyze → Evidence Map |
| R3 | Separate claims from evidence | Evidence ladder; resume and "I know this" stay *claimed* | `shared/domain/evidence/merge.ts`, `frontend/src/features/resume/*` | `derive.test.ts`, `structure-resume.test.ts` | Skill drawer, resume viewer |
| R4 | Personalise to a specific employer | JD extraction (keyword + grounded AI), unmapped terms shown | `shared/domain/skills/match-jd.ts`, `backend/src/modules/ai/*` | `match.test.ts`, `orchestrator.test.ts`, `npm run eval:ai` | Composer "+ Job description" → setup panel |
| R5 | Logical, explainable decisions | Priority bands with written reasons | `shared/domain/priority/*`, `shared/constants/weights.ts`, `frontend/src/features/evidence/SkillPanel.tsx` | `priority.test.ts`, `pages.test.tsx` | Skill drawer "Why it is ranked here" |
| R6 | Respect learning order | Prerequisite-ordered roadmap, "You are here", weekly plan | `shared/domain/roadmap/*`, `frontend/src/features/roadmap/*`, `frontend/src/pages/Roadmap.tsx` | `roadmap.test.ts`, `features.test.tsx` | Roadmap map |
| R7 | Tell the student what to build next | Next action (a skill code can show) + ranked project with "because" | `frontend/src/features/profile/derive.ts` (`nextSkill`), `shared/domain/recommend/*` | `derive.test.ts` | Dashboard next action |
| R8 | Industry-grade project specs | Milestones, tasks, acceptance criteria, stretch goals | `shared/knowledge/projects/*.json`, `frontend/src/pages/ProjectWorkspace.tsx`, `features/projects/ProjectCard.tsx` | `knowledge.test.ts`, `pages.test.tsx` | Projects → workspace |
| R9 | Proof, not claims | Proof Check against acceptance criteria with owner/fork guards | `shared/domain/proof/*`, `backend/src/modules/proof/*`, `frontend/src/features/proof/ProofCheck.tsx` | `proof.test.ts`, `features.test.tsx` | Proof Check |
| R10 | Progress updates the plan | Passed checks become proof-checked evidence and re-rank the roadmap | `frontend/src/store/profile-transforms.ts`, `frontend/src/features/profile/derive.ts` | `derive.test.ts`, `pages.test.tsx` | After Proof Check |
| R11 | Shareable outcome | Proof Receipt link (validated, dated, with limits) | `shared/domain/receipt/codec.ts`, `frontend/src/pages/Receipt.tsx` | `pages.test.tsx`, `states.test.tsx` | Copy receipt link |
| R12 | Works without setup, zero cost | Demo profile from the live analyser; no login; optional own AI key | `frontend/src/features/demo/*`, `scripts/snapshot-demo.mjs`, `frontend/src/pages/Settings.tsx` | `pages.test.tsx` | "Explore a demo profile" |
| R13 | Graceful failure | Designed error states, labelled AI fallbacks, offline banner | `frontend/src/pages/errors/ErrorPage.tsx`, `frontend/src/app/ErrorBoundary.tsx`, `backend/src/platform/lib/app-error.ts` | `features.test.tsx`, `states.test.tsx`, `orchestrator.test.ts` | Any failure |
| R14 | Privacy | Resume (PDF or image) read on the device; data in the browser; export and delete | `frontend/src/features/analysis/read-resume.ts`, `frontend/src/features/dashboard/ProfileControls.tsx` | `ocr.test.ts`, `features.test.tsx` | Resume viewer, "Delete my data" |
