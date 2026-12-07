# Local development

Requirements: Node 22, npm 11, Git. Optional: Docker.

```bash
npm ci
cp .env.example .env.local     # fill GITHUB_TOKEN / GEMINI_API_KEY for full features
npm run dev                    # Vite on :5173 (proxies /api) + API on :8787
```

| Script | What it does |
|---|---|
| `npm run dev` | web + API with reload |
| `npm run build` / `npm start` | production build; serve `dist/` + API from one Node process |
| `npm run lint` · `typecheck` · `knip` · `format` | static checks |
| `npm run test` · `coverage` | Vitest (unit, integration, components, a11y) |
| `npm run test:e2e` | Playwright against a production build with mocked API |
| `npm run size` | bundle budget |
| `npm run smoke -- <url>` | live checks against a deployment |
| `npm run lighthouse -- <url>` | Lighthouse CI |
| `npm run eval:ai` | offline JD-extraction evaluation (needs `GEMINI_API_KEY`) |
| `npm run verify` | everything CI runs |

Without keys: GitHub analysis uses the limited unauthenticated path (marked partial), AI features use keyword/template
modes, and the demo profile works fully.
