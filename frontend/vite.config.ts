/**
 * @file Vite configuration for the RoleReady SPA.
 * Owns: plugins, the local `/api` proxy and build target.
 * Does not: hold secrets (only VITE_* public values reach the bundle).
 * Why: the dev proxy mirrors the production Vercel rewrite so cookies and CSRF behave the same locally (D-027).
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** Local backend started by `npm run dev -w backend`. */
const API_DEV_ORIGIN = "http://localhost:8787";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: API_DEV_ORIGIN, changeOrigin: false } },
  },
  build: { target: "es2022", sourcemap: false },
});
