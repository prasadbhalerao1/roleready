/**
 * @file Browser entry point: global styles and the React root.
 * Owns: locating #root and rendering the app inside StrictMode.
 * Does not: fetch data or decide routes (the app shell does).
 * Why: a minimal entry keeps the initial chunk small; features load lazily from the router.
 */
// Must stay the first import: configures zod before any module parses a schema.
import "./zod-config.ts";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import "./styles/globals.css";

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
