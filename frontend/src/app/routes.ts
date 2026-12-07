/**
 * @file Route paths and page titles in one place.
 * Owns: URL constants and the document title for each path.
 * Does not: render anything or load page code.
 * Why: links, redirects and tests share the same constants, so a renamed route cannot leave a dead link behind.
 */

/** Every route the app serves. */
export const ROUTES = {
  home: "/",
  analyze: "/analyze",
  dashboard: "/dashboard",
  roadmap: "/roadmap",
  projects: "/projects",
  receipt: "/receipt",
  settings: "/settings",
} as const;

/**
 * Path of a project workspace.
 * @param projectId - Project slug.
 * @returns Path.
 */
export function projectPath(projectId: string): string {
  return `${ROUTES.projects}/${encodeURIComponent(projectId)}`;
}

const TITLES: Record<string, string> = {
  [ROUTES.home]: "Know where you stand",
  [ROUTES.analyze]: "Analyse your work",
  [ROUTES.dashboard]: "Dashboard",
  [ROUTES.roadmap]: "Roadmap",
  [ROUTES.projects]: "Projects",
  [ROUTES.receipt]: "Proof receipt",
  [ROUTES.settings]: "AI provider",
};

/**
 * Document title for a path.
 * @param path - Current pathname.
 * @returns Title ending with the product name.
 */
export function titleFor(path: string): string {
  const key =
    Object.keys(TITLES).find((route) => route !== "/" && path.startsWith(route)) ??
    (path === "/" ? "/" : undefined);
  const page = key ? TITLES[key] : "Page not found";
  return `${page ?? "RoleReady"} · RoleReady`;
}
