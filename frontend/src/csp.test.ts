/**
 * @file Guards the Content-Security-Policy: every inline <script> in index.html must be allowed by its exact hash.
 * Owns: hashing inline scripts and checking frontend/vercel.json lists each one.
 * Does not: test other headers (the live smoke script checks those).
 * Why: CSP allows no 'unsafe-inline' scripts; editing an inline script without updating its hash would silently
 * break theming or structured data in production (and cost Lighthouse best practices).
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const base =
  ["frontend", "."]
    .map((p) => resolve(process.cwd(), p))
    .find((p) => existsSync(resolve(p, "index.html"))) ?? "";
const html = readFileSync(resolve(base, "index.html"), "utf8");
const csp = readFileSync(resolve(base, "vercel.json"), "utf8");

describe("CSP inline script hashes", () => {
  it("lists the sha256 of every inline script and allows no unsafe-inline scripts", () => {
    const inline = [
      ...html.matchAll(/<script(?: type="application\/ld\+json")?>([\s\S]*?)<\/script>/g),
    ].map((m) => m[1] ?? "");
    expect(inline.length).toBeGreaterThanOrEqual(2);
    for (const body of inline)
      expect(csp).toContain(`'sha256-${createHash("sha256").update(body).digest("base64")}'`);
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });
});
