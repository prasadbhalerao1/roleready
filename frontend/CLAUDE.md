# frontend/ - agent rules (read root CLAUDE.md first; this file adds frontend specifics)

React 19 + Vite SPA for Sarathi. Deployed as its own Vercel project (`roleready-web`, served at https://midnight-ciphers.cv); `vercel.json` reverse-proxies
`/api/*` to the backend project so the browser talks to a single origin. Holds **no secrets**: only `VITE_*` public values.

## Layout

```
src/main.tsx              mount (hydrates the prerendered landing page, renders other routes fresh), theme bootstrap
src/entry-server.tsx      landing page render used by scripts/prerender.mjs at build time
src/app/                  App, routes (paths + titles), Layout (header/nav/footer, skip link), ErrorBoundary, PageSkeleton
src/pages/                one file per route: Landing, Analyze, Dashboard, Roadmap, Projects, ProjectWorkspace, Receipt,
                          Settings, errors/ErrorPage - pages compose features, contain no business logic
src/features/<name>/      landing, analysis, resume, dashboard, evidence (EvidenceMap, SkillPanel), roadmap, projects,
                          proof, briefing, demo, profile - components + hooks for that feature
src/components/ui/        accessible primitives (Button, Field, Overlay: Dialog/Drawer/Tabs, StatusPill, EvidenceChip, Feedback)
src/lib/api-client.ts     the ONLY place that calls /api: typed functions, zod-parsed responses, AbortController,
                          error code → friendly message map
src/store/                profile-store (zustand + versioned, validated persistence), draft-store, settings-store (BYOK, session only)
src/styles/               tokens.css, globals.css, motion.ts, theme.ts
scripts/                  prerender.mjs + static-pages.mjs (crawlable HTML per route, sitemap, llms.txt pages)
```

## Rules

- Decisions come from `@roleready/shared/domain/*` (priority, roadmap, recommend…). Components never re-implement logic.
- Each component file: header comment (what it shows, props, states, a11y behaviour). Props typed; no `any`.
- Every async view handles loading (sized skeleton + `aria-busy`), empty (with a useful action), error (`role="alert"`, retry), success.
- Render all external text (README excerpts, JD, AI output, usernames) as text nodes. `dangerouslySetInnerHTML` is banned.
- Colours only via tokens (DESIGN.md); status always icon + text + colour. Animate `transform`/`opacity` only; respect reduced motion; never start content hidden.
- Heavy code is lazy: non-landing routes, pdf.js and OCR (on file pick).
- Forms: visible labels, `aria-invalid` + `aria-describedby`, focus first invalid field on submit, validate with the same shared zod schema the API uses.
- Never store secrets in localStorage; a BYOK key lives only in sessionStorage and is sent per request.

## Testing

Testing Library + `vitest-axe` for every page/feature in light and dark themes; keyboard interaction tests for the
Evidence Map, roadmap views and dialogs; MSW for API calls; full-router journey tests in jsdom (D-054). Coverage ≥ 90%.

## Commands

`npm run dev -w frontend` · `npm run build -w frontend` · `npm run test -w frontend` · `npm run size` · `npm run deploy:web` (from the root)
