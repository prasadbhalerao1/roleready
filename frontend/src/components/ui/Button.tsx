/**
 * @file Button: the one clickable control style (primary, secondary, ghost) with a loading state.
 * Owns: variants, sizes, press/hover micro-interactions and the loading swap.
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
  primary: "bg-accent text-accent-ink hover:brightness-110",
  secondary: "border border-border-strong bg-surface text-ink hover:bg-surface-2",
  ghost: "text-accent hover:bg-surface-2",
};

// md keeps the 44 px touch target (WCAG 2.5.5); sm is for dense toolbars only.
const SIZE: Record<"md" | "sm", string> = {
  md: "min-h-11 px-5 text-[0.95rem]",
  sm: "min-h-9 px-3.5 text-sm",
};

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
      disabled={disabled ?? loading}
      aria-busy={loading || undefined}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-semibold select-none",
        "transition-[transform,background-color,filter] duration-[120ms] ease-[cubic-bezier(.2,.8,.2,1)]",
        "enabled:hover:-translate-y-px enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60",
        SIZE[size],
        VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
      <span>{label}</span>
    </button>
  );
}
