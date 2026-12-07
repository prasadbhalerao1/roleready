# Design system

**Feel:** a calm, editorial engineering tool — warm paper, precise ink, generous whitespace. Confident, not
flashy. The roadmap graph is the one visually rich surface; everything around it stays quiet.

**Never:** purple/pink gradients, card overload, glass everywhere, emoji UI, hover-only information, centered
walls of text, "AI sparkle" clichés, stock illustrations.

## Tokens (`frontend/src/styles/tokens.css`) — values are binding; ratios verified by `tokens.test.ts`

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#FAF8F4` | `#111317` | page |
| `--surface` | `#FFFFFF` | `#191C22` | cards, drawers |
| `--surface-2` | `#F2EEE7` | `#20242B` | subtle fills, code chips |
| `--ink` | `#16181D` | `#EEEAE2` | primary text |
| `--ink-muted` | `#4B505A` | `#A7ACB5` | secondary text |
| `--border` | `#E2DCD2` | `#2C3139` | hairlines (decorative) |
| `--border-strong` | `#8A8F98` | `#6B717C` | input borders (≥ 3:1) |
| `--accent` | `#1F3A5F` | `#9DBCE6` | primary actions, links, focus |
| `--accent-ink` | `#FFFFFF` | `#0C1726` | text on accent |
| `--evidence` | `#2E6A4E` | `#7DC4A0` | built / proof-checked |
| `--signal` | `#8A5A00` | `#E2B866` | used / partial |
| `--claim` | `#5A5F6B` | `#B3B8C2` | claimed (neutral grey — a claim is not evidence) |
| `--danger` | `#A23B2A` | `#F09080` | errors, missing |
| `--focus` | `#1F3A5F` | `#9DBCE6` | 2px ring + 2px offset |
| `--phase-1..6` | `#1F5F8B` `#2E6A4E` `#8A5A00` `#A23B2A` `#3D5A80` `#6B5B2E` | `#8EC1E6` `#7DC4A0` `#E2B866` `#F09080` `#A9C1E0` `#D4C08A` | roadmap stage edges/badges (always with stage number) |

The contrast test must pass for: ink, ink-muted, accent,
evidence, signal, claim, danger on bg/surface/surface-2 (≥ 4.5:1) and accent-ink on accent (≥ 4.5:1); border-strong
and focus vs bg (≥ 3:1). If a value fails, adjust lightness only, keep hue, and note it here.

**Theme:** follows `prefers-color-scheme`, toggle in header (remembered in localStorage), `color-scheme` set.

## Type

- Display: **Fraunces Variable** (self-hosted woff2, Latin subset, `font-display: swap`, preload) — H1/H2 only, optical size on, weight 500–600, tight tracking.
- UI/body: system stack `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; mono for paths: `ui-monospace, "SFMono-Regular", Consolas, monospace`.
- Fluid scale with `clamp()`: h1 `clamp(2.4rem, 5vw + 1rem, 4.25rem)`, h2 `clamp(1.6rem, 2.5vw + 1rem, 2.4rem)`, body 1rem/1.6, small .875rem.

## Layout & components

- 12-col grid, max content width 1120 px, 16 px gutters on mobile, 24–32 px desktop; 8 px spacing scale; radius 10 px (cards) / 8 px (controls) / 999 px (pills).
- Hairline borders over shadows; one soft shadow token for overlays only.
- **Evidence citation chip** (signature element): mono path in a `--surface-2` chip with repo name and rule ID, e.g. `campus-canteen-api / prisma/schema.prisma · db.prisma-postgres`.
- **Status pill:** icon + label + colour (`CheckCircle2` Proof-checked, `Hammer` Built, `Package` Used, `MessageSquare` Claimed, `CircleDashed` Not seen, `Lock` Locked, `ArrowRight` Next).
- Header: wordmark "RoleReady" (Fraunces), nav (Dashboard, Roadmap, Projects), theme toggle. Footer: privacy line + disclaimer.

## Motion (`frontend/src/styles/motion.ts`)

- **Hard rule: every animation and transition completes in ≤ 300 ms** (tokens: 120 / 200 / 280 ms; staggers count toward the total); easing `cubic-bezier(.2,.8,.2,1)`. Animate `transform`/`opacity` only.
- Signature moment: the 3-stage analysis sequence — each stage line fills, then results cross-fade in; evidence counts tick up (skipped under reduced motion).
- Page transitions via View Transitions API when supported; instant otherwise and under reduced motion.
- First paint is always real content at full opacity.

## Signature interaction — the Evidence Map

The product's distinctive visual: an interactive SVG on the dashboard that draws **repositories on the left and
role skills on the right, connected by lines whose weight shows evidence depth** (dashed = used, solid = built,
double = proof-checked). Hover or focus a repo → its skill links light up and others dim; focus a skill → the repos
that prove it light up and the citation chips appear beside it. Skills with no links sit in a "gaps" column, so the
picture literally shows *what your code proves and what it doesn't*.

- Built with plain SVG + CSS transitions (no chart library); lines animate in with `stroke-dashoffset` once, skipped under reduced motion.
- Accessibility: repos and skills are real `<button>`s in DOM order (Tab/arrow keys move through them), `aria-pressed` for the active item, live-region sentence ("campus-canteen-api provides evidence for 5 skills: …"). A "View as table" toggle shows the identical data as a `<table>`; on < 640 px the table is the default.
- Performance: ≤ 10 repos × ≤ 25 skills — computed once per analysis, memoised.

Information density: prefer compact, information-rich rows over large decorative cards; whitespace separates
groups, it is not filler. Avoid repeated identical card grids — vary composition per screen (editorial hero, map,
ranked list, checklist).

## Screens — key visual notes

- **Landing:** left-aligned editorial hero, large Fraunces H1, a single input row (role select + GitHub username + CTA). Right/below: a live-looking sample evidence card (static SVG/HTML, not an image) showing a citation chip. Subtle paper grain via tiny inline SVG noise at 3% opacity.
- **Dashboard:** "Next action" card spans full width; below, a 3-column grid (evidence summary, top gaps, recommended project) collapsing to one column on mobile.
- **Roadmap:** graph on `--surface-2` canvas, nodes as compact cards with status pill; edges `--border-strong`; selected node ring `--focus`.
- **Proof Check results:** checklist rows with status icon, criterion label, citation chips; summary bar "6 of 8 signals found" (text, not a percentage gauge).
