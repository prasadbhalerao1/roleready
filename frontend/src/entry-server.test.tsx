/**
 * @file Test for the build-time landing render.
 * Owns: proving the prerendered HTML contains the real landing content.
 * Does not: test hydration (checked in the browser; see EVALUATION_EVIDENCE).
 * Why: crawlers, AI agents and the first paint all rely on this HTML.
 */
import { describe, expect, it } from "vitest";
import { render } from "./entry-server.tsx";

describe("entry-server", () => {
  it("renders the landing page with its headline, composer and navigation", () => {
    const html = render();
    expect(html).toContain("Know where you");
    expect(html).toContain('placeholder="GitHub username"');
    expect(html).toContain('href="/dashboard"');
    expect(html).not.toContain("Page not found");
  });
});
