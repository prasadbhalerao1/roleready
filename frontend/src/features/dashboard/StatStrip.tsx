/**
 * @file Dashboard stat strip: four counts that summarise the profile at a glance.
 * Owns: choosing and labelling the counts (skills shown in code, claimed only, open gaps, repos analysed).
 * Does not: compute levels (reads the derived view) or show percentages (DESIGN.md: counts, never scores).
 * A11y: a description list, so each number is read with its label.
 */
import { levelRank } from "@roleready/shared/constants/evidence";
import type { Profile } from "@roleready/shared/schemas/profile";
import type { DerivedProfile } from "../profile/derive.ts";

/**
 * Four headline counts.
 * @param props - View and profile.
 * @param props.view - Derived profile.
 * @param props.profile - Stored profile.
 */
export function StatStrip({ view, profile }: { view: DerivedProfile; profile: Profile }) {
  const inCode = view.roadmap.filter((i) => levelRank(i.level) >= levelRank("dependency")).length;
  const stats = [
    { label: "Skills shown in code", value: `${String(inCode)} / ${String(view.roadmap.length)}` },
    { label: "Claimed only", value: String(view.counts.claimed) },
    { label: "Open gaps", value: String(view.roadmap.filter((i) => i.status !== "done").length) },
    { label: "Repos analysed", value: String(profile.analysis?.repos.length ?? 0) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-border bg-border sm:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col gap-1 bg-surface px-5 py-4">
          <dt className="text-sm text-ink-muted">{s.label}</dt>
          <dd className="text-2xl font-semibold tracking-tight text-ink tabular-nums">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
