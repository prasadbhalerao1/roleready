# Web quality: how the landing page reached 100 in every Lighthouse category

Result on 2026-12-08, Google PageSpeed Insights against https://roleready-web.vercel.app/:

| Form factor | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| Mobile | 100 | 100 | 100 | 100 | 0.9 s | 0.9 s | 0 ms | 0.004 |
| Desktop | 100 | 100 | 100 | 100 | 0.3 s | 0.3 s | 10 ms | 0.002 |

Screenshots: [`screenshots/pagespeed-mobile.jpg`](screenshots/pagespeed-mobile.jpg),
[`screenshots/pagespeed-desktop.jpg`](screenshots/pagespeed-desktop.jpg). Raw history is in
[EVALUATION_EVIDENCE](EVALUATION_EVIDENCE.md). This file records what moved each number and why, so the score can be
kept rather than rediscovered.

## Performance: what changed the score

The design did not get simpler. Each fix removed something that stood between the first byte and the first painted
headline.

| Problem we measured | Fix | Where |
|---|---|---|
| Mobile LCP waited for the JS bundle, because the landing was an empty `<div id="root">` until React ran | Prerender the landing at build time with `react-dom/server`, then `hydrateRoot` it on the client (D-060) | `frontend/src/entry-server.tsx`, `frontend/scripts/prerender.mjs`, `frontend/src/main.tsx` |
| Browser-only values (`matchMedia`, `navigator.onLine`, stored theme) would crash the prerender or cause a hydration mismatch | `useSyncExternalStore` with explicit server snapshots, so server and first client render agree | `frontend/src/lib/use-client-value.ts`, `frontend/src/styles/theme.ts` |
| The entry stylesheet was a render-blocking request | A Vite plugin inlines the entry CSS into `index.html` | `inlineEntryCss()` in `frontend/vite.config.ts` |
| The hero faded in from `opacity: 0`, which Lighthouse counts as "not painted yet" and pushes LCP back | Entrance animations move position only (`rr-rise-only`) and never hide text | `.hero-stagger` in `frontend/src/styles/globals.css` |
| The theme script was a separate blocking request (`theme-init.js`) | Inlined into `index.html` and allowed by its CSP sha256 hash, not `'unsafe-inline'` | `frontend/index.html`, `frontend/vercel.json`, `frontend/src/csp.test.ts` |
| Heavy libraries on the first load | pdf.js, OCR and every non-landing route load lazily; the initial JS is 91 kB gzip against a 150 kB budget | `size-limit` config, `npm run size` |
| Zod (validation library) shipped on the landing although the landing validates nothing with it | The landing reads the role catalog through an unvalidated typed module (the full loader still validates the same file, and a test asserts they match); the login regex moved to `shared/constants`; the demo button loads the profile store on click. Initial JS fell from 119 kB to 91 kB gzip (D-062) | `shared/knowledge/catalog.ts`, `frontend/src/features/demo/DemoButton.tsx` |
| Fonts were discovered only after the inline CSS was parsed, a second hop in the critical chain | `<link rel="preload">` for the two Latin font files, injected at build time with their hashed names | `fontPreloadTags()` in `frontend/vite.config.ts` |

**Learning: run Lighthouse where Google runs it.** The local CLI from a home connection in India scored mobile 96 on
the same build that PageSpeed Insights scores 100. Simulated mobile throttling multiplies server response time, so a
slow route to the host costs points that a user near the edge network does not see. PageSpeed Insights is the
reference measurement. `npm run lighthouse` stays as the regression check: it fails below its thresholds.

## Accessibility: built into how the effects work, not added later

- **Tokens with tested contrast.** Every text and background pair in both themes is checked by `tokens.test.ts`.
  Colour is never the only signal: evidence levels are always written out as text ("Claimed", "Tested").
- **Keyboard first.** A "Skip to content" link appears on focus (`components/ui/Feedback.tsx`). Every control is a
  real `button`, `a`, form input or Radix primitive; the role picker uses native radio inputs, so arrow keys work. `:focus-visible`
  rings come from tokens, and dialogs trap and return focus.
- **Motion respects the user.** Animations finish within 300 ms (`styles/motion.ts`), and
  `prefers-reduced-motion: reduce` turns them off. The page still looks the same, just without movement.
- **Live regions.** Analysis progress, the repo picker and the evidence map announce changes through `aria-live` regions
  instead of changing silently.
- **Tested on every page.** `vitest-axe` runs on each page and component test, with 0 violations. Lighthouse
  accessibility is 100 on production.

See [ACCESSIBILITY.md](ACCESSIBILITY.md) for the full checklist.

## Best Practices: no console errors, strict headers

- **Zero console errors in production.** The one that cost points was a CSP `eval` violation from Zod's JIT schema
  compiler. Zod is set to `jitless` in a module imported before anything else (`frontend/src/zod-config.ts`, D-058).
  Setting it inside `main.tsx` was too late, because shared schemas are parsed at import time.
- **Strict CSP with no inline-script escape hatch.** Inline scripts are allowed only by sha256 hash, and a unit test
  fails the build if `index.html` changes without its hash. `'wasm-unsafe-eval'` is the only relaxation, and only for
  the self-hosted OCR engine.
- **Security headers.** HSTS with preload, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP and
  `frame-ancestors 'none'`. Mozilla Observatory grades the site A+ (125, 12/12).

## SEO and agent readability

- The prerendered HTML holds the real headline and copy, so crawlers and AI agents read content without running JS.
- Meta description, canonical URL, Open Graph and a JSON-LD `WebApplication` block (allowed by CSP hash).
- `robots.txt` and `sitemap.xml`, plus `llms.txt` in Markdown with an H1 and Markdown links, as the Lighthouse
  "Agentic Browsing" audit expects.
- `/.well-known/ard.json` is an Agentic Resource Discovery manifest describing the public API, served as JSON. Before
  it existed, the SPA fallback answered that path with HTML and the ARD audit failed on "malformed JSON".

## Keeping it at 100

1. `npm run verify` runs the CSP hash test, axe tests, coverage and bundle budget on every commit, and in CI.
2. `npm run smoke` checks live headers, `robots.txt`, `sitemap.xml`, `llms.txt` and `ard.json` by content, because
   the SPA fallback returns 200 for any path.
3. After a visual change to the landing, re-run PageSpeed Insights and record the result with its date in
   [EVALUATION_EVIDENCE](EVALUATION_EVIDENCE.md).
