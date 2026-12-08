/**
 * @file Form field wrapper plus styled TextInput, TextArea and Select.
 * Owns: label, hint and error wiring (ids, aria-describedby, aria-invalid) and the shared control style.
 * Does not: validate values or hold form state; callers pass the error message.
 * Props: Field takes `label`, optional `hint`, `error`, and a render function receiving the control's ARIA props.
 * States: default, focus (border-strong + focus ring), invalid (danger border + message, short shake), disabled.
 * A11y: visible <label>; the error is announced with role="alert"; hints are linked by aria-describedby.
 */
import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cx } from "../../lib/cx.ts";

/** Props handed to the control inside a Field. */
interface FieldControlProps {
  id: string;
  "aria-describedby": string | undefined;
  "aria-invalid": boolean | undefined;
}

/** Field props. */
export interface FieldProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}

/** Shared look for text-like controls. */
const CONTROL_CLASS = cx(
  "w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3.5 py-2.5 text-ink",
  "placeholder:text-ink-muted transition-[border-color,box-shadow] duration-[120ms]",
  "aria-[invalid=true]:border-danger focus-visible:border-accent",
);

/**
 * Labelled form field with hint and error.
 * @param props - Field props.
 */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {hint ? (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Styled single-line input.
 * @param props - Native input props.
 */
export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(CONTROL_CLASS, "min-h-11", className)} {...props} />;
}

/**
 * Styled multi-line input.
 * @param props - Native textarea props.
 */
export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cx(CONTROL_CLASS, "min-h-32 resize-y leading-relaxed", className)}
      {...props}
    />
  );
}

/**
 * Styled native select (keeps platform keyboard and screen-reader behaviour).
 * @param props - Native select props.
 */
export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(CONTROL_CLASS, "select-control min-h-11", className)} {...props}>
      {children}
    </select>
  );
}
