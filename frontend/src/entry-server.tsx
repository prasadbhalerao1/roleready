/**
 * @file Build-time render of the landing page to HTML (used by scripts/prerender.mjs).
 * Owns: rendering AppRoutes at "/" with a static location.
 * Does not: run in the browser or touch storage (every browser-only value has a server snapshot).
 * Why: shipping the landing as real HTML makes the first paint the final content (Lighthouse LCP) and lets crawlers
 * and AI agents read the page without running JavaScript; the client hydrates the same tree.
 */
import "./zod-config.ts";
import { renderToString } from "react-dom/server";
import { Router } from "wouter";
import { AppRoutes } from "./app/App.tsx";

/**
 * Renders the landing page.
 * @returns HTML for the contents of #root.
 */
export function render(): string {
  return renderToString(
    <Router ssrPath="/">
      <AppRoutes />
    </Router>,
  );
}
