# frontend/ - agent rules (read root CLAUDE.md first; this file adds frontend specifics)

React 19 + Vite SPA for RoleReady. Deployed as its own Vercel project (`roleready`); `vercel.json` reverse-proxies
`/api/*` to the backend project so the browser talks to a single origin. Holds **no secrets**: only `VITE_*` public values.

## Layout

```
src/main.tsx              mount, providers, theme bootstrap
src/app/                  App, router (wouter, lazy routes), Layout (header/nav/footer, skip link), ErrorBoundary, use-route-focus
src/pages/                one file per route: Landing, Analyze, Dashboard, Roadmap, Projects, ProjectWorkspace, Receipt,
                          Login, Signup, NotFound - pages compose features, contain no business logic
src/features/<name>/      onboarding, analysis, evidence (EvidenceMap), roadmap (MindMap/Timeline/List/DetailPanel),
                          projects, proof, receipt, briefing, account - components + hooks for that feature
src/components/ui/        accessible primitives (Button, Field, Select, TextArea, Dialog/Drawer, Tabs, StatusPill,
                          EvidenceChip, Skeleton, EmptyState, Alert, VisuallyHidden, SkipLink)
src/lib/api-client.ts     the ONLY place that calls /api: typed functions, zod-parsed responses, AbortController,
                          error code → friendly message map
src/store/                profile-store (zustand + versioned persistence), sync (account import / debounced save / 409 dialog)
src/styles/               tokens.css, globals.css, motion.ts
```

## Rules

- Decisions come from `@roleready/shared/domain/*` (priority, roadmap, recommend…). Components never re-implement logic.
- Each component file: header comment (what it shows, props, states, a11y behaviour). Props typed; no `any`.
- Every async view handles loading (sized skeleton + `aria-busy`), empty (with a useful action), error (`role="alert"`, retry), success.
- Render all external text (README excerpts, JD, AI output, usernames) as text nodes. `dangerouslySetInnerHTML` is banned.
- Colours only via tokens (DESIGN.md); status always icon + text + colour. Animate `transform`/`opacity` only; respect reduced motion; never start content hidden.
- Heavy code is lazy: Roadmap route (React Flow), pdf.js (on file pick), receipt sharing.
- Forms: visible labels, `aria-invalid` + `aria-describedby`, focus first invalid field on submit, validate with the same shared zod schema the API uses.
- Never store secrets or tokens in localStorage; the session lives only in the HttpOnly cookie set by the API.

## Testing

Testing Library + `vitest-axe` for every page/feature in light and dark themes; keyboard interaction tests for the
Evidence Map, roadmap views and dialogs; MSW for API calls. Playwright E2E lives in `/tests/e2e`. Coverage ≥ 85%.

## Commands

`npm run dev -w frontend` · `npm run build -w frontend` · `npm run test -w frontend` · `npm run size`
