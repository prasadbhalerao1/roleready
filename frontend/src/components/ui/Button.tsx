/**
 * @file Button: the one clickable control style (primary, secondary, ghost) with a loading state.
 * Owns: variants, sizes, press/hover micro-interactions and the loading swap.
 * Does not: navigate or fetch; links use <a>/wouter Link, and callers own what a click does.
 * Props: native button props plus `variant`, `size`, `loading`, `loadingLabel`.
 * States: idle, hover (lift 1px), pressed (scale .97), loading (spinner + label, aria-busy, not clickable), disabled.
 * A11y: real <button>; loading keeps focus and announces through aria-busy and the visible label.
 */
import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { LoaderCircle } from "lucide-react";
import { cx } from "../../lib/cx.ts";

type Variant = "primary" | "secondary" | "ghost";

/** Button props. */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "md" | "sm";
  loading?: boolean;
  loadingLabel?: string;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

const VARIANT: Record<Variant, string> = {
  primary: "bg-ink text-bg shadow-[0_1px_2px_rgb(0_0_0/0.12)] hover:bg-ink/85",
  secondary: "border border-border-strong bg-surface text-ink hover:bg-surface-2",
  ghost: "text-accent hover:bg-surface-2",
};

// md keeps the 44 px touch target (WCAG 2.5.5); sm is for dense toolbars only.
const SIZE: Record<"md" | "sm", string> = {
  md: "min-h-11 px-5 text-[0.95rem]",
  sm: "min-h-9 px-3.5 text-sm",
};

/**
 * Class string for anything that should look like a button (also used by router links styled as buttons).
 * @param variant - Visual variant.
 * @param size - Size.
 * @param className - Extra layout classes.
 * @returns Class string.
 */
export function buttonClass(
  variant: Variant = "primary",
  size: "md" | "sm" = "md",
  className?: string,
): string {
  return cx(
    "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-control)] font-semibold no-underline select-none",
    "transition-[transform,background-color,filter,box-shadow] duration-[120ms] ease-[cubic-bezier(.2,.8,.2,1)]",
    "not-disabled:hover:-translate-y-px not-disabled:active:translate-y-0 not-disabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60",
    SIZE[size],
    VARIANT[variant],
    className,
  );
}

/**
 * Accessible button with variants and a loading state.
 * @param props - Button props.
 */
export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingLabel,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const label = loading && loadingLabel ? loadingLabel : children;
  return (
    <button
      type={type}
      disabled={Boolean(disabled) || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
      {...rest}
    >
      {loading ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
      <span className="inline-flex items-center gap-2">{label}</span>
    </button>
  );
}
