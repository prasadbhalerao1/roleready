# Local development

Requirements: Node 22, npm 11, Git. Optional: Docker.

```bash
npm ci                                            # installs all workspaces
cp backend/.env.example backend/.env.local        # secrets: GITHUB_TOKEN, GEMINI_API_KEY, DATABASE_URL …
cp frontend/.env.example frontend/.env.local      # public values only
npm run db:migrate                                # only if DATABASE_URL is set
npm run dev                                       # API on :8787 + web on :5173 (Vite proxies /api)
```

| Root script | What it does |
|---|---|
| `npm run dev` | backend (tsx watch) + frontend (vite) together |
| `npm run build` | build shared checks, backend bundle (`backend/.vercel/output`, `backend/dist/node.js`), frontend (`frontend/dist`) |
| `npm run lint` · `typecheck` · `knip` · `format` | static checks across workspaces |
| `npm run test` · `coverage` | Vitest across workspaces |
| `npm run test:e2e` | Playwright against production builds with mocked GitHub/Gemini |
| `npm run size` | frontend bundle budget |
| `npm run db:generate` · `db:migrate` | Drizzle migrations (backend) |
| `npm run smoke -- <url>` | live checks against a deployment |
| `npm run lighthouse -- <url>` | Lighthouse CI |
| `npm run eval:ai` | offline JD-extraction evaluation (needs `GEMINI_API_KEY`) |
| `npm run verify` | everything CI runs |

Without keys: GitHub analysis uses the limited unauthenticated path (marked partial), AI features use keyword/template
modes, accounts are hidden without `DATABASE_URL`, and the demo profile works fully.
