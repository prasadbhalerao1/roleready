/**
 * @file The one input row that starts everything: target role + GitHub username → analysis.
 * Owns: client-side validation of the username (same pattern as the API) and navigation to /analyze.
 * Does not: call the API (the Analyze page does, so a refresh there resumes cleanly).
 * States: idle, invalid (inline error, input keeps focus), submitting (button loading).
 * A11y: visible labels on both controls, error linked by aria-describedby, Enter submits.
 */
import { useId, useState, type SubmitEvent } from "react";
import { useLocation } from "wouter";
import { catalog } from "@roleready/shared/knowledge/catalog.ts";
import { GITHUB_LOGIN_PATTERN } from "@roleready/shared/constants/limits";
import { Button } from "../../components/ui/Button.tsx";
import { cx } from "../../lib/cx.ts";
import { ROUTES } from "../../app/routes.ts";

/** Default role in the picker: the most common campus target. */
export const DEFAULT_ROLE = "backend-developer";

/**
 * URL of the analysis page for a username and role.
 * @param username - GitHub login.
 * @param roleId - Role slug.
 * @returns Path with query.
 */
export function analyzeUrl(username: string, roleId: string): string {
  return `${ROUTES.analyze}?${new URLSearchParams({ user: username, role: roleId }).toString()}`;
}

/**
 * Role + username form.
 * @param props - Form props.
 * @param props.idPrefix - Distinguishes the hero form from the closing form.
 */
export function StartForm({ idPrefix }: { idPrefix: string }) {
  const uid = useId();
  const [, navigate] = useLocation();
  const [username, setUsername] = useState("");
  const [roleId, setRoleId] = useState(DEFAULT_ROLE);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = {
    role: `${idPrefix}-role-${uid}`,
    user: `${idPrefix}-user-${uid}`,
    error: `${idPrefix}-error-${uid}`,
  };

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const login = username.trim().replace(/^@/, "");
    if (!GITHUB_LOGIN_PATTERN.test(login)) {
      setError(
        login
          ? "GitHub usernames use letters, numbers and single hyphens."
          : "Enter your GitHub username.",
      );
      return;
    }
    setBusy(true);
    navigate(analyzeUrl(login, roleId));
  };

  return (
    <form onSubmit={submit} noValidate className="start-form">
      <div className="flex flex-col gap-1">
        <label htmlFor={ids.role} className="text-[0.8rem] font-medium text-ink-muted">
          Target role
        </label>
        <select
          id={ids.role}
          value={roleId}
          onChange={(e) => {
            setRoleId(e.target.value);
          }}
          className="start-control select-control"
        >
          {catalog.roles.map((role) => (
            <option key={role.slug} value={role.slug}>
              {role.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label htmlFor={ids.user} className="text-[0.8rem] font-medium text-ink-muted">
          GitHub username
        </label>
        <input
          id={ids.user}
          value={username}
          onChange={(e) => {
            setUsername(e.target.value);
            setError(null);
          }}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="e.g. octocat"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? ids.error : undefined}
          className={cx("start-control", error && "animate-[rr-shake_200ms_ease-out]")}
        />
      </div>
      <Button
        type="submit"
        loading={busy}
        loadingLabel="Opening…"
        className="min-h-12 w-full sm:col-span-2 sm:w-auto sm:justify-self-start sm:px-6"
      >
        Analyse my GitHub
      </Button>
      {error ? (
        <p id={ids.error} role="alert" className="text-sm font-medium text-danger sm:col-span-full">
          {error}
        </p>
      ) : null}
    </form>
  );
}
