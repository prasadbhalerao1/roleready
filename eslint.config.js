/**
 * @file Repository-wide ESLint flat config.
 * Owns: type-checked TypeScript rules, size/complexity limits, accessibility and layer-boundary rules.
 * Does not: format code (Prettier does) or find unused exports (knip does).
 * Why: CLAUDE.md §5 limits are only real if a machine enforces them on every commit.
 */
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import jsdoc from "eslint-plugin-jsdoc";
import globals from "globals";

const ROOT = import.meta.dirname;

/** Imports that would break the one-way dependency direction (CLAUDE.md §4). */
const sharedBoundary = {
  patterns: [
    {
      group: ["**/frontend/**", "**/backend/**", "@roleready/frontend*", "@roleready/backend*"],
      message: "shared/ must not import app code.",
    },
    {
      group: ["react", "react-dom", "hono", "hono/*", "node:*"],
      message: "shared/ is pure and isomorphic: no React, server or Node APIs.",
    },
  ],
};

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.vercel/**",
      "coverage/**",
      "research/**",
      "**/*.d.ts",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      jsdoc.configs["flat/recommended-typescript-error"],
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: ROOT,
      },
    },
    rules: {
      "max-lines": ["error", { max: 200, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
      complexity: ["error", 10],
      "max-params": ["error", 4],
      "max-depth": ["error", 3],
      "no-console": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "Render external text as text nodes (SECURITY.md).",
        },
      ],
      "jsdoc/require-jsdoc": [
        "error",
        {
          publicOnly: true,
          require: { FunctionDeclaration: true, ArrowFunctionExpression: false },
        },
      ],
      "jsdoc/require-param": "error",
      "jsdoc/require-returns": "error",
      "jsdoc/tag-lines": "off",
    },
  },
  {
    // React components document their props on the exported props type; requiring an @param per destructured
    // prop would duplicate that and drift. The `props` parameter itself still needs an @param.
    files: ["frontend/**/*.tsx"],
    rules: {
      "jsdoc/require-param": ["error", { checkDestructured: false }],
      "jsdoc/check-param-names": ["error", { checkDestructured: false }],
      // A component's JSX is markup, not logic: one element per line inflates line counts and each conditional
      // render counts as a branch. Components get 90 lines and complexity 12; plain .ts logic keeps 50 and 10.
      "max-lines-per-function": ["error", { max: 90, skipBlankLines: true, skipComments: true }],
      complexity: ["error", 12],
    },
  },
  {
    files: ["shared/**/*.ts"],
    rules: { "no-restricted-imports": ["error", sharedBoundary] },
  },
  {
    files: ["frontend/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat["recommended-latest"], jsxA11y.flatConfigs.strict],
    languageOptions: { globals: globals.browser },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/backend/**", "@roleready/backend*"],
              message: "The SPA talks to the API only over HTTP.",
            },
          ],
        },
      ],
      // A React component's return value is its rendered JSX; documenting it adds noise, not information.
      "jsdoc/require-returns": "off",
    },
  },
  {
    files: ["frontend/src/pages/**/*.tsx"],
    rules: { "max-lines": ["error", { max: 250, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ["backend/**/*.ts"],
    languageOptions: { globals: globals.node },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/frontend/**", "@roleready/frontend*"],
              message: "The API never imports UI code.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.test.{ts,tsx}", "tests/**/*.ts"],
    rules: {
      // Table-driven suites are long by design; each case stays small.
      "max-lines-per-function": "off",
      // it.each rows are spread into positional parameters.
      "max-params": "off",
      "max-lines": "off",
      "jsdoc/require-jsdoc": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
  {
    files: ["frontend/public/**/*.js"],
    languageOptions: { globals: globals.browser, sourceType: "script" },
  },
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: { globals: globals.node },
    rules: { "no-console": "off" },
  },
);
