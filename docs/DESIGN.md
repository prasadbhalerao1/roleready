# Design system

**Feel:** a calm, mature product UI in the tradition of the best developer tools - neutral paper, ink, hairline
borders, very soft layered shadows, one indigo accent used sparingly. Tight heavy sans headlines (Geist) with a single
serif italic accent word (Fraunces). The product itself (the evidence window, the Evidence Map) is the visual.

**Never:** pill-badge labels everywhere, numbered circles, pastel aurora blobs, purple gradients, card overload, glass
everywhere, emoji UI, hover-only information, mono uppercase "terminal" labels (mono is only for file paths), centred
walls of text, "AI sparkle" clichés, stock illustrations, a blue-tinted navy dark mode.

## Tokens (`frontend/src/styles/tokens.css`) - values are binding; ratios verified by `tokens.test.ts`

Light is the default. Dark is neutral zinc (true greys, white primary button), chosen in the header or via "system".

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#FAFAF9` | `#09090B` | page |
| `--surface` | `#FFFFFF` | `#111113` | cards, drawers |
| `--surface-2` | `#F3F3F1` | `#18181B` | subtle fills, code chips |
| `--ink` | `#0C0C0E` | `#FAFAFA` | primary text, primary button |
| `--ink-muted` | `#5B5E66` | `#A1A1AA` | secondary text |
| `--border` | `#E7E6E2` | `#27272A` | hairlines (decorative) |
| `--border-strong` | `#8B8E96` | `#71717A` | input borders (≥ 3:1) |
| `--accent` | `#4338CA` | `#A5B4FC` | links, focus, highlights (sparingly) |
| `--accent-ink` | `#FFFFFF` | `#18181B` | text on accent |
| `--evidence` | `#166534` | `#4ADE80` | built / proof-checked |
| `--signal` | `#92400E` | `#FBBF24` | used / partial |
| `--claim` | `#565B6B` | `#B4B4BD` | claimed (neutral grey - a claim is not evidence) |
| `--danger` | `#B42318` | `#F87171` | errors, missing |
| `--focus` | `#4338CA` | `#A5B4FC` | 2px ring + 2px offset |
| `--shadow-card` / `--shadow-overlay` | 1-3 px hairline shadows / layered 8-64 px | ring + deep shadow | cards / windows, drawers |
| `--radius-card` / `--radius-control` | 14 px / 10 px | same | |

The contrast test must pass for: ink, ink-muted, accent,
evidence, signal, claim, danger on bg/surface/surface-2 (≥ 4.5:1) and accent-ink on accent (≥ 4.5:1); border-strong
and focus vs bg (≥ 3:1). If a value fails, adjust lightness only, keep hue, and note it here.

**Theme:** light by default; header toggle cycles light → dark → system (follows the OS), remembered in localStorage and applied before first paint by an inline script in `index.html` (allowed by its sha256 in the CSP); `color-scheme` set.

## Type

- Headlines: **Geist Variable** 600-620, letter-spacing -0.035em; **Fraunces Variable** italic only for one accent word per headline (`.serif-accent`) and the wordmark. Both self-hosted via @fontsource (no third-party font requests).
- UI/body: Geist Variable with a system fallback; mono (`ui-monospace`, Consolas) only for file paths and rule ids.
- Fluid scale with `clamp()`: h1 `clamp(2.4rem, 5vw + 1rem, 4.25rem)`, h2 `clamp(1.6rem, 2.5vw + 1rem, 2.4rem)`, body 1rem/1.6, small .875rem.

## Layout & components

- 12-col grid, max content width 1120 px, 16 px gutters on mobile, 24-32 px desktop; 8 px spacing scale; radius 10 px (cards) / 8 px (controls) / 999 px (pills).
- Hairline borders over shadows; one soft shadow token for overlays only.
- **Evidence citation chip** (signature element): mono path in a `--surface-2` chip with repo name and rule ID, e.g. `campus-canteen-api / prisma/schema.prisma · db.prisma-postgres`.
- **Status pill:** icon + label + colour (`CheckCircle2` Proof-checked, `FlaskConical` Tested, `Hammer` Implementation, `Package` Dependency, `MessageSquare` Claimed, `CircleDashed` Not observed, `Lock` Locked, `ArrowRight` Next).
- Header: wordmark "RoleReady" (Fraunces), nav (Dashboard, Roadmap, Projects), theme toggle. Footer: privacy line + disclaimer.

