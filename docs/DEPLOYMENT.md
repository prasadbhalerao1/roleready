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
  Vercel Build Output (`backend/.vercel/output`: one function `api.func` plus a route `/(.*)` → `/api`, `maxDuration: 30`, `regions: ["sin1"]`) (co-located with Neon `aws-ap-southeast-1`, D-034). All secrets live only in this project.
- **Portable container** — `backend/Dockerfile` runs the same Hono app with `@hono/node-server` (non-root, healthcheck, graceful shutdown) for local or any-host use. Not required for production.

Both projects are on the free Hobby plan; Neon, Gemini and Langfuse are used on their free tiers.

## Environment variables

| Project | File (local) | Variables |
|---|---|---|
| backend | `backend/.env.local` (from `backend/.env.example`) | `GITHUB_TOKEN`, `GEMINI_API_KEYS`, `GEMINI_MODELS`, `AI_DAILY_CALL_LIMIT`, `DATABASE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET`, `APP_URL`, `LANGFUSE_*`, `ALLOWED_ORIGINS`, `RATE_LIMIT_*`, `LOG_LEVEL`, `PORT` |
| frontend | `frontend/.env.local` (from `frontend/.env.example`) | `VITE_APP_URL` (public, used for share links). **No secrets — anything prefixed `VITE_` ships to the browser.** |

`ALLOWED_ORIGINS` on the backend must contain the frontend production origin (requests arrive through the rewrite with the browser's `Origin`).

## Deploying (prebuilt, D-041)

Both projects are deployed from a local, verified build with `vercel deploy --prebuilt`, so Vercel never has to
install the monorepo from a subfolder. `engines.node` pins Node 22 in each workspace.

```bash
npm run deploy:api     # build backend Build Output, then vercel deploy --prebuilt --prod (backend/)
npm run deploy:web     # vercel build --prod (applies frontend/vercel.json), then vercel deploy --prebuilt --prod
npm run smoke -- https://roleready-web.vercel.app
```

First-time setup per project: `npx vercel link --yes --project <name>` inside the workspace folder, then add each
variable with `npx vercel env add <NAME> production` (value on stdin, never echoed). The link command appends a
`VERCEL_OIDC_TOKEN` line to `.env.local`; remove it, it is not an application variable.

## Release checklist

1. `npm run verify` green at the repo root.
2. Deploy backend, then frontend; `npm run smoke -- <frontend-url>` green (headers, health via rewrite, real GitHub call, AI mode, auth round-trip).
3. Lighthouse on the frontend URL; record in EVALUATION_EVIDENCE.md.
4. `git branch -a` shows only `main`; repository size measured; secrets grep clean.
5. Repository visibility set to **public** by the owner before submitting (event rule).
