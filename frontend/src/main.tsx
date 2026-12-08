/**
 * @file Browser entry point: global styles and the React root.
 * Owns: locating #root and rendering the app inside StrictMode.
 * Does not: fetch data or decide routes (the app shell does).
 * Why: a minimal entry keeps the initial chunk small; features load lazily from the router.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { z } from "zod";
import { App } from "./app/App.tsx";
import "./styles/globals.css";

// Zod v4 probes `new Function("")` to enable its JIT; our CSP forbids eval, so the probe was reported as a violation.
// Jitless mode skips the probe and validates with the interpreter (fast enough for our payload sizes).
z.config({ jitless: true });

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
