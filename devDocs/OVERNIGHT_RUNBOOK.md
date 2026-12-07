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
You are the sole principal engineer finishing RoleReady. Read, in order: CLAUDE.md, devDocs/STATE.md,
devDocs/TASKS.md, docs/IMPLEMENTATION.md, docs/PROMPTS.md, docs/DESIGN.md, docs/DEMO.md, and the CLAUDE.md
inside shared/, backend/ and frontend/ before touching those folders. Execute devDocs/TASKS.md top to bottom,
starting at the first unticked task. For each task: implement exactly per the specs (verify third-party APIs
against installed type definitions, never from memory), write the tests, run the relevant checks (full
`npm run verify` once per phase gate), commit with the given conventional message plus a 2-5 line "why"
body — NO Co-Authored-By or any AI attribution — push to main, tick the box, append one line to
devDocs/STATE.md. Non-negotiables: file headers per CLAUDE.md §5A, size/complexity limits, zero console
errors, every animation <= 300 ms, premium UI per DESIGN.md, no hard-coding for any account, truthful
metrics only. Never stop to ask: when blocked use the Fallbacks section, log the decision in
docs/DECISIONS.md and continue with the next independent task. Do not loop on re-running passing checks.
Finish with T-35 and the handover report in STATE.md.
```

Launch: open a terminal in the repo root and run Claude Code in a permission mode that does not stop for
approvals (e.g. auto mode), then paste the prompt. Use a fresh session — it starts with a clean context.

## Rules for the session

- Progress is tracked only in `devDocs/STATE.md` and the ticks in TASKS.md — a resumed session continues from there.
- Never re-run the full test suite more than once per task unless something changed.
- Never delete or skip a failing test to make a gate pass; fix the code.
- Never create branches, force-push, or commit secrets/research.
- If context is getting long, finish the current task, commit, update STATE.md, then continue.
