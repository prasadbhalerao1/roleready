/**
 * @file Motion tokens (DESIGN.md §Motion) - the only source of animation durations and easing in the app.
 * Owns: duration tokens, the easing curve, stagger limits and the reduced-motion query.
 * Does not: animate anything itself.
 * Why: CLAUDE.md principle 7 - every animation finishes within 300 ms; centralising durations makes that auditable.
 */

/** Durations in milliseconds; every value is ≤ 300 ms by rule. */
export const DURATION = {
  fast: 120,
  base: 200,
  slow: 280,
} as const;

/** Upper bound for any single animation, including staggers. */
export const MAX_MOTION_MS = 300;

/**
 * Delay between staggered items; total stagger + duration must stay within MAX_MOTION_MS. Design-system token.
 * @public
 */
export const STAGGER_MS = 40;

/**
 * Standard easing: quick start, soft landing. Design-system token.
 * @public
 */
export const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/**
 * Delay before showing a route progress bar, so fast navigations never flash one. Design-system token.
 * @public
 */
export const PROGRESS_DELAY_MS = 150;

/**
 * After this long a request offers Cancel / Continue with partial results (DESIGN.md §Loading). Design-system token.
 * @public
 */
export const SLOW_REQUEST_MS = 6_000;

/**
 * After this long a wait says GitHub is slower than usual and suggests Cancel and retry. A first analysis of a
 * large account measured 22-24 s on a cold server (2026-12-08), so the message appears before that point.
 * @public
 */
export const VERY_SLOW_REQUEST_MS = 20_000;

/**
 * Builds a CSS transition string from tokens.
 * @param properties - CSS properties to transition (prefer transform and opacity).
 * @param duration - Duration token.
 * @returns Transition value.
 * @example transition(["opacity", "transform"], DURATION.base) // "opacity 200ms cubic-bezier(...), transform 200ms ..."
 */
export function transition(
  properties: readonly string[],
  duration: number = DURATION.base,
): string {
  return properties.map((p) => `${p} ${Math.min(duration, MAX_MOTION_MS)}ms ${EASE}`).join(", ");
}

/**
 * Stagger delay for item `index`, capped so the last item still finishes within MAX_MOTION_MS.
 * @param index - Item position (0-based).
 * @param duration - Each item's duration.
 * @returns Delay in milliseconds.
 */
export function staggerDelay(index: number, duration: number = DURATION.fast): number {
  return Math.min(index * STAGGER_MS, Math.max(0, MAX_MOTION_MS - duration));
}

/**
 * Whether the user asked for reduced motion.
 * @returns True when animations should jump to their final state.
 * @public
 */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
