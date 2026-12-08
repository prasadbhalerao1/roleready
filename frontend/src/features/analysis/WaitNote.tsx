/**
 * @file WaitNote: elapsed time and an honest status line for waits on GitHub (repo listing, analysis).
 * Owns: the per-second elapsed counter and the message that changes at the slow / very slow thresholds.
 * Does not: cancel or retry anything (callers render those controls) or guess a remaining time.
 * Why: a first analysis of a large account can take over 20 s; a ticking counter and a changing message show
 * the app is working rather than stuck.
 * A11y: the counter is aria-hidden so screen readers are not interrupted every second; only the message, which
 * changes at most twice, sits in a polite live region.
 */
import { useEffect, useState } from "react";
import { SLOW_REQUEST_MS, VERY_SLOW_REQUEST_MS } from "../../styles/motion.ts";

/** One second, the counter's resolution. */
const TICK_MS = 1_000;

/**
 * Seconds since the component mounted, updated once a second.
 * @returns Whole elapsed seconds.
 */
function useElapsedSeconds(): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - start) / TICK_MS));
    }, TICK_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  return seconds;
}

/**
 * Status line for a wait on GitHub.
 * @param props - Component props.
 * @param props.label - What is happening now, e.g. "Reading manifests, tests and CI (4/8)".
 * @param props.canCancel - Whether a Cancel button sits next to the note (changes the advice given).
 * @returns Live status text with an elapsed counter.
 */
export function WaitNote({ label, canCancel = false }: { label: string; canCancel?: boolean }) {
  const seconds = useElapsedSeconds();
  const ms = seconds * TICK_MS;
  const hint =
    ms >= VERY_SLOW_REQUEST_MS
      ? ` GitHub is slower than usual right now. You can keep waiting${canCancel ? ", or cancel and try again" : ", or reload the page to try again"}.`
      : ms >= SLOW_REQUEST_MS
        ? " Still working: the first look at an account reads every selected repository from GitHub, so later runs are faster."
        : "";
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink-muted">
      <span role="status" aria-live="polite">{`${label}.${hint}`}</span>
      <span aria-hidden="true" className="font-mono tabular-nums">
        {`${String(seconds)} s`}
      </span>
    </p>
  );
}
