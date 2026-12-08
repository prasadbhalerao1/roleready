/**
 * @file Orientation bar for the roadmap: progress so far, what the coloured stripes mean, and a shortcut to the
 * next skill. Dismissible; the choice is remembered for this browser.
 * Owns: the legend copy, the "Next" action and the dismissed flag (localStorage, best effort).
 * Does not: compute progress (receives counts).
 * A11y: a labelled region with real text for every colour; actions are buttons; Close has a label.
 */
import { useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { Button } from "../../components/ui/Button.tsx";

const KEY = [
  { label: "Shown in your code", stripe: "bg-evidence" },
  { label: "Start here", stripe: "bg-accent" },
  { label: "In progress", stripe: "bg-signal" },
  { label: "To learn", stripe: "bg-border-strong" },
] as const;
const DISMISSED_KEY = "roleready.roadmap-legend-dismissed";

/**
 * Whether the student closed the legend before (storage may be blocked; then it shows).
 * @returns True when dismissed.
 */
function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Legend props. */
export interface RoadmapLegendProps {
  done: number;
  total: number;
  next: { id: string; name: string } | null;
  onOpen: (skillId: string) => void;
}

/**
 * Legend and progress bar.
 * @param props - Legend props.
 */
export function RoadmapLegend({ done, total, next, onOpen }: RoadmapLegendProps) {
  const [hidden, setHidden] = useState(wasDismissed);
  const close = () => {
    setHidden(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Storage blocked: the legend stays closed for this visit only.
    }
  };
  return (
    <section aria-label="Roadmap progress" className="map-legend">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-sm font-semibold text-ink">
          {done} of {total} skills done
        </p>
        <span
          className="block h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-surface-2"
          aria-hidden="true"
        >
          <span
            className="block h-full rounded-full bg-evidence"
            style={{ width: `${String(total ? Math.round((done / total) * 100) : 0)}%` }}
          />
        </span>
      </div>
      {hidden ? null : (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-muted">
          {KEY.map((k) => (
            <li key={k.label} className="flex items-center gap-2">
              <span aria-hidden="true" className={`h-3 w-1 rounded-full ${k.stripe}`} />
              {k.label}
            </li>
          ))}
        </ul>
      )}
      {next ? (
        <Button
          size="sm"
          onClick={() => {
            onOpen(next.id);
          }}
        >
          Next: {next.name} <ArrowRight aria-hidden className="size-3.5" />
        </Button>
      ) : null}
      {hidden ? null : (
        <button
          type="button"
          onClick={close}
          className="icon-button size-8"
          aria-label="Hide the colour key"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </section>
  );
}
