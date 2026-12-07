/**
 * @file Repository picker: public repos with checkboxes, suggested ones preselected, capped at 10.
 * Owns: the list presentation and the "n of 10 selected" counter.
 * Does not: decide suggestions (the API's auto-select does) or hold selection state (the page hook does).
 * States: normal, at cap (unchecked boxes disabled with a reason), empty account.
 * A11y: a fieldset with legend; each row is a native checkbox with a full-row label; counter is aria-live.
 */
import { MAX_REPOS_PER_ANALYSIS } from "@roleready/shared/constants/limits";
import type { ReposResponse } from "@roleready/shared/schemas/github";
import { cx } from "../../lib/cx.ts";

/** Picker props. */
export interface RepoPickerProps {
  repos: ReposResponse;
  selected: readonly string[];
  onToggle: (name: string) => void;
}

/**
 * Relative age like "3 months ago".
 * @param iso - ISO date.
 * @param now - Current time.
 * @returns Readable age.
 */
export function age(iso: string, now = Date.now()): string {
  const days = Math.max(0, Math.round((now - Date.parse(iso)) / 86_400_000));
  if (days < 1) return "today";
  if (days < 31) return `${String(days)} day${days === 1 ? "" : "s"} ago`;
  const months = Math.round(days / 30);
  return months < 12
    ? `${String(months)} month${months === 1 ? "" : "s"} ago`
    : `${String(Math.round(months / 12))} yr ago`;
}

/**
 * Repository checklist.
 * @param props - Picker props.
 */
export function RepoPicker({ repos, selected, onToggle }: RepoPickerProps) {
  const atCap = selected.length >= MAX_REPOS_PER_ANALYSIS;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="sr-only">Repositories to analyse</legend>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold text-ink">Repositories</h2>
        <p aria-live="polite" className="font-mono text-sm text-ink-muted">
          {selected.length} of {MAX_REPOS_PER_ANALYSIS} selected
        </p>
      </div>
      <p className="text-sm text-ink-muted">
        We preselected the repos most likely to show skills for this role. Forks and archived repos
        are left out unless you pick them.
      </p>
      <ul className="max-h-[26rem] divide-y divide-border overflow-y-auto rounded-[var(--radius-card)] border border-border bg-surface">
        {repos.repos.map((repo) => {
          const checked = selected.includes(repo.name);
          const disabled = !checked && atCap;
          return (
            <li key={repo.name}>
              <label
                className={cx(
                  "flex min-h-14 items-start gap-3 px-4 py-3 transition-colors duration-[120ms]",
                  disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-surface-2",
                )}
              >
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => {
                    onToggle(repo.name);
                  }}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="font-mono text-[0.9rem] font-medium break-all text-ink">
                      {repo.name}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {[
                        repo.language,
                        `pushed ${age(repo.pushedAt)}`,
                        repo.archived ? "archived" : undefined,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  {repo.description ? (
                    <span className="mt-0.5 block text-sm text-ink-muted [overflow-wrap:anywhere]">
                      {repo.description}
                    </span>
                  ) : null}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {atCap ? (
        <p className="text-sm text-ink-muted">
          You can analyse up to {MAX_REPOS_PER_ANALYSIS} repos at once. Untick one to choose
          another.
        </p>
      ) : null}
    </fieldset>
  );
}
