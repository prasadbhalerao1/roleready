# Deployment

## Topology

- **Vercel (primary):** Vite builds the SPA to `dist/`; `api/[[...route]].ts` exposes the Hono app as a serverless function under `/api/*`. `vercel.json` sets the SPA rewrite, security headers and immutable caching for hashed assets.
- **Container (portable):** `Dockerfile` builds the SPA and bundles the server (`dist-server/node.js`); one Node process serves static files and the API on `PORT` (default 8787). Suitable for Cloud Run or any container host.

## Environment variables

See `.env.example` (each variable documented). Required for full functionality: `GITHUB_TOKEN`, `GEMINI_API_KEY`,
`ALLOWED_ORIGINS` (must include the production origin). Optional: Langfuse keys. The server validates configuration at
startup and reports enabled features at `GET /api/health` (booleans only, never values).

## Vercel

```bash
npx vercel link --yes
npx vercel env add GITHUB_TOKEN production      # repeat for each variable
npx vercel --prod --yes
npm run smoke -- https://<production-url>
```

## Docker

```bash
docker build -t roleready .
docker run --rm -p 8787:8787 --env-file .env.local roleready
curl http://localhost:8787/api/health
```

Image: multistage `node:22-alpine`, production dependencies only, non-root `node` user, `HEALTHCHECK` on `/api/health`,
graceful shutdown on `SIGTERM` (stop accepting connections, finish in-flight requests, exit within 10 s).

## Release checklist

1. `npm run verify` green locally.
2. Deploy, then `npm run smoke -- <url>` green (headers, health, real GitHub call, AI mode).
3. Lighthouse on the production URL; record in EVALUATION_EVIDENCE.md.
4. `git branch -a` shows only `main`; repository size measured; secrets grep clean.
5. Repository visibility set to **public** before submitting (required by the event rules).
