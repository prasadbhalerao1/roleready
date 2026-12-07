/**
 * @file Test setup for the frontend project: DOM matchers, axe matcher and browser API shims jsdom lacks.
 * Owns: global test configuration only.
 * Does not: mock application modules.
 * Why: every component test can assert accessibility (`toHaveNoViolations`) without boilerplate.
 */
import "@testing-library/jest-dom/vitest";
import * as axeMatchers from "vitest-axe/matchers";
import { cleanup } from "@testing-library/react";
import { afterEach, expect } from "vitest";

expect.extend(axeMatchers);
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