## Motion (`frontend/src/styles/motion.ts`)

- **Hard rule: every animation and transition completes in ≤ 300 ms** (tokens: 120 / 200 / 280 ms; staggers count toward the total); easing `cubic-bezier(.2,.8,.2,1)`. Animate `transform`/`opacity` only.
- Signature moment: the 3-stage analysis sequence - each stage line fills, then results cross-fade in; evidence counts tick up (skipped under reduced motion).
- Page transitions via View Transitions API when supported; instant otherwise and under reduced motion.
- First paint is always real content at full opacity.

## Signature interaction - the Evidence Map

The product's distinctive visual: an interactive SVG on the dashboard that draws **repositories on the left and
role skills on the right, connected by lines whose weight shows evidence depth** (dashed = used, solid = built,
double = proof-checked). Hover or focus a repo → its skill links light up and others dim; focus a skill → the repos
that prove it light up and the citation chips appear beside it. Skills with no links sit in a "gaps" column, so the
picture literally shows *what your code proves and what it doesn't*.

- Built with plain SVG + CSS transitions (no chart library); lines animate in with `stroke-dashoffset` once, skipped under reduced motion.
- Accessibility: repos and skills are real `<button>`s in DOM order (Tab/arrow keys move through them), `aria-pressed` for the active item, live-region sentence ("campus-canteen-api provides evidence for 5 skills: …"). A "View as table" toggle shows the identical data as a `<table>`; on < 640 px the table is the default.
- Performance: ≤ 10 repos × ≤ 25 skills - computed once per analysis, memoised.

Information density: prefer compact, information-rich rows over large decorative cards; whitespace separates
groups, it is not filler. Avoid repeated identical card grids - vary composition per screen (editorial hero, map,
ranked list, checklist).

## Landing page - "watch your code turn into evidence"

The landing is the jury's first impression and must feel alive, while LCP stays static text (headline + input render
immediately at full opacity; everything below is enhancement). Every motion ≤ 300 ms per step; sequences are chains of
short steps, never one long animation. All decorative layers `aria-hidden`; all of it disabled under reduced motion
(final states shown).

1. **Hero.** Left: H1 "Know where you stand." with a hand-drawn SVG underline that draws on (`stroke-dashoffset`, 280 ms) after
   first paint; sub-line; one input row (role select · GitHub username · "Analyse my GitHub" - magnetic button on
   `hover:hover` devices, press scale .97); secondary "Explore a demo profile". Right: **live evidence demo** - an inline-SVG
   mini file tree (`package.json`, `prisma/schema.prisma`, `tests/`, `.github/workflows`) where each file in turn highlights
   (120 ms), a thin line travels to a skill chip (280 ms) and the chip flips Not observed → Built with a check (200 ms); loops
   every ~4 s, pauses on hover/focus and when off-screen (IntersectionObserver), has a visible pause control. Background:
   3% paper grain + a soft spotlight that follows the pointer (desktop, `pointer: fine` only, transform-based).
2. **Three sources, three jobs.** GitHub / Resume / Job description as three columns; scroll-driven (`animation-timeline: view()`)
   reveal of each column's verdict line ("Evidence" / "Claims" / "Requirements"). Content is visible without the animation.
3. **The evidence ladder.** Interactive 5-step slider (keyboard arrows supported, `role="slider"`): Not observed → Claimed → Used →
   Built → Proof-checked; each step swaps an example citation chip with a 200 ms cross-fade.
4. **Roadmap preview.** A static mini mind-map whose branches draw in on view (280 ms per branch, staggered ≤ 60 ms, capped so the
   whole reveal ≤ 300 ms after the last branch starts).
5. **Proof Check demo.** A checklist that ticks itself on view (each tick 200 ms) ending with "6 of 8 signals found" and a receipt
   card that lifts in.
