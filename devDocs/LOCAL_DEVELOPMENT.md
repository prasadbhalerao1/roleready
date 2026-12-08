# Local development

Requirements: Node 22, npm 11, Git. Optional: Docker.

```bash
npm ci                                            # installs all workspaces
cp backend/.env.example backend/.env.local        # secrets: GITHUB_TOKEN, GEMINI_API_KEYS … (all optional)
cp frontend/.env.example frontend/.env.local      # public values only
npm run dev                                       # API on :8787 + web on :5173 (Vite proxies /api)
```

| Root script | What it does |
|---|---|
| `npm run dev` | backend (tsx watch) + frontend (vite) together |
| `npm run build` | backend bundle (`backend/.vercel/output`, `backend/dist/node.js`), frontend (`frontend/dist`, prerendered pages) |
| `npm run lint` · `format:check` · `headers` · `typecheck` · `knip` | static checks across workspaces |
| `npm run test` · `coverage` | Vitest across workspaces (coverage thresholds enforced) |
| `npm run size` | frontend bundle budget |
| `npm run smoke -- <url>` | live checks against a deployment |
| `npm run lighthouse -- <url>` | Lighthouse run |
| `npm run eval:ai` | offline JD-extraction evaluation (needs a Gemini key) |
| `npm run verify` | everything CI runs |
| `npm run deploy:web` · `deploy:api` | production deploys (Vercel CLI) |

Without keys: GitHub analysis uses the limited unauthenticated path (marked partial), AI features use keyword/template
modes, and the demo profile works fully. There are no accounts (D-065).
