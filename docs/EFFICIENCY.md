# Efficiency

## Network efficiency (GitHub)

| Approach | Requests for 10 repos |
|---|---|
| Naive REST (repo, languages, readme, package.json, commits, pulls, tree × 10) | ~70 |
| **RoleReady: 1 repo list + 1 batched GraphQL snapshot + 10 REST trees** | **~12** |
| RoleReady, repos unchanged since last analysis (cache key `owner/name@pushedAt`) | **1** (list only) |

Proof Check of one repo: 1 GraphQL + 1 tree (0 if cached).

## Compute

- Detectors run in a single pass over each snapshot's path list with precompiled regexes (`Map` lookups, no `find` in loops).
- Priority/roadmap engine runs in the browser in O(V + E) (Kahn's algorithm) — instant re-prioritisation on every edit, no network round-trip.
- AI: at most one structured call per action; JD extraction cached by content hash; daily budget cap; timeouts bound worst-case latency.

## Bundle and runtime budgets (enforced)

| Budget | Limit | Enforced by |
|---|---|---|
| Initial JS (gzip) | ≤ 150 KB | `size-limit` in CI |
| Roadmap graph chunk | lazy, not in first load | route-level `lazy()` |
| pdf.js | dynamic import on file pick | code review + size-limit |
| Fonts | 1 variable display font (Latin subset, woff2) + system UI stack | – |
| Icons | tree-shaken inline SVG (`lucide-react`), no icon fonts | – |
| Images | SVG only on first screen; no base64 blobs | – |
| API p95 (warm, cached) | < 300 ms | smoke script timing |

Static assets: hashed filenames served with `Cache-Control: public, max-age=31536000, immutable`; `index.html` `no-cache`.
Compression handled by Vercel (Brotli). The backend ships as one esbuild bundle (no runtime TypeScript, tree-shaken, fast cold start); the optional Docker image is multistage with production dependencies only.

## Dependencies — each one justified

Runtime (client): react, react-dom, wouter, zustand, zod, @xyflow/react (lazy), pdfjs-dist (lazy), lucide-react, Radix primitives used (dialog, tabs, tooltip), one variable font package.
Runtime (server): hono, @hono/node-server (container only), @google/genai, @langfuse/tracing + @langfuse/otel (lazy, only when keys set), zod.
Everything else is a devDependency. `knip` in CI fails on unused files, exports or dependencies.
Measured numbers live in EVALUATION_EVIDENCE.md.
