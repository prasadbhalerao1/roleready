/**
 * @file Theme preference: system, light or dark, remembered per browser.
 * Owns: reading/writing the preference and applying `data-theme` on <html>.
 * Does not: define colours (tokens.css does).
 * Why: DESIGN.md §Theme - follow the OS by default, let students override, and never crash when storage is blocked.
 */
import { useCallback, useEffect, useState } from "react";

/** User's theme choice. */
export type ThemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "rr-theme";

/**
 * Reads the stored preference.
 * @returns Stored preference, or "system" when unset or storage is unavailable.
 */
export function readThemePreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

/**
 * Applies a preference to the document and stores it.
 * @param preference - Choice to apply.
 */
export function applyThemePreference(preference: ThemePreference): void {
  const root = document.documentElement;
  if (preference === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", preference);
  try {
    if (preference === "system") window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Storage can be blocked (private mode); the theme still applies for this visit.
  }
}

/**
 * React hook for the theme toggle.
 * @returns Current preference and a function that cycles system → light → dark.
 * @public
 */
export function useTheme(): { preference: ThemePreference; cycle: () => void } {
  const [preference, setPreference] = useState<ThemePreference>(readThemePreference);
  useEffect(() => {
    applyThemePreference(preference);
  }, [preference]);
  const cycle = useCallback(() => {
    setPreference((current) =>
      current === "system" ? "light" : current === "light" ? "dark" : "system",
    );
  }, []);
  return { preference, cycle };
}
