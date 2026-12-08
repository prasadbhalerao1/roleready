# Accessibility (target: WCAG 2.2 AA)

## Built-in, not bolted on

- **Semantics:** `header`/`nav`/`main`/`footer` landmarks on every page, one `h1` per route, logical heading order, skip link to `#main`.
- **Route changes:** focus moves to the new page `h1` and `document.title` updates (`frontend/src/app/use-route-focus.ts`).
- **Forms:** every input has a visible `<label>`; errors use `aria-invalid` + `aria-describedby` and clear when fixed; the first invalid field receives focus on submit.
- **Live regions:** analysis progress, AI briefing, Proof Check results and toasts announce via `aria-live="polite"`; errors via `role="alert"`; loading regions set `aria-busy`.
- **Keyboard:** all flows operable by keyboard. Radix primitives provide focus trapping, Escape-to-close and focus return to the opener for dialogs/drawers. Roadmap map nodes are real buttons in reading order (phase, then its skills); the **Phases** and **Weekly plan** tabs are full text equivalents, and on small screens the map collapses to one column.
- **Colour is never the only signal:** evidence levels and roadmap statuses always pair colour with an icon and a text label.
- **Contrast:** tokens chosen to pass by construction and verified by an automated contrast test in both themes (DESIGN.md lists ratios).
- **Focus:** visible `:focus-visible` ring using a dedicated token (≥ 3:1 against adjacent colours), never removed.
- **Motion:** all animation is `transform`/`opacity`; `prefers-reduced-motion: reduce` disables movement and shows final states; nothing starts hidden.
- **Transparency:** glass surfaces fall back to solid under `prefers-reduced-transparency` and when `backdrop-filter` is unsupported.
- **Responsive:** works at 320 px width and 200% zoom without horizontal scroll; touch targets ≥ 44 × 44 px.
- **Language:** `<html lang="en">`; icons that convey meaning have `aria-label`; decorative SVGs `aria-hidden`.
- **Forced colours:** `@media (forced-colors: active)` keeps borders and focus visible.

## Verification

Automated: `vitest-axe` on every page/feature in both themes, `@axe-core/playwright` on the E2E path, Lighthouse
Accessibility on the deployed URL. Manual (recorded in EVALUATION_EVIDENCE.md): keyboard-only demo run, 320 px, 200% zoom,
screen-reader spot check (NVDA) of onboarding and Proof Check.