6. **Honesty strip.** "No job-readiness scores. No resume uploads to servers. Public repos only." with small icons.
7. **Final CTA.** Repeat the input row; footer with privacy, disclaimer, GitHub link, docs.

Below-the-fold sections are separate lazy components; the hero demo SVG is inline (no request) and < 8 KB.

## Micro-interaction catalogue (tokens in `frontend/src/styles/motion.ts`)

| Element | Interaction | Duration |
|---|---|---|
| Buttons | hover lift `translateY(-1px)`, press scale .97, loading spinner swap | 120 ms |
| Focus ring | grows from 0 to 2 px offset | 120 ms |
| Inputs | label colour + border-strong on focus; error shake 2 × 4 px | 120 / 200 ms |
| Checkbox / milestone | SVG tick draws | 200 ms |
| Status pill change | icon cross-fade + colour transition | 200 ms |
| Tabs (Mind map / Timeline / List) | sliding indicator (transform) | 200 ms |
| Drawer / detail panel | slide 16 px + fade | 240 ms |
| Toasts | slide up 8 px + fade | 200 ms |
| Route change | View Transition cross-fade | 200 ms |
| Evidence Map link highlight | line opacity + stroke width | 160 ms |
| Counts (evidence summary) | count-up | 280 ms max |
| Copy-to-clipboard | copy icon morphs to check | 160 ms |
| Roadmap node select | scale 1.02 + ring | 160 ms |
| Analysis stages | each stage line fills, check pops (scale 0.8→1) | 280 ms per stage |
| Skeletons | static (no shimmer loops); replaced by content with a 160 ms fade | 160 ms |

## Loading & waiting - the user must never feel stuck

| Moment | What the user sees | Rule |
|---|---|---|
| First load (before JS) | Branded shell already in `index.html`: header wordmark, page background, hero headline text - inline critical CSS, no white flash | visible < 300 ms on 4G |
| Any click / submit | Instant feedback: button enters pressed + loading state, label changes ("Analysing…"), input locked | ≤ 100 ms (Doherty threshold) |
| Route change to a lazy chunk | Nothing for 150 ms (avoids flicker); then a 2 px top progress bar that advances in ≤ 280 ms steps toward 90 % and completes on load | chunks prefetched on hover/focus so most changes are instant |
| Data the user already had | Shown immediately from the store/cache, refreshed in the background with a small "Updating…" tag | never blank a screen that had data |
| Waiting for data the first time | Skeletons with the exact final layout (no layout shift) + a one-line status text | no generic full-page spinner anywhere |
| GitHub analysis (2-5 s) | Determinate 3-stage checklist (Fetching repos → Reading your code → Mapping to role) with real progress from the API (`repos 4/10`), each stage ticks as it completes | stage text updates at least every 1 s |
| Slow request (> 6 s) | Status adds "Still working - large repositories take longer" + **Cancel** and **Continue with what we have** (partial results) | user always has a next action |
| AI briefing | Dashboard renders fully without it; briefing panel shows its own skeleton; on fallback swaps to template with a label | AI never blocks the page |
| Saves | Optimistic: UI updates instantly; a quiet "Saved" / "Saving…" indicator; on failure a toast with Retry and nothing lost | no modal spinners for saves |
| Failure | Designed error state with plain-language cause, what still works, and one primary action (Retry / Continue as guest / Go to dashboard) + requestId | never a dead end |

Indeterminate animations are built from short steps (≤ 280 ms each), consistent with the 300 ms motion rule; under reduced
motion the progress bar and stages update without movement. All waiting regions set `aria-busy` and announce stage changes
through a polite live region.

## Screens - key visual notes

- **Dashboard:** "Next action" card spans full width; below, a 3-column grid (evidence summary, top gaps, recommended project) collapsing to one column on mobile.
- **Roadmap:** graph on `--surface-2` canvas, nodes as compact cards with status pill; edges `--border-strong`; selected node ring `--focus`.
- **Proof Check results:** checklist rows with status icon, criterion label, citation chips; summary bar "6 of 8 signals found" (text, not a percentage gauge).
