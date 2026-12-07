# Problem alignment — requirement traceability

Each requirement from the brief and our problem statement maps to a visible feature, the code that implements it,
the tests that prove it, and where to see it in the 2-minute demo. Keep this table in sync with the code.

| ID | Requirement | Feature | Implementation | Tests | Demo step |
|---|---|---|---|---|---|
| R1 | Real campus problem: placement prep for engineering students | Role-targeted evidence profile | `shared/data/roles.ts`, `frontend/src/pages/Landing.tsx` | `data-integrity.test.ts` | Landing |
| R2 | Use the student's real work as evidence | GitHub analysis with file-level citations | `backend/src/services/analyze-profile.ts`, `shared/domain/detectors/*` | `detectors/*.test.ts`, `routes/github.test.ts` | Analyse → evidence cards |
| R3 | Separate claims from evidence | Evidence ladder; resume = claimed only | `shared/domain/evidence/merge.ts` | `merge.test.ts` | Dashboard summary |
| R4 | Personalise to a specific employer | JD extraction (keyword + grounded AI), unmapped terms shown | `shared/domain/skills/match-jd.ts`, `backend/src/services/extract-jd.ts` | `match-jd.test.ts`, `extract-jd.test.ts` | Analyse → JD panel |
| R5 | Logical, explainable decisions | Priority formula with visible reasons ("Why is this first?") | `shared/domain/priority/*`, `shared/constants/weights.ts` | `priority.test.ts` | Skill drawer |
| R6 | Respect learning order | Prerequisite-aware roadmap (topological sort), locked states | `shared/domain/roadmap/*` | `roadmap.test.ts` | Roadmap graph/list |
| R7 | Tell the student what to build next | Project recommendation with "because" | `shared/domain/recommend/*` | `recommend.test.ts` | Dashboard → project card |
| R8 | Industry-grade project specs | Milestones + acceptance criteria per project | `shared/data/projects.ts`, `frontend/src/pages/ProjectWorkspace.tsx` | `data-integrity.test.ts`, `ProjectWorkspace.test.tsx` | Project workspace |
| R9 | Proof, not claims | Proof Check against acceptance criteria with guards | `shared/domain/proof/*`, `backend/src/services/check-proof.ts` | `proof/*.test.ts`, `routes/proof.test.ts` | Proof Check |
| R10 | Progress updates the plan | Proof-checked skills re-rank the roadmap | `frontend/src/store/profile-store.ts` | `profile-store.test.ts`, E2E flow 1 | After Proof Check |
| R11 | Shareable outcome | Proof Receipt link | `shared/domain/receipt/*`, `frontend/src/pages/Receipt.tsx` | `receipt.test.ts` | Receipt |
| R12 | Works without setup / zero cost to student | Demo profile; no login; no student keys | `shared/data/demo-profile.ts` | E2E flow 1 | "Explore a demo profile" |
| R13 | Graceful failure | Fallbacks for GitHub limits, AI outages, scanned PDFs | `backend/src/lib/app-error.ts`, orchestrator fallbacks | route + orchestrator tests | Error states |
| R14 | Privacy | Resume parsed locally; no server storage; reset | `frontend/src/features/onboarding/resume/*` | `resume.test.ts` | Privacy note + Reset |
