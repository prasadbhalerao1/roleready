/**
 * @file Determinate 3-stage analysis checklist driven by the API's streamed progress events.
 * Owns: mapping server stages to human steps, the per-stage fill, and the slow-request notice with Cancel.
 * Does not: start or stop the request (receives `onCancel`).
 * States: each step pending / active (with "repos 3/8") / done; after 6 s a "still working" note appears.
 * A11y: an ordered list; the current step is announced through a polite live region; Cancel is always reachable.
 */
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { AnalysisStage } from "@roleready/shared/schemas/github";
import { Button } from "../../components/ui/Button.tsx";
import { cx } from "../../lib/cx.ts";
import { SLOW_REQUEST_MS } from "../../styles/motion.ts";
import type { StageProgress } from "./use-analysis.ts";

const STEPS: { label: string; stages: AnalysisStage[] }[] = [
  { label: "Fetching your repositories", stages: ["listing", "fetching"] },
  { label: "Reading manifests, tests and CI", stages: ["reading"] },
  { label: "Mapping evidence to the role", stages: ["mapping"] },
];

/**
 * Index of the active step.
 * @param progress - Latest event.
 * @returns Step index (0 before the first event).
 */
function activeStep(progress: StageProgress | null): number {
  if (!progress) return 0;
  const index = STEPS.findIndex((step) => step.stages.includes(progress.stage));
  return index === -1 ? 0 : index;
}

/**
 * Progress checklist.
 * @param props - Progress and cancel handler.
 * @param props.progress - Latest stage event.
 * @param props.onCancel - Cancels the request.
 */
export function AnalysisProgress({
  progress,
  onCancel,
}: {
  progress: StageProgress | null;
  onCancel: () => void;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSlow(true);
    }, SLOW_REQUEST_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);
  const active = activeStep(progress);
  const count =
    progress && progress.total > 0 ? ` (${String(progress.done)}/${String(progress.total)})` : "";
  return (
    <div
      aria-busy="true"
      className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-border bg-surface p-6"
    >
      <ol className="flex flex-col gap-4">
        {STEPS.map((step, index) => {
          const done = index < active;
          const current = index === active;
          const fraction =
            current && progress && progress.total > 0
              ? progress.done / progress.total
              : done
                ? 1
                : 0;
          return (
            <li key={step.label} className="flex flex-col gap-2">
              <span
                className={cx(
                  "flex items-center gap-3 font-medium",
                  done || current ? "text-ink" : "text-ink-muted",
                )}
              >
                <span
                  className={cx(
                    "proof-tick",
                    done && "proof-tick-found",
                    current && "border-accent",
                  )}
                  aria-hidden="true"
                >
                  {done ? <Check className="size-3.5" /> : null}
                </span>
                {step.label}
                {current ? <span className="font-mono text-sm text-ink-muted">{count}</span> : null}
              </span>
              <span
                className="ml-8 block h-1 overflow-hidden rounded-full bg-surface-2"
                aria-hidden="true"
              >
                <span
                  className="block h-full origin-left rounded-full bg-accent transition-transform duration-[280ms] ease-[cubic-bezier(.2,.8,.2,1)]"
                  style={{ transform: `scaleX(${String(Math.max(current ? 0.06 : 0, fraction))})` }}
                />
              </span>
            </li>
          );
        })}
      </ol>
      <p role="status" aria-live="polite" className="text-sm text-ink-muted">
        {`${STEPS[active]?.label ?? "Working"}${count}.`}
        {slow ? " Still working: large repositories take longer." : ""}
      </p>
      <Button variant="secondary" size="sm" className="self-start" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}
