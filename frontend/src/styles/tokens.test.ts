/**
 * @file WCAG contrast test for every text/background token pair in both themes, plus motion and theme helpers.
 * Owns: relative-luminance maths, the pairs DESIGN.md requires, and theme persistence behaviour.
 * Does not: render components (component tests run axe).
 * Why: accessible colour is guaranteed by construction; a token edit that breaks contrast fails CI.
 */
import { describe, expect, it } from "vitest";
import { DURATION, MAX_MOTION_MS, staggerDelay, transition } from "./motion.ts";
import { applyThemePreference, readThemePreference } from "./theme.ts";

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// Vitest may run from the repo root or the frontend folder; read the stylesheet from whichever exists.
const cssPath =
  ["frontend/src/styles/tokens.css", "src/styles/tokens.css"]
    .map((p) => resolve(process.cwd(), p))
    .find((p) => existsSync(p)) ?? "";
const css = readFileSync(cssPath, "utf8");

/**
 * Extracts `--name: #hex` declarations from a CSS block.
 * @param block - CSS text.
 * @returns Token name → hex colour.
 */
function tokensIn(block: string): Map<string, string> {
  return new Map(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].flatMap((m) =>
      m[1] && m[2] ? [[m[1], m[2]] as const] : [],
    ),
  );
}

const light = tokensIn(css.slice(0, css.indexOf("@media")));
const dark = tokensIn(css.slice(css.indexOf(':root[data-theme="dark"]')));

/**
 * WCAG relative luminance of a hex colour.
 * @param hex - `#rrggbb`.
 * @returns Luminance 0–1.
 */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * WCAG contrast ratio.
 * @param a - First colour.
 * @param b - Second colour.
 * @returns Ratio ≥ 1.
 */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const TEXT = ["ink", "ink-muted", "accent", "evidence", "signal", "claim", "danger"];
const BACKGROUNDS = ["bg", "surface", "surface-2"];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme contrast", (_name, tokens) => {
  const get = (name: string) => tokens.get(name) ?? "#000000";

  it("defines every token", () => {
    for (const name of [...TEXT, ...BACKGROUNDS, "accent-ink", "border-strong", "focus"])
      expect(tokens.has(name), name).toBe(true);
  });

  it.each(TEXT.flatMap((t) => BACKGROUNDS.map((b) => [t, b] as const)))(
    "%s on %s ≥ 4.5:1",
    (text, bg) => {
      expect(contrast(get(text), get(bg))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("accent-ink on accent ≥ 4.5:1; border-strong and focus on bg ≥ 3:1", () => {
    expect(contrast(get("accent-ink"), get("accent"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get("border-strong"), get("bg"))).toBeGreaterThanOrEqual(3);
    expect(contrast(get("focus"), get("bg"))).toBeGreaterThanOrEqual(3);
  });
});

describe("motion tokens", () => {
  it("keep every duration and stagger within 300 ms", () => {
    for (const value of Object.values(DURATION)) expect(value).toBeLessThanOrEqual(MAX_MOTION_MS);
    expect(staggerDelay(50) + DURATION.fast).toBeLessThanOrEqual(MAX_MOTION_MS);
    expect(staggerDelay(2)).toBe(80);
    expect(transition(["opacity"], 999)).toContain("opacity 300ms");
    expect(transition(["transform", "opacity"])).toMatch(/transform 200ms .*opacity 200ms/);
  });
});

describe("theme preference", () => {
  it("defaults to light and stores every explicit choice", () => {
    window.localStorage.clear();
    expect(readThemePreference()).toBe("light");
    applyThemePreference("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(readThemePreference()).toBe("dark");
    applyThemePreference("system");
    expect(document.documentElement.dataset.theme).toBe("system");
    expect(readThemePreference()).toBe("system");
  });
});
