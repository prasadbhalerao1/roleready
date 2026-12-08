/**
 * @file Small presentational primitives: Badge, Card, Alert, EmptyState, Skeleton, VisuallyHidden, SkipLink.
 * Owns: consistent surfaces and feedback messages built only from tokens.
 * Does not: hold state or fetch; callers decide when a message or skeleton is shown.
 * Props: see each component; all accept `className` for layout.
 * States: Alert tones (info, success, warning, danger); Skeleton is static (no shimmer loop, DESIGN.md).
 * A11y: Alert uses role="alert" for danger/warning and role="status" otherwise; Skeleton is aria-hidden;
 * SkipLink is the first focusable element and becomes visible on focus.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cx } from "../../lib/cx.ts";

/** Priority band or small category label. */
export type BadgeTone = "critical" | "high" | "medium" | "later" | "neutral" | "ai";

const BADGE_TONE: Record<BadgeTone, string> = {
  critical: "border-danger/40 text-danger",
  high: "border-signal/40 text-signal",
  medium: "border-accent/40 text-accent",
  later: "border-border text-ink-muted",
  neutral: "border-border text-ink-muted",
  ai: "border-accent/40 text-accent",
};

/**
 * Compact label.
 * @param props - Tone and content.
 * @param props.tone - Colour role.
 * @param props.children - Text.
 */
export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full border px-2 py-px text-xs font-medium capitalize",
        BADGE_TONE[tone],
      )}
    >
      {children}
    </span>
  );
}

/**
 * Bordered surface (hairline, no shadow).
 * @param props - Div props.
 */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx(
        "rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6",
        className,
      )}
      {...props}
    />
  );
}

type AlertTone = "info" | "success" | "warning" | "danger";
const ALERT: Record<AlertTone, { Icon: typeof Info; tone: string }> = {
  info: { Icon: Info, tone: "text-accent" },
  success: { Icon: CircleCheck, tone: "text-evidence" },
  warning: { Icon: TriangleAlert, tone: "text-signal" },
  danger: { Icon: TriangleAlert, tone: "text-danger" },
};

/**
 * Inline message with an optional action.
 * @param props - Tone, title, body and action.
 * @param props.tone - Severity.
 * @param props.title - Short headline.
 * @param props.children - Explanation.
 * @param props.action - Optional control (e.g. Retry).
 */
export function Alert({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: AlertTone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const { Icon, tone: color } = ALERT[tone];
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className="flex gap-3 rounded-[var(--radius-card)] border border-border bg-surface-2 p-4"
    >
      <Icon aria-hidden className={cx("mt-0.5 size-5 shrink-0", color)} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{title}</p>
        {children ? <div className="mt-1 text-sm text-ink-muted">{children}</div> : null}
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  );
}

/**
 * Empty state that always offers a next step.
 * @param props - Title, description and action.
 * @param props.title - What is empty.
 * @param props.description - Why, and what to do.
 * @param props.action - Primary next step.
 */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-border-strong p-8 text-center">
      <p className="font-semibold text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

/**
 * Static placeholder sized like the final content (prevents layout shift).
 * @param props - Div props.
 */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cx("rounded-md bg-surface-2", className)} {...props} />;
}

/**
 * Text for screen readers only.
 * @param props - Content.
 * @param props.children - Text.
 */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

/**
 * "Skip to content" link, visible on keyboard focus.
 * @param props - Target id.
 * @param props.targetId - Id of the main landmark.
 */
export function SkipLink({ targetId = "main" }: { targetId?: string }) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink"
    >
      Skip to content
    </a>
  );
}
