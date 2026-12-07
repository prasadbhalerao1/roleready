# Operations runbook

| Situation | Symptom | Action |
|---|---|---|
| Deploy | - | `npm run verify` → `npx vercel --prod --yes` → `npm run smoke -- <url>` |
| Rollback | smoke fails after deploy | `npx vercel rollback` (previous production deployment), then fix forward on `main` |
| GitHub rate limit | UI shows "GitHub limit reached until HH:MM"; logs `github.rate_limited` | confirm `GITHUB_TOKEN` is set in production; demo profile keeps working |
| GitHub token revoked/expired | `/api/health` → `github:false` or 401 from adapter | create a new fine-grained token (public repos, read-only), update Vercel env, redeploy |
| Gemini outage / quota | responses `mode:"keyword"`/`"template"`; Langfuse outcome `timeout`/`budget` | nothing breaks; check key/quota; adjust `AI_DAILY_CALL_LIMIT` |
| Suspected key leak | key seen anywhere public | rotate immediately at the provider, update env, redeploy; removing it from git does not revoke it |
| Elevated 429s from our API | many `rate_limited` log events | check for abuse by hashed IP; tune `RATE_LIMIT_*` env |
| Cold start slow | first request > 2 s | expected on serverless; smoke test warms it before demos |
