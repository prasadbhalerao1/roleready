# Efficiency

## Network efficiency (GitHub)

| Approach | Requests for 10 repos |
|---|---|
| Naive REST (repo, languages, readme, package.json, commits, pulls, tree × 10) | ~70 |
| **Sarathi: 1 repo list + 5 parallel core queries (2 repos each) + 10 parallel REST trees + 10 parallel blob queries** (D-046) | **~26, in 3 parallel waves** |
| Sarathi, repos unchanged since last analysis (cache key `owner/name@pushedAt`) | **1** (list only) |

Proof Check of one repo: 1 GraphQL + 1 tree (0 if cached).

## Compute

- Detectors run in a single pass over each snapshot's path list with precompiled regexes (`Map` lookups, no `find` in loops).
- Priority/roadmap engine runs in the browser in O(V + E) (Kahn's algorithm) - instant re-prioritisation on every edit, no network round-trip.
- AI: at most one structured call per action; JD extraction cached by content hash; daily budget cap; timeouts bound worst-case latency.

## Bundle and runtime budgets (enforced)

| Budget | Limit | Enforced by |
|---|---|---|
| Initial JS (gzip) | ≤ 150 KB | `size-limit` in CI |
| Roadmap graph chunk | lazy, not in first load | route-level `lazy()` |
| pdf.js | dynamic import on file pick | code review + size-limit |
| Fonts | 1 variable display font (Latin subset, woff2) + system UI stack | - |
| Icons | tree-shaken inline SVG (`lucide-react`), no icon fonts | - |
| Images | SVG only on first screen; no base64 blobs | - |
| API p95 (warm, cached) | < 300 ms | smoke script timing |

Static assets: hashed filenames served with `Cache-Control: public, max-age=31536000, immutable`; `index.html` `no-cache`.
Compression handled by Vercel (Brotli). The backend ships as one esbuild bundle (no runtime TypeScript, tree-shaken, fast cold start); the optional Docker image is multistage with production dependencies only.

## Dependencies - each one justified

Runtime (client): react, react-dom, wouter, zustand, zod, pdfjs-dist and tesseract.js (lazy, on file pick), lucide-react, Radix primitives used (dialog, tabs), two variable font packages.
Runtime (server): hono, @hono/node-server, @google/genai, zod. Langfuse tracing uses plain `fetch` to the OTLP endpoint (D-047, D-064), so it adds no dependency.
Everything else is a devDependency. `knip` in CI fails on unused files, exports or dependencies.
Measured numbers live in EVALUATION_EVIDENCE.md.

## Speed is a product requirement

| Target (production, India, mobile 4G) | Budget | How |
|---|---|---|
| Landing LCP | < 1.5 s | static shell from CDN, no blocking fonts (swap + preload), SVG-only hero, no API call before first paint |
| Route change | < 100 ms | lazy chunks prefetched on link hover/focus (`import()` warm-up), skeletons sized to final layout |
| Re-prioritise after an edit | < 16 ms | engine runs in the browser (shared package), memoised selectors |
| API warm p95 (cached analysis) | < 250 ms | function in `sin1` (close to Indian users), in-memory LRU snapshot cache; no database round trip (guest mode, D-065) |
| GitHub analysis of 10 repos (cold) | < 4 s | 1 GraphQL batch + parallel tree calls (`Promise.all`), progress streamed to the UI stages |
| Cold start (function) | < 800 ms | one esbuild bundle, lazy-import Langfuse and Gemini SDKs, no work at module top level except config parse |

Saves are optimistic (UI updates instantly, server sync debounced); the dashboard renders from local state first and
reconciles with the account copy when it arrives.
