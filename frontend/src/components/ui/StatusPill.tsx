/**
 * @file StatusPill: evidence level or roadmap status shown as icon + label + colour (never colour alone).
 * Owns: the level/status → icon, label and tone mapping (DESIGN.md §Status pill).
 * Does not: compute a level or status; it only presents the one it is given.
 * Props: `status` (an evidence level or roadmap status), optional `size`.
 * States: one per status; colour changes cross-fade in 200 ms.
 * A11y: the label is visible text; the icon is decorative.
 */
import type { ComponentType } from "react";
import {
  ArrowRight,
  CircleCheck,
  CircleDashed,
  FlaskConical,
  Hammer,
  Lock,
  MessageSquare,
  Package,
  Timer,
} from "lucide-react";
import type { EvidenceLevel } from "@roleready/shared/constants/evidence";
import { cx } from "../../lib/cx.ts";

/** Everything a pill can show. */
export type PillStatus = EvidenceLevel | "locked" | "next" | "in-progress" | "gap" | "done";

const PILL: Record<
  PillStatus,
  {
    label: string;
    tone: string;
    Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  }
> = {
  "proof-checked": { label: "Project checked", tone: "text-evidence", Icon: CircleCheck },
  tested: { label: "Built and tested", tone: "text-evidence", Icon: FlaskConical },
  implementation: { label: "Built in code", tone: "text-evidence", Icon: Hammer },
  dependency: { label: "Library installed", tone: "text-signal", Icon: Package },
  claimed: { label: "Mentioned only", tone: "text-claim", Icon: MessageSquare },
  "not-observed": { label: "Not found yet", tone: "text-ink-muted", Icon: CircleDashed },
  locked: { label: "Locked", tone: "text-ink-muted", Icon: Lock },
  next: { label: "Next", tone: "text-accent", Icon: ArrowRight },
  "in-progress": { label: "In progress", tone: "text-signal", Icon: Timer },
  gap: { label: "To learn", tone: "text-ink-muted", Icon: CircleDashed },
  done: { label: "Done", tone: "text-evidence", Icon: CircleCheck },
};

/**
 * Label for a status (shared with tables and screen-reader text).
 * @param status - Pill status.
 * @returns Human label.
 */
export function statusLabel(status: PillStatus): string {
  return PILL[status].label;
}

/**
 * Status pill.
 * @param props - Status and size.
 * @param props.status - What to show.
 * @param props.size - Visual size.
 */
export function StatusPill({ status, size = "md" }: { status: PillStatus; size?: "md" | "sm" }) {
  const { label, tone, Icon } = PILL[status];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 font-medium whitespace-nowrap",
        "transition-colors duration-200",
        size === "md" ? "px-2.5 py-0.5 text-[0.8rem]" : "px-2 py-px text-xs",
        tone,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}
