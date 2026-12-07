/**
 * @file Browser entry point: global styles and the React root.
 * Owns: locating #root and rendering the app inside StrictMode.
 * Does not: fetch data or decide routes (the app shell does).
 * Why: a minimal entry keeps the initial chunk small; features load lazily from the router.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/globals.css";

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <main className="mx-auto max-w-[1120px] px-4 py-16 sm:px-8">
        <h1>Know where you stand.</h1>
        <p className="mt-4 max-w-xl text-ink-muted">Your code says more than a questionnaire.</p>
      </main>
    </StrictMode>,
  );
}
