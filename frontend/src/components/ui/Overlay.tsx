/**
 * @file Dialog and Drawer built on Radix Dialog, and Tabs built on Radix Tabs.
 * Owns: overlay styling, slide/fade motion (enter ≤ 240 ms, exit 150 ms) and the active-tab underline.
 * Does not: own open state or content; callers control `open` and render the body.
 * Props: Drawer/Dialog take `open`, `onOpenChange`, `title`, optional `description` and children; Tabs take `items`.
 * States: closed, opening, open; Drawer is a right panel on desktop and a bottom sheet under 640 px.
 * A11y: Radix provides focus trap, Escape to close and aria wiring; useFocusReturn restores focus to whatever opened
 * the overlay (Radix only restores to its own Trigger); titles are always present.
 */
import { useRef, type ReactNode } from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import * as RadixTabs from "@radix-ui/react-tabs";
import { X } from "lucide-react";
import { cx } from "../../lib/cx.ts";

/** Shared overlay props. */
export interface OverlayProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Dialog width: "md" for confirmations, "lg" for content such as the resume viewer. */
  size?: "md" | "lg";
}

/**
 * Title, optional description and close button shared by Dialog and Drawer.
 * @param props - Title and description.
 * @param props.title - Heading text.
 * @param props.description - Supporting text.
 */
function OverlayHeader({
  title,
  description,
}: {
  title: string;
  description?: string | undefined;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div>
        <RadixDialog.Title className="font-display text-2xl font-semibold text-ink">
          {title}
        </RadixDialog.Title>
        {description ? (
          <RadixDialog.Description className="mt-1 text-sm text-ink-muted">
            {description}
          </RadixDialog.Description>
        ) : null}
      </div>
      <RadixDialog.Close
        className="rounded-md p-1.5 text-ink-muted transition-colors duration-[120ms] hover:bg-surface-2 hover:text-ink"
        aria-label="Close"
      >
        <X aria-hidden className="size-5" />
      </RadixDialog.Close>
    </div>
  );
}

/**
 * Remembers the element focused when the overlay opened and refocuses it on close.
 * Why: overlays open from any control (map nodes, table rows), not a Radix Trigger, and Radix only returns focus to
 * its own Trigger; without this, closing would strand keyboard users at the top of the page.
 * @returns Handlers for RadixDialog.Content.
 */
function useFocusReturn() {
  const returnTo = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      returnTo.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    onCloseAutoFocus: (event: Event) => {
      if (!returnTo.current?.isConnected) return;
      event.preventDefault();
      returnTo.current.focus();
    },
  };
}

const BACKDROP =
  "fixed inset-0 z-40 bg-ink/30 backdrop-blur-[2px] data-[state=open]:animate-[rr-fade_200ms_ease-out] data-[state=closed]:animate-[rr-fade-out_150ms_ease-in]";

/**
 * Centered modal dialog.
 * @param props - Overlay props.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  size = "md",
}: OverlayProps) {
  const focusReturn = useFocusReturn();
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={BACKDROP} />
        <RadixDialog.Content
          {...focusReturn}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={`fixed top-1/2 left-1/2 z-50 max-h-[90dvh] overflow-y-auto ${size === "lg" ? "w-[min(94vw,880px)]" : "w-[min(92vw,520px)]"} -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-card)] border border-border bg-surface p-6 shadow-[var(--shadow-overlay)] data-[state=open]:animate-[rr-rise_200ms_cubic-bezier(.2,.8,.2,1)] data-[state=closed]:animate-[rr-sink_150ms_ease-in]`}
        >
          <OverlayHeader title={title} description={description} />
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/**
 * Side panel (desktop) / bottom sheet (mobile) for details.
 * @param props - Overlay props.
 */
export function Drawer({ open, onOpenChange, title, description, children }: OverlayProps) {
  const focusReturn = useFocusReturn();
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={BACKDROP} />
        <RadixDialog.Content
          {...focusReturn}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cx(
            "fixed z-50 overflow-y-auto border-border bg-surface p-6 shadow-[var(--shadow-overlay)]",
            "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-[var(--radius-card)] border-t data-[state=open]:animate-[rr-sheet_240ms_cubic-bezier(.2,.8,.2,1)] data-[state=closed]:animate-[rr-sheet-out_150ms_ease-in]",
            "sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:w-[min(480px,92vw)] sm:rounded-none sm:border-t-0 sm:border-l sm:data-[state=open]:animate-[rr-panel_240ms_cubic-bezier(.2,.8,.2,1)] sm:data-[state=closed]:animate-[rr-panel-out_150ms_ease-in]",
          )}
        >
          <OverlayHeader title={title} description={description} />
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** One tab. */
export interface TabItem {
  value: string;
  label: string;
  content: ReactNode;
}

/**
 * Tabs with an underline indicator on the active trigger.
 * @param props - Tabs props.
 * @param props.items - Tabs to show.
 * @param props.value - Controlled active value.
 * @param props.onValueChange - Change handler.
 * @param props.label - Accessible name of the tab list.
 */
export function Tabs({
  items,
  value,
  onValueChange,
  label,
}: {
  items: TabItem[];
  value: string;
  onValueChange: (value: string) => void;
  label: string;
}) {
  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange}>
      <RadixTabs.List aria-label={label} className="flex gap-1 border-b border-border">
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            className="relative -mb-px border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-ink-muted transition-colors duration-200 hover:text-ink data-[state=active]:border-accent data-[state=active]:text-ink"
          >
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content
          key={item.value}
          value={item.value}
          className="pt-5 focus-visible:outline-none"
        >
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
