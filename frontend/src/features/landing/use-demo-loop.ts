/**
 * @file Step counter for decorative demos that pauses on hover, on focus inside, and while off-screen.
 * Owns: the interval and the pause signals (pointer, focus, IntersectionObserver, explicit pause).
 * Does not: render anything or run at all under reduced motion (the caller passes `enabled: false`).
 * Why: WCAG 2.2.2 - moving content must pause on interaction and stop when nobody can see it.
 */
import { useEffect, useState, type RefObject } from "react";

/**
 * Tracks whether the element is hovered/focused or off-screen.
 * @param root - Element to observe.
 * @returns True while the loop should hold still.
 */
function useHeld(root: RefObject<HTMLElement | null>): boolean {
  const [inside, setInside] = useState(false);
  const [offScreen, setOffScreen] = useState(false);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const hold = () => {
      setInside(true);
    };
    const release = () => {
      setInside(false);
    };
    const events = [
      ["pointerenter", hold],
      ["pointerleave", release],
      ["focusin", hold],
      ["focusout", release],
    ] as const;
    for (const [name, handler] of events) element.addEventListener(name, handler);
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            setOffScreen(entry ? !entry.isIntersecting : false);
          });
    observer?.observe(element);
    return () => {
      for (const [name, handler] of events) element.removeEventListener(name, handler);
      observer?.disconnect();
    };
  }, [root]);
  return inside || offScreen;
}

/**
 * Cycles 0..steps (inclusive, plus one rest step) every `intervalMs` while running.
 * @param options - Loop options.
 * @param options.root - Element whose hover/focus/visibility pauses the loop.
 * @param options.steps - Number of visible steps.
 * @param options.intervalMs - Time per step.
 * @param options.enabled - False to show the final state with no motion.
 * @param options.paused - Explicit pause (user control).
 * @returns Current step.
 */
export function useDemoLoop(options: {
  root: RefObject<HTMLElement | null>;
  steps: number;
  intervalMs: number;
  enabled: boolean;
  paused: boolean;
}): number {
  const { root, steps, intervalMs, enabled, paused } = options;
  const held = useHeld(root);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!enabled || paused || held) return;
    const timer = window.setInterval(() => {
      setStep((s) => (s >= steps + 1 ? 0 : s + 1));
    }, intervalMs);
    return () => {
      window.clearInterval(timer);
    };
  }, [enabled, paused, held, steps, intervalMs]);
  return enabled ? step : steps;
}
