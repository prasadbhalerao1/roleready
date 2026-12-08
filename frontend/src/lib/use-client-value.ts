/**
 * @file Hooks for browser-only values that must render identically on the server (prerender) and on hydration.
 * Owns: media-query and online-status subscriptions via useSyncExternalStore with explicit server snapshots.
 * Does not: read storage or the DOM during render outside these subscriptions.
 * Why: the landing page is prerendered at build time; reading `window` during render would crash the prerender or
 * make the first client render differ from the HTML (a hydration mismatch). Server snapshots give a stable first
 * render, and React re-renders with the real value right after hydration.
 */
import { useSyncExternalStore } from "react";

/**
 * Live result of a CSS media query (false on the server).
 * @param query - Media query, e.g. "(prefers-reduced-motion: reduce)".
 * @returns Whether it matches.
 * @example const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => {
        list.removeEventListener("change", notify);
      };
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * Whether the browser reports a network connection (true on the server).
 * @returns Online status.
 */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener("online", notify);
      window.addEventListener("offline", notify);
      return () => {
        window.removeEventListener("online", notify);
        window.removeEventListener("offline", notify);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}
