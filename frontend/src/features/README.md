# Frontend features

One folder per product capability. Pages in `src/pages/` compose these. Features call the API only through
`src/lib/api-client.ts` and read stored state through `src/store/`. All decisions come from `@roleready/shared/domain`.

| Feature | Owns | Entry points | Tests |
|---|---|---|---|
| `analysis` | Analyze flow: repo picker, sources panel, streamed progress, cancel, local JD fallback | `use-analysis.ts`, `extract-jd.ts`, `RepoPicker.tsx`, `AnalysisProgress.tsx` | `pages/states.test.tsx` (analyze states), `WaitNote.test.tsx` |
| `resume` | Reading a PDF or image resume on the device and structuring it into claims | `ResumeInput.tsx`, `structure-resume.ts` | `structure-resume.test.ts`, `ocr.test.ts` |
| `profile` | Deriving every screen's data from the stored profile with the shared engine | `derive.ts`, `RequireProfile.tsx` | `derive.test.ts` |
| `dashboard` | Next action, stat strip, setup/export/delete controls | `DashboardCards.tsx`, `ProfileControls.tsx` | `features.test.tsx` (dashboard controls), `pages/pages.test.tsx` |
| `evidence` | Evidence Map (graph and table views) and the skill panel with file-level citations | `EvidenceMap.tsx`, `SkillDrawer.tsx` | `features.test.tsx` (SkillPanel), `pages/pages.test.tsx` |
| `roadmap` | Roadmap map, legend, phase and weekly list views, week grouping | `RoadmapMap.tsx`, `RoadmapLists.tsx`, `weekly-plan.ts` | `weekly-plan.test.ts`, `features.test.tsx` (roadmap map), `pages/pages.test.tsx` |
| `projects` | Project cards for recommended briefs | `ProjectCard.tsx` | `pages/pages.test.tsx` |
| `proof` | Proof Check form and the per-criterion outcome with citations | `ProofCheck.tsx`, `ProofOutcome.tsx` | `features.test.tsx` (ProofCheck), `pages/pages.test.tsx` |
| `briefing` | AI or template briefing, labelled by source, with clickable citations | `BriefingPanel.tsx` | `pages/states.test.tsx` (briefing states and retry) |
| `landing` | Landing page: composer hero, live evidence demo, evidence ladder | `HeroComposer.tsx`, `LandingSections.tsx` | `landing.test.tsx`, `pages/pages.test.tsx` |
| `demo` | Loading the bundled demo profile from a real analysis snapshot | `DemoButton.tsx` | `pages/pages.test.tsx` |

Run the frontend tests with `npx vitest run --project frontend`. Page tests include an axe check on every page.
