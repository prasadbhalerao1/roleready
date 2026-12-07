/**
 * @file Browser entry point: mounts the React tree.
 * Owns: locating #root and rendering the app inside StrictMode.
 * Does not: fetch data or decide routes.
 * Why: a minimal entry keeps the initial chunk small; features load lazily from the router.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <main>
        <h1>RoleReady</h1>
        <p>Know where you stand.</p>
      </main>
    </StrictMode>,
  );
}
