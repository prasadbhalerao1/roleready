# RoleReady web app (frontend)

React 19 + Vite single-page app: onboarding, Evidence Map, roadmap canvas, project workspace with Proof Check, and
shareable receipts. Talks to the API through a same-origin `/api` proxy.

- Screens: [docs/IMPLEMENTATION.md §7 and §9](../docs/IMPLEMENTATION.md) · Design system: [docs/DESIGN.md](../docs/DESIGN.md) · Accessibility: [docs/ACCESSIBILITY.md](../docs/ACCESSIBILITY.md)
- Deploy: [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md) (Vercel project `roleready-web`)

```bash
cp .env.example .env.local   # public values only
npm run dev -w frontend      # http://localhost:5173 (proxies /api to :8787)
```
