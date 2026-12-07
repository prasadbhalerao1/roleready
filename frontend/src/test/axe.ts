/**
 * @file Accessibility assertion shared by every component and page test.
 * Owns: running axe-core on a rendered container and failing with readable rule ids.
 * Does not: render anything or configure rules away (no rule is disabled).
 * Why: comparing the violation list gives a typed assertion and a clear diff of which rule failed and where.
 */
import { axe } from "vitest-axe";
import { expect } from "vitest";

/**
 * Asserts that axe finds no violations in the given element.
 * @param container - Rendered root (or document.body for portalled overlays).
 * @returns Resolves when the check passes.
 * @example await expectAccessible(render(<Button>Save</Button>).container);
 */
export async function expectAccessible(container: Element): Promise<void> {
  const results = await axe(container);
  expect(
    results.violations.map(
      (violation) =>
        `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
    ),
  ).toEqual([]);
}
