/**
 * @file Error boundary that swaps a crashed subtree for a designed error page instead of a blank screen.
 * Owns: catching render errors, telling a stale-deploy chunk failure apart from a bug, and offering recovery.
 * Does not: log to the console or send error reports (no third-party telemetry by design).
 * Why: CLAUDE.md principle 8 - every failure path shows a designed state; a white screen is never acceptable.
 */
import { Component, type ReactNode } from "react";
import { ErrorPage } from "../pages/errors/ErrorPage.tsx";

interface State {
  error: Error | null;
}

/**
 * True when a lazy chunk failed to load (usually a new deploy replaced the old file names).
 * @param error - Caught error.
 * @returns Whether reloading should fix it.
 */
export function isChunkLoadError(error: Error): boolean {
  return /dynamically imported module|Importing a module script failed|Failed to fetch dynamically|error loading dynamically/i.test(
    error.message,
  );
}

/** Catches render errors below it; `resetKey` changes (route changes) clear the error. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, State> {
  override state: State = { error: null };

  /**
   * Stores the error so the fallback renders.
   * @param error - Thrown value.
   * @returns Next state.
   */
  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error("Unknown error") };
  }

  /**
   * Clears the error when the route changes, so navigation always recovers.
   * @param previous - Previous props.
   */
  override componentDidUpdate(previous: { resetKey: string }): void {
    if (previous.resetKey !== this.props.resetKey && this.state.error)
      this.setState({ error: null });
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return isChunkLoadError(error) ? (
      <ErrorPage
        kind="update"
        onRetry={() => {
          window.location.reload();
        }}
      />
    ) : (
      <ErrorPage
        kind="crash"
        onRetry={() => {
          this.setState({ error: null });
        }}
      />
    );
  }
}
