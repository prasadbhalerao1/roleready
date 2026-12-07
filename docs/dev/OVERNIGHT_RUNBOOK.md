# Overnight runbook (autonomous build session)

## Pre-flight (human, before leaving — ~5 minutes)

1. `.env.local` in the repo root (gitignored) containing at least:
   - `GITHUB_TOKEN=` — fine-grained PAT: *Public repositories (read-only)*, no other permissions.
   - `GEMINI_API_KEY=` — from Google AI Studio.
   - optional `LANGFUSE_PUBLIC_KEY=` / `LANGFUSE_SECRET_KEY=`.
2. `gh auth status` shows logged in; `npx vercel whoami` shows logged in.
3. Laptop: power plugged in, sleep disabled, Windows Update paused.
4. Start Claude Code in this folder with permissions that allow running npm/git/gh/vercel without prompts, then paste the prompt below.

## Start prompt (paste exactly)

```
You are the sole engineer finishing RoleReady overnight. Read CLAUDE.md, then docs/dev/STATE.md,
then docs/dev/TASKS.md. Execute TASKS.md in order, starting at the first unticked task. For each task:
implement exactly per docs/IMPLEMENTATION.md, write the tests, run `npm run verify` (or the subset that
exists so far), commit with the given conventional message plus a 2–5 line "why" body (no AI
attribution lines), push to main, tick the box, and append one line to docs/dev/STATE.md
(task id, commit hash, notes). Never stop to ask questions: when blocked use the Fallbacks section,
record the decision in docs/DECISIONS.md, and continue. Never fabricate metrics; only record measured
numbers. Do not repeat already-passing checks in loops; move forward. When all tasks are done, run
the final verification (T-35) once and write "READY FOR SUBMISSION" with the live URL in STATE.md.
```

## Rules for the session

- Progress is tracked only in `docs/dev/STATE.md` and the ticks in TASKS.md — a resumed session continues from there.
- Never re-run the full test suite more than once per task unless something changed.
- Never delete or skip a failing test to make a gate pass; fix the code.
- Never create branches, force-push, or commit secrets/research.
- If context is getting long, finish the current task, commit, update STATE.md, then continue.
