# Solution overview

## What RoleReady does

A student chooses a target role and enters their GitHub username. RoleReady reads their public repositories
(languages, dependency manifests, file structure, tests, CI configuration, README, commit history) and shows,
skill by skill, what their own code demonstrates - each finding citing the repository and file it came from.
An optional resume adds *claims*; an optional job description adds *employer emphasis*. The student then gets
a prerequisite-ordered roadmap, one recommended industry-style project, and - once they build it - a Proof
Check of that project's repository against its acceptance criteria.

## Core workflow

```
Choose role → Connect GitHub username → (optional) resume, job description
      → Evidence profile with file citations
      → Priorities: role importance × JD emphasis × evidence gap
      → Roadmap (prerequisites first) → Recommended project (milestones, acceptance criteria)
      → Build → Proof Check of the project repo → skills move to "Proof-checked" → roadmap re-ranks
      → Shareable Proof Receipt
```

## Key capabilities

| Capability | What makes it useful |
|---|---|
| Evidence ladder (Not observed → Claimed → Dependency → Implementation → Tested → Proof-checked) | Distinguishes "listed a dependency" from "built and tested it"; a resume can never mark a skill as built. |
| File-level citations | Every status is checkable: `repo / path · ruleId`. |
| Job-description reconciliation | Requirements mapped to the skill graph; must-have wording raises priority; unrecognised terms are shown, not dropped. |
| Transparent prioritisation | The formula and each factor are visible in the skill drawer ("Why is this next?"). |
| Prerequisite-aware roadmap | A skill is never recommended before what it depends on. |
| Engineering-grade project briefs | Six milestones, acceptance criteria separate from tasks, stretch goals. |
| Proof Check | Ownership guard, read test files with assertions, CI steps, project criteria that need implementation in source (a listed dependency alone is partial), commit spread, README sections, live demo reachability. |
| Proof Receipt | A link a placement officer or recruiter can open, stating exactly which signals were found and when. |

## Why this technical approach

- **Deterministic core** - every decision is a pure function with tests; the same input always gives the same output, and the reasoning can be shown to the student.
- **LLM only where language understanding helps** - extracting requirements from job-description prose and writing a readable briefing; both outputs are validated and grounded, both have deterministic fallbacks.
- **Efficient GitHub access** - one batched GraphQL query for all selected repositories plus one file-tree call each, cached by last-push time.
- **Minimal personal data** - the resume never leaves the browser; guests keep progress in local storage; optional "Sign in with GitHub" stores only GitHub id, login, name, avatar and progress (deletable at any time); receipts live in the URL fragment.

## Outcomes it is designed to improve

- Time for a student to know *what to work on next* for a specific role: from scattered research to one session.
- Quality of portfolio projects: from tutorial clones to projects with tests, CI and deployment.
- Credibility of a student's claims in placement conversations: from "I know Redis" to a receipt showing where.

These are design goals; RoleReady has not been evaluated with a user study.
