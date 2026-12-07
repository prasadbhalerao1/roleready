/**
 * @file Vite configuration for the RoleReady SPA.
 * Owns: plugins, the local `/api` proxy and build target.
 * Does not: hold secrets (only VITE_* public values reach the bundle).
 * Why: the dev proxy mirrors the production Vercel rewrite so cookies and CSRF behave the same locally (D-027).
 */
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** Local backend started by `npm run dev -w backend`. */
const API_DEV_ORIGIN = "http://localhost:8787";

/**
 * Removes `with { type: "json" }` from the shared knowledge loader for the browser build.
 * Why: Node needs the import attribute, but Vite serves JSON modules as JavaScript, and a browser that sees the
 * attribute insists on a JSON MIME type, so the dynamic import fails. Vite's own JSON handling replaces it.
 * @returns Vite plugin.
 */
function stripJsonImportAttributes(): Plugin {
  return {
    name: "roleready:strip-json-import-attributes",
    enforce: "pre",
    transform(code, id) {
      if (!id.replaceAll("\\", "/").endsWith("shared/knowledge/index.ts")) return null;
      return { code: code.replace(/,\s*\{\s*with:\s*\{\s*type:\s*"json"\s*\}\s*\}/g, ""), map: null };
    },
  };
}

export default defineConfig({
  plugins: [stripJsonImportAttributes(), react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: API_DEV_ORIGIN, changeOrigin: false } },
  },
  build: { target: "es2022", sourcemap: false },
});
