/**
 * @file Root component: router (with view transitions), lazy page routes, error boundary and route focus.
 * Owns: which page renders for which URL, the loading fallback between lazy chunks, and global failure handling.
 * Does not: hold page state or fetch data.
 * Why: every page except the landing is a lazy chunk, so the first load ships only what the landing needs.
 */
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from "react";
import { flushSync } from "react-dom";
import { Route, Router, Switch, useLocation, type AroundNavHandler } from "wouter";
import { Layout } from "./Layout.tsx";
import { ErrorBoundary } from "./ErrorBoundary.tsx";
import { PageSkeleton } from "./PageSkeleton.tsx";
import { ROUTES, titleFor } from "./routes.ts";
import { ErrorPage } from "../pages/errors/ErrorPage.tsx";
import Landing from "../pages/Landing.tsx";

/**
 * Lazy page with one silent retry, so a flaky network does not show the "new version" page on the first blip.
 * @param load - Dynamic import of the page module.
 * @returns Lazy component.
 */
function page(load: () => Promise<{ default: ComponentType }>) {
  return lazy(() => load().catch(() => load()));
}

const Analyze = page(() => import("../pages/Analyze.tsx"));
const Dashboard = page(() => import("../pages/Dashboard.tsx"));
const Roadmap = page(() => import("../pages/Roadmap.tsx"));
const Projects = page(() => import("../pages/Projects.tsx"));
const ProjectWorkspace = page(() => import("../pages/ProjectWorkspace.tsx"));
const Receipt = page(() => import("../pages/Receipt.tsx"));
const Settings = page(() => import("../pages/Settings.tsx"));

/**
 * Cross-fades route changes with the View Transitions API where supported and motion is allowed.
 * @param navigate - Wouter's navigate.
 * @param to - Target path.
 * @param options - Navigate options.
 */
const aroundNav: AroundNavHandler = (navigate, to, options) => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || typeof document.startViewTransition !== "function") {
    navigate(to, options);
    return;
  }
  document.startViewTransition(() => {
    flushSync(() => {
      navigate(to, options);
    });
  });
};

/** Moves focus to <main> and updates the title after each navigation (screen readers hear the new page). */
function useRouteFocus(): string {
  const [location] = useLocation();
  const previous = useRef(location);
  useEffect(() => {
    document.title = titleFor(location);
    // Only a real navigation moves focus; the first load (and StrictMode's repeated effect) keeps natural focus.
    if (previous.current === location) return;
    previous.current = location;
    window.scrollTo({ top: 0 });
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [location]);
  return location;
}

/** Offline banner state from the browser. */
function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

/** Routes inside the frame (exported so tests can mount them under a memory router). */
export function AppRoutes() {
  const location = useRouteFocus();
  const online = useOnline();
  return (
    <Layout>
      {online ? null : (
        <p
          role="status"
          className="mb-6 rounded-[var(--radius-control)] border border-border bg-surface-2 px-4 py-2 text-sm text-ink-muted"
        >
          You are offline. Saved pages still work; analysis and Proof Check need a connection.
        </p>
      )}
      <ErrorBoundary resetKey={location}>
        <Suspense fallback={<PageSkeleton />}>
          <Switch>
            <Route path={ROUTES.home} component={Landing} />
            <Route path={ROUTES.analyze} component={Analyze} />
            <Route path={ROUTES.dashboard} component={Dashboard} />
            <Route path={ROUTES.roadmap} component={Roadmap} />
            <Route path={ROUTES.projects} component={Projects} />
            <Route path={`${ROUTES.projects}/:projectId`} component={ProjectWorkspace} />
            <Route path={ROUTES.receipt} component={Receipt} />
            <Route path={ROUTES.settings} component={Settings} />
            <Route>
              <ErrorPage kind="not-found" />
            </Route>
          </Switch>
        </Suspense>
      </ErrorBoundary>
    </Layout>
  );
}

/** Application root. */
export function App() {
  return (
    <Router aroundNav={aroundNav}>
      <AppRoutes />
    </Router>
  );
}
