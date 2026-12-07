# Deployment

## Topology — two independent deployments, zero paid services

```mermaid
flowchart LR
  B[Browser] -->|https://roleready-web.vercel.app| FE[Vercel project: roleready-web<br/>frontend/ — React SPA, CDN]
  FE -->|rewrite /api/* (reverse proxy)| API[Vercel project: roleready-web-api<br/>backend/ — Hono serverless function]
  API --> GH[(GitHub API)]
  API --> GM[(Gemini API)]
  API --> DB[(Neon Postgres)]
  API --> LF[(Langfuse)]
```

- **Frontend (`frontend/`)** — Vite builds the React app; served from Vercel's CDN. `frontend/vercel.json`:
  SPA fallback rewrite, `/api/(.*)` → `https://roleready-web-api.vercel.app/api/$1`, security headers, immutable caching of hashed assets.
  Because the browser only ever talks to the frontend origin, the session cookie is first-party and no CORS is needed.
- **Backend (`backend/`)** — `npm run build -w backend` bundles the Hono app (and `@roleready/shared`) with esbuild into
  `backend/api/index.js`; `backend/vercel.json` rewrites `/(.*)` → `/api` and sets function `maxDuration: 30` and `regions: ["sin1"]` (co-located with Neon `aws-ap-southeast-1`, D-034). All secrets live only in this project.
- **Portable container** — `backend/Dockerfile` runs the same Hono app with `@hono/node-server` (non-root, healthcheck, graceful shutdown) for local or any-host use. Not required for production.

Both projects are on the free Hobby plan; Neon, Gemini and Langfuse are used on their free tiers.

## Environment variables

| Project | File (local) | Variables |
|---|---|---|
| backend | `backend/.env.local` (from `backend/.env.example`) | `GITHUB_TOKEN`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `AI_DAILY_CALL_LIMIT`, `DATABASE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET`, `APP_URL`, `LANGFUSE_*`, `ALLOWED_ORIGINS`, `RATE_LIMIT_*`, `LOG_LEVEL`, `PORT` |
| frontend | `frontend/.env.local` (from `frontend/.env.example`) | `VITE_APP_URL` (public, used for share links). **No secrets — anything prefixed `VITE_` ships to the browser.** |

`ALLOWED_ORIGINS` on the backend must contain the frontend production origin (requests arrive through the rewrite with the browser's `Origin`).

## First deployment

```bash
# backend
cd backend && npx vercel link --yes --project roleready-web-api
npx vercel env add GITHUB_TOKEN production     # repeat per variable, values from backend/.env.local
npx vercel --prod --yes                        # note the URL, e.g. https://roleready-web-api.vercel.app
# frontend
cd ../frontend && npx vercel link --yes --project roleready-web
# set the API URL in frontend/vercel.json rewrite, commit, then:
npx vercel --prod --yes
npm run smoke -- https://roleready-web.vercel.app
```

## Release checklist

1. `npm run verify` green at the repo root.
2. Deploy backend, then frontend; `npm run smoke -- <frontend-url>` green (headers, health via rewrite, real GitHub call, AI mode, auth round-trip).
3. Lighthouse on the frontend URL; record in EVALUATION_EVIDENCE.md.
4. `git branch -a` shows only `main`; repository size measured; secrets grep clean.
5. Repository visibility set to **public** by the owner before submitting (event rule).
