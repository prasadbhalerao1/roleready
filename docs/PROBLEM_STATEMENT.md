# Problem statement

**Vertical:** Campus - career development and placement preparation.

## The user

**Primary persona - Aarav, 3rd-year B.E. (Computer Engineering), Pune.**
Placement season starts in four months. Aarav wants a Backend Developer internship. He has a resume,
a GitHub profile with 9 repositories (two college projects, a todo API, assorted tutorial clones), and a
job description copied from a company's careers page. He studies 6-8 hours a week outside class.

**Secondary persona - Sneha, final-year student aiming for an ML Specialist role**, whose GitHub is mostly Jupyter notebooks
and Kaggle-style experiments; she needs to know which ML skills her work actually demonstrates (data wrangling, model
evaluation) and what single project would show production-grade ML (serving, monitoring) before interviews.

## What they do today, and why it fails

| Today | Why it fails |
|---|---|
| Read generic "developer roadmaps" | Same list for everyone; ignores what the student has already built. |
| Paste resume into a "skill gap" tool | Trusts self-written claims; outputs an unexplained percentage. |
| Collect project ideas ("build a URL shortener") | No acceptance bar - a single POST endpoint "counts", so nothing is learned or proven. |
| Ask seniors / placement cell | Advice is anecdotal and not specific to the job description in hand. |

The core failure: **no tool connects what the employer asks for, to what the student has actually
built, to what they should build next - with evidence a recruiter or placement officer could check.**

## Our solution - Sarathi

Sarathi treats the student's **own code** as the primary evidence and reconciles three sources with
three distinct jobs:

| Source | Question it answers | Trust level |
|---|---|---|
| GitHub (public repos) | *What have you actually built?* | Evidence, graded by depth: used → built → tested |
| Resume (PDF / pasted text) | *What do you claim?* | Claim only - never promoted to evidence |
| Job description | *What does this employer require?* | Requirement weight - never student evidence |

From these it produces:

1. **Evidence profile** - every skill shows its level and the exact repository + file that produced it
   (e.g. *PostgreSQL → Built: `shop-api/prisma/schema.prisma` matched rule `db.prisma-postgres`*).
2. **Prioritised, prerequisite-ordered roadmap** - a transparent formula (role importance × JD emphasis
   × evidence gap), topologically sorted so no skill appears before its prerequisites.
3. **One recommended project** - chosen because it covers the most high-priority gaps, with milestones
   and acceptance criteria written like a real engineering ticket.
4. **Proof Check** - the student links their project repository; Sarathi checks it against the
   project's acceptance criteria (tests present and non-empty, CI configured, required dependencies,
   implementation files, commit history spread over days, README sections, repo ownership) and moves
   the related skills to *Proof-checked* with every signal cited.
5. **Proof Receipt** - a shareable link summarising checked signals that a placement officer or
   recruiter can open without an account.

## Why this is different

- **Evidence over self-assessment.** Claims and evidence are separate states; a resume mention can never
  turn a skill green.
- **Explainable by construction.** Every status has a rule ID and a file path. No black-box score.
- **Closes the loop.** Most guidance ends at "learn X". Sarathi ends at "here is checked evidence that
  you built X" - the thing that actually changes a placement interview.
- **Responsible AI.** The LLM never sees the resume, never decides a status, and every AI sentence is
  validated against the computed analysis before it is shown.
- **Works on day one with zero setup.** No login or sign-up (progress stays in the browser and can be exported or deleted); no paid key required by the student; a seeded demo
  profile shows the full loop in under two minutes.

## Success criteria for a student session

- Within 60 seconds of entering a GitHub username, the student sees which role skills their repos
  evidence, with file-level citations.
- The roadmap's first "Next" item is always a skill whose prerequisites are satisfied.
- The recommended project names the gaps it covers.
- After a Proof Check, at least one skill visibly changes state and the roadmap re-prioritises.

## Out of scope (deliberately)

Private repositories (planned via a read-only GitHub App - see DECISIONS.md D-012), automatic code
execution or grading, job-readiness percentages, recruiter-side dashboards, non-technical roles.
