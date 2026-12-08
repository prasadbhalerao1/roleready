# shared/ - agent rules (read root CLAUDE.md first)

`@roleready/shared`: the deterministic heart of Sarathi, imported by both apps.

```
schemas/    zod contracts (API bodies/responses, profile state, receipt, BYOK) - z.strictObject, exported inferred types
domain/     pure decision logic: skills (alias + JD matching), detectors (rule engine, sampling, manifests, README),
            evidence (merge), priority, roadmap (topo sort, implied foundations, phases, schedule), recommend,
            proof (guards, criteria, project criteria), receipt (codec), repos (auto-select), briefing (template)
knowledge/  versioned curriculum JSON: skills, roles, evidence rules, projects, resources (validated on load)
constants/  weights.ts (every value has a rationale comment), evidence.ts, limits.ts
```

Rules: no I/O, no `Date.now()`/randomness inside decisions (pass `now` in), no React, no Node APIs, no imports from
`frontend/` or `backend/`. Every exported function is documented; `shared/domain/**` has 100% line and function
coverage thresholds (vitest.config.ts). Knowledge changes must keep the integrity tests green (IDs resolve,
prerequisites acyclic, phases respect prerequisites).
