# Quality report

Measured results only. Every number below is produced by a command in this repo and dated.
Rows marked "pending" have not been measured yet — they are filled in by running the listed command.

| Metric | Result | Command | Measured on |
|---|---|---|---|
| Unit + integration tests | pending | `npm run test` | – |
| Coverage (global / shared/domain) | pending | `npm run coverage` | – |
| E2E flows | pending | `npm run test:e2e` | – |
| axe violations (light / dark) | pending | component + E2E axe suites | – |
| Lighthouse mobile (Perf / A11y / BP / SEO) | pending | `npm run lighthouse -- <url>` | – |
| Lighthouse desktop (Perf / A11y / BP / SEO) | pending | same, desktop preset | – |
| Initial JS gzip | pending | `npm run size` | – |
| Lint warnings | pending | `npm run lint` | – |
| `npm audit` high/critical | pending | `npm audit --audit-level=high` | – |
| Live smoke checks | pending | `npm run smoke -- <url>` | – |
| AI JD extraction precision/recall (keyword vs +AI) | pending | `npm run eval:ai` | – |
| Repository size | pending | `git count-objects -vH` | – |

## Manual checks

| Check | Result | Date |
|---|---|---|
| Keyboard-only run of the demo path | pending | – |
| 320 px width, no horizontal scroll | pending | – |
| 200% zoom | pending | – |
| NVDA spot check (onboarding, Proof Check) | pending | – |
