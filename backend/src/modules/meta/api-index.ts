/**
 * @file The API's front door: a readable index of every endpoint at `/` and `/api` (HTML for browsers, JSON for tools).
 * Owns: the endpoint catalogue, the index page markup and the CSP hash of its stylesheet.
 * Does not: run any logic; it only describes routes the modules implement.
 * Why: a reviewer opening the API URL should see what the service does and how to call it, not a bare 404.
 */
import { createHash } from "node:crypto";
import { Hono } from "hono";
import type { AppEnv } from "../../platform/http/types.js";

/** One documented endpoint. */
interface EndpointDoc {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  purpose: string;
}

/** Every public endpoint (kept in step with the module routers; tested). */
export const ENDPOINTS: readonly EndpointDoc[] = [
  { method: "GET", path: "/api/health", purpose: "Liveness and which integrations are configured" },
  {
    method: "POST",
    path: "/api/github/repos",
    purpose: "List a user's public repositories with a default selection",
  },
  {
    method: "POST",
    path: "/api/github/analyze",
    purpose: "Analyse repositories for a role (NDJSON progress stream, or JSON)",
  },
  {
    method: "POST",
    path: "/api/github/proof",
    purpose: "Proof Check a project repository against its criteria",
  },
  {
    method: "POST",
    path: "/api/ai/jd",
    purpose: "Extract requirements from a job description (keyword + grounded AI)",
  },
  {
    method: "POST",
    path: "/api/ai/briefing",
    purpose: "Plain-language plan from computed facts (grounded AI or template)",
  },
];

/** Stylesheet of the index page; allowed by hash in the CSP, no inline scripts at all. */
const INDEX_STYLE = `:root{color-scheme:light dark;--paper:#FAF8F4;--ink:#16181D;--muted:#5B6270;--navy:#1F3A5F;--green:#2E6A4E;--line:#E4DFD5}
@media (prefers-color-scheme:dark){:root{--paper:#121419;--ink:#ECEAE4;--muted:#A3A9B4;--navy:#8FB3E0;--green:#7FC7A1;--line:#2A2E37}}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:56px 20px}h1{font:600 2.4rem/1.1 Georgia,"Times New Roman",serif;margin:0 0 8px;letter-spacing:-.02em}
p{color:var(--muted);margin:0 0 28px}.status{display:inline-flex;gap:8px;align-items:center;color:var(--green);font-weight:600;margin-bottom:24px}
.status::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--green)}table{width:100%;border-collapse:collapse}
th,td{text-align:left;padding:12px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{font-size:.8rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
code{font:500 .9rem ui-monospace,SFMono-Regular,Consolas,monospace}.m{color:var(--navy);font-weight:700}a{color:var(--navy)}a:focus-visible{outline:2px solid var(--navy);outline-offset:2px}
footer{margin-top:32px;color:var(--muted);font-size:.9rem}@media (max-width:560px){td:last-child{display:block;padding-top:0}th:last-child{display:none}}`;

/** CSP source for the stylesheet above. */
export const INDEX_STYLE_HASH = `'sha256-${createHash("sha256").update(INDEX_STYLE).digest("base64")}'`;

/**
 * Renders the index page (static text only; nothing user-supplied is interpolated).
 * @param appUrl - Public URL of the web app.
 * @returns HTML document.
 */
function renderIndex(appUrl: string): string {
  const rows = ENDPOINTS.map(
    (e) =>
      `<tr><td><code class="m">${e.method}</code></td><td><code>${e.path}</code></td><td>${e.purpose}</td></tr>`,
  ).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RoleReady API</title><meta name="robots" content="noindex"><style>${INDEX_STYLE}</style></head>
<body><main><h1>RoleReady API</h1><p>Evidence-based placement preparation: reads public GitHub work, maps it to role skills with file citations, and checks project proof. All POST routes accept JSON only and require a same-site Origin.</p>
<div class="status" role="status">Operational</div>
<table><thead><tr><th scope="col">Method</th><th scope="col">Path</th><th scope="col">Purpose</th></tr></thead><tbody>${rows}</tbody></table>
<footer><a href="${appUrl}">Open the RoleReady app</a> · <a href="/api/health">Health check</a> · Errors are returned as <code>{ error: { code, message, requestId } }</code>.</footer></main></body></html>`;
}

/**
 * Router for `/` and `/api`: HTML for browsers, JSON otherwise.
 * @param appUrl - Public URL of the web app.
 * @returns Router.
 */
export function apiIndexRoutes(appUrl: string): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  const handler = (wantsHtml: boolean) => (wantsHtml ? renderIndex(appUrl) : undefined);
  for (const path of ["/", "/api"]) {
    router.get(path, (c) => {
      const html = handler((c.req.header("accept") ?? "").includes("text/html"));
      return html
        ? c.html(html)
        : c.json({ name: "RoleReady API", app: appUrl, endpoints: ENDPOINTS });
    });
  }
  return router;
}
