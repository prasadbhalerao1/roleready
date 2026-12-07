/**
 * @file Placeholder shown while a lazy page chunk or the knowledge base loads.
 * Owns: a static, layout-shaped skeleton (heading, lede, three blocks) plus a delayed, polite status line.
 * Does not: spin or shimmer (DESIGN.md: no generic full-page spinner).
 * A11y: the region is aria-busy; the status text appears after 150 ms so fast loads do not announce anything.
 */
import { useEffect, useState } from "react";
import { Skeleton } from "../components/ui/Feedback.tsx";
import { PROGRESS_DELAY_MS } from "../styles/motion.ts";

/** Skeleton for any page. */
export function PageSkeleton() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, PROGRESS_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      <div className="route-progress" aria-hidden="true" data-visible={visible} />
      <Skeleton className="h-11 w-2/3 max-w-xl" />
      <Skeleton className="h-5 w-full max-w-2xl" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
      </div>
      <p role="status" className="text-sm text-ink-muted">
        {visible ? "Loading…" : ""}
      </p>
    </div>
  );
}
