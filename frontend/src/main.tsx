/**
 * @file Browser entry point: global styles and the React root.
 * Owns: locating #root and rendering the app inside StrictMode.
 * Does not: fetch data or decide routes (the app shell does).
 * Why: a minimal entry keeps the initial chunk small; features load lazily from the router.
 */
// Must stay the first import: configures zod before any module parses a schema.
import "./zod-config.ts";
import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import "./styles/globals.css";

const container = document.getElementById("root");
if (container) {
  const app = (
    <StrictMode>
      <App />
    </StrictMode>
  );
  // "/" ships prerendered HTML (scripts/prerender.mjs): hydrate it. Other paths render fresh over it.
  if (container.hasAttribute("data-ssr") && window.location.pathname === "/")
    hydrateRoot(container, app);
  else {
    container.removeAttribute("data-ssr");
    createRoot(container).render(app);
  }
}
