/*
 * Applies the saved theme before first paint so nobody sees a flash of the wrong theme.
 * Served as a file (not inline) because the Content-Security-Policy allows only same-origin scripts.
 * Default is light; "system" follows the OS; "dark" forces dark.
 */
try {
  var saved = window.localStorage.getItem("rr-theme");
  document.documentElement.setAttribute(
    "data-theme",
    saved === "dark" || saved === "system" ? saved : "light",
  );
} catch {
  document.documentElement.setAttribute("data-theme", "light");
}

// The prerendered HTML is the landing page; any other path hides it until the app renders the right page.
document.documentElement.setAttribute(
  "data-route",
  window.location.pathname === "/" ? "home" : "app",
);
