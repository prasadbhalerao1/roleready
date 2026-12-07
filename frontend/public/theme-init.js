/*
 * Applies the saved theme before first paint so a dark-mode user never sees a light flash.
 * Served as a file (not inline) because the Content-Security-Policy allows only same-origin scripts.
 */
try {
  var saved = window.localStorage.getItem("rr-theme");
  if (saved === "light" || saved === "dark")
    document.documentElement.setAttribute("data-theme", saved);
} catch {
  // Storage blocked: follow the system theme.
}
