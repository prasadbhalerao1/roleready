/**
 * @file Root Vitest configuration with one project per workspace.
 * Owns: test environments (node for shared/backend, jsdom for frontend) and coverage thresholds.
 * Does not: run browser tests; user journeys are full-router jsdom tests (D-054) and scripts/smoke.mjs checks live URLs.
 * Why: one runner across the monorepo gives a single coverage report and one `npm test`.
 */
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "shared", root: "shared", environment: "node" } },
      { test: { name: "backend", root: "backend", environment: "node" } },
      {
        extends: "frontend/vite.config.ts",
        test: {
          name: "frontend",
          root: "frontend",
          environment: "jsdom",
          setupFiles: [resolve(import.meta.dirname, "frontend/src/test/setup.ts")],
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["shared/**/*.ts", "backend/src/**/*.ts", "frontend/src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.test.*",
        "**/*.d.ts",
        "backend/src/node.ts",
        "backend/src/vercel.ts",
        // Evaluation CLI: needs live provider keys, never runs in production.
        "backend/src/**/__eval__/run-eval.ts",
        "frontend/src/main.tsx",
      ],
      reporter: ["text-summary", "json-summary"],
      // TESTING.md: the decision engine is fully covered; everything else stays above 90%.
      thresholds: {
        lines: 90,
        branches: 90,
        functions: 90,
        statements: 90,
        // D-045: impossible Map-miss fallbacks (required by noUncheckedIndexedAccess) are the only uncovered branches.
        "shared/domain/**": { lines: 100, branches: 95, functions: 100, statements: 100 },
      },
    },
  },
});
