/**
 * @file Dashboard stat strip: where the role's skills stand, in counts a first-time visitor can read.
 * Owns: splitting the role's skills into proven by code, mentioned but not shown and not found yet (the three always add up to
 * the role total), plus the number of repositories read; each count carries a one-line explanation.
 * Does not: compute levels (reads the derived view) or show percentages (DESIGN.md: counts, never scores).
 * A11y: a description list, so each number is read with its label.
 */
import { levelRank } from "@roleready/shared/constants/evidence";
import type { Profile } from "@roleready/shared/schemas/profile";
import type { DerivedProfile } from "../profile/derive.ts";

/**
 * Four headline counts with plain-language explanations.
 * @param props - View and profile.
 * @param props.view - Derived profile.
 * @param props.profile - Stored profile.
 */
export function StatStrip({ view, profile }: { view: DerivedProfile; profile: Profile }) {
  const total = view.roadmap.length;
  const inCode = view.roadmap.filter((i) => levelRank(i.level) >= levelRank("dependency")).length;
  const claimed = view.counts.claimed;
  const repos = profile.analysis?.repos.length ?? 0;
  const stats = [
    {
      label: "Proven by your code",
      value: `${String(inCode)} of ${String(total)}`,
      hint: "skills this role needs, each linked to the file that shows it",
    },
    {
      label: "Only on your resume",
      value: String(claimed),
      hint: "build something to prove these",
    },
    {
      label: "Not found yet",
      value: String(total - inCode - claimed),
      hint: "your roadmap covers these in order",
    },
    { label: "Repositories read", value: String(repos), hint: "public repos scanned, never run" },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-border bg-border sm:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col gap-1 bg-surface px-5 py-4">
          <dt className="text-sm text-ink-muted">{s.label}</dt>
          <dd className="flex flex-col gap-1">
            <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
              {s.value}
            </span>
            <span className="text-xs leading-snug text-ink-muted">{s.hint}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
