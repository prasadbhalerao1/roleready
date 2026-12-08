/**
 * @file Test setup for the frontend project: DOM matchers and the browser API shims jsdom lacks.
 * Owns: global test configuration only (axe assertions live in ./axe.ts).
 * Does not: mock application modules.
 * Why: every component test starts from the same clean DOM and the same browser surface.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

// jsdom has no matchMedia; components read it for reduced motion and theme.
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

// jsdom does not implement scrolling; route changes call window.scrollTo.
Object.defineProperty(window, "scrollTo", { writable: true, value: () => undefined });

// jsdom has no ResizeObserver; the roadmap canvas (React Flow) measures its container with it.
class ResizeObserverStub {
  observe = (): undefined => undefined;
  unobserve = (): undefined => undefined;
  disconnect = (): undefined => undefined;
}
Object.defineProperty(window, "ResizeObserver", { writable: true, value: ResizeObserverStub });
