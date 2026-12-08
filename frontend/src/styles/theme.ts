/**
 * @file Theme preference: system, light or dark, remembered per browser.
 * Owns: reading/writing the preference and applying `data-theme` on <html>.
 * Does not: define colours (tokens.css does).
 * Why: DESIGN.md §Theme - light by default (the editorial design), dark or follow-the-OS on request, and never crash when storage is blocked.
 */
import { useCallback, useSyncExternalStore } from "react";

/** User's theme choice. */
export type ThemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "rr-theme";

/**
 * Reads the stored preference.
 * @returns Stored preference, or "light" (the default) when unset or storage is unavailable.
 */
export function readThemePreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "system" || value === "dark" ? value : "light";
  } catch {
    return "light";
  }
}

/**
 * Applies a preference to the document and stores it.
 * @param preference - Choice to apply.
 */
export function applyThemePreference(preference: ThemePreference): void {
  // data-theme is always set: "system" lets tokens.css follow the OS, light/dark force a theme.
  document.documentElement.setAttribute("data-theme", preference);
  try {
    window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Storage can be blocked (private mode); the theme still applies for this visit.
  }
}

const THEME_EVENT = "roleready:theme";

/**
 * React hook for the theme toggle (server snapshot "light", so the prerendered page hydrates without a mismatch).
 * @returns Current preference and a function that cycles light → dark → system.
 * @public
 */
export function useTheme(): { preference: ThemePreference; cycle: () => void } {
  const preference = useSyncExternalStore(
    (notify) => {
      window.addEventListener(THEME_EVENT, notify);
      return () => {
        window.removeEventListener(THEME_EVENT, notify);
      };
    },
    readThemePreference,
    () => "light" as const,
  );
  const cycle = useCallback(() => {
    const current = readThemePreference();
    applyThemePreference(current === "light" ? "dark" : current === "dark" ? "system" : "light");
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);
  return { preference, cycle };
}
