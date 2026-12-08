# Sarathi API (backend)

Hono service that analyses public GitHub repositories, checks project proof, extracts job-description requirements,
and writes grounded briefings. It stores nothing per student: progress lives in the browser (guest mode, D-065).

- Endpoints and contracts: [docs/IMPLEMENTATION.md §6 and §8](../docs/IMPLEMENTATION.md)
- Security model: [docs/SECURITY.md](../docs/SECURITY.md) · AI pipeline: [docs/AI_ORCHESTRATION.md](../docs/AI_ORCHESTRATION.md) · Observability: [docs/OBSERVABILITY.md](../docs/OBSERVABILITY.md)
- Deploy: [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md) (Vercel project `roleready-web-api`; optional `Dockerfile`)

```bash
cp .env.example .env.local   # fill secrets
npm run dev -w backend       # http://localhost:8787/api/health
```
