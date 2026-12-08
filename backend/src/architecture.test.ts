/**
 * @file Architecture test: dependency direction and "nothing is special-cased" across the monorepo.
 * Owns: static checks over source text (imports, forbidden APIs, hard-coded accounts).
 * Does not: run any app code; it only reads files.
 * Why: CLAUDE.md §4 promises one-way dependencies and a pure `shared` package, and the product claim that results
 * are computed for any account only holds if no code path names a specific person or repository.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SKIPPED_DIRS = new Set(["node_modules", "dist", ".vercel", "coverage", "__eval__", "public"]);
/**
 * Accounts used during development and live testing; no product code may mention them. `octocat` (GitHub's public
 * mascot) is allowed: it appears only as a placeholder and in doc examples.
 */
const DEVELOPMENT_ACCOUNTS = [
  "prasadbhalerao",
  "aayush-deshpande",
  "laukikrathod",
  "karpathy",
  "torvalds",
];

/**
 * Lists product source files (tests, fixtures and generated output excluded) under a workspace folder.
 * @param folder - Folder relative to the repo root.
 * @returns Repo-relative POSIX paths.
 */
function sourceFiles(folder: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name)) walk(path);
      } else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
        found.push(relative(ROOT, path).split(sep).join("/"));
      }
    }
  };
  walk(join(ROOT, folder));
  return found;
}

/**
 * Files whose code (comments removed) matches a pattern.
 * @param files - Repo-relative paths.
 * @param pattern - Pattern to look for.
 * @returns Offending paths.
 */
function matching(files: readonly string[], pattern: RegExp): string[] {
  return files.filter((file) => {
    const code = readFileSync(join(ROOT, file), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    return pattern.test(code);
  });
}

const shared = sourceFiles("shared");
const backend = sourceFiles("backend/src");
const frontend = sourceFiles("frontend/src");

describe("dependency direction", () => {
  it("finds the source trees it checks", () => {
    expect(shared.length).toBeGreaterThan(10);
    expect(backend.length).toBeGreaterThan(10);
    expect(frontend.length).toBeGreaterThan(10);
  });

  it("keeps shared free of app imports, Node APIs, network I/O and React", () => {
    expect(matching(shared, /from\s+["'][^"']*(frontend|backend)\//)).toEqual([]);
    expect(matching(shared, /from\s+["']node:/)).toEqual([]);
    expect(matching(shared, /\bfetch\(/)).toEqual([]);
    expect(matching(shared, /from\s+["']react/)).toEqual([]);
  });

  it("never lets the SPA import server code, or the server import UI code", () => {
    expect(matching(frontend, /from\s+["'][^"']*backend\//)).toEqual([]);
    expect(matching(backend, /from\s+["'][^"']*frontend\//)).toEqual([]);
  });
});

/**
 * The only backend files allowed to open outbound connections (ARCHITECTURE.md "Network boundary"): the GitHub
 * adapter, the LLM transports, the SSRF-guarded demo check and the trace exporter. Everything else gets data from them.
 */
const BACKEND_NETWORK_FILES = [
  /^backend\/src\/modules\/github\/adapter\//,
  /^backend\/src\/modules\/ai\/llm\//,
  /^backend\/src\/platform\/lib\/safe-head\.ts$/,
  /^backend\/src\/platform\/observability\/langfuse-tracer\.ts$/,
];
/**
 * Any use of the global `fetch` (a call, or passed as a default `fetchImpl`), raw sockets/DNS, or the Gemini SDK.
 * `app.fetch` and `{ fetch: ... }` keys are server entry wiring, not outbound calls, so they are excluded.
 */
const NETWORK_PRIMITIVE =
  /(?<![.\w])fetch\b(?!\s*:)|from\s+["']node:(?:https?|net|tls|dns(?:\/promises)?|dgram)["']|@google\/genai/;
/** Browser primitives that reach the network; the SPA uses them only in its API client. */
const BROWSER_NETWORK_PRIMITIVE = /(?<![.\w])fetch\(|XMLHttpRequest|new WebSocket|sendBeacon/;

describe("network boundary", () => {
  it("lets only the adapters, transports, demo check and trace exporter reach the network", () => {
    const offenders = matching(backend, NETWORK_PRIMITIVE).filter(
      (file) => !BACKEND_NETWORK_FILES.some((allowed) => allowed.test(file)),
    );
    expect(offenders).toEqual([]);
  });

  it("detects the real network code, so every allowlist entry is still needed", () => {
    const networked = matching(backend, NETWORK_PRIMITIVE);
    for (const allowed of BACKEND_NETWORK_FILES) {
      expect(networked.some((file) => allowed.test(file))).toBe(true);
    }
  });

  it("sends every SPA request through the typed API client", () => {
    expect(matching(frontend, BROWSER_NETWORK_PRIMITIVE)).toEqual([
      "frontend/src/lib/api-client.ts",
    ]);
  });
});

describe("no special-casing", () => {
  it("never names a development account in product code", () => {
    const accounts = new RegExp(DEVELOPMENT_ACCOUNTS.join("|"), "i");
    expect(matching([...shared, ...backend, ...frontend], accounts)).toEqual([]);
  });
});
