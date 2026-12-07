# shared/ - agent rules (read root CLAUDE.md first)

`@roleready/shared`: the deterministic heart of RoleReady, imported by both apps.

```
schemas/    zod contracts (API bodies/responses, profile state, receipt) - z.strictObject, exported inferred types
domain/     pure decision logic: skills (alias matching), detectors, evidence, priority, roadmap (+phases, schedule),
            recommend, proof, receipt (codec), briefing (template)
data/       typed curated content: skills, roles (+phases), resources, projects, demo-profile
constants/  weights.ts (every value has a rationale comment), limits.ts
```

Rules: no I/O, no `Date.now()`/randomness inside decisions (pass `now` in), no React, no Node APIs, no imports from
`frontend/` or `backend/`. Every exported function is documented and covered 100% (enforced). Data changes must keep
`data-integrity.test.ts` green (IDs resolve, prerequisites acyclic, phases respect prerequisites).
