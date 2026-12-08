/**
 * @file Dashboard skill summary: which of the role's skills the code proves, which are only mentioned, which are
 * not found yet, named, so a first-time visitor never has to decode a bare count.
 * Owns: splitting the role's skills into those three groups (they always add up to the role total) and listing
 * each group's skill names as buttons that open the skill's evidence.
 * Does not: compute levels (reads the derived view) or show percentages (DESIGN.md: counts, never scores).
 * A11y: each group is a labelled list; skill names are real buttons; "show all" is a toggle with aria-expanded.
 */
import { useState } from "react";
import { levelRank } from "@roleready/shared/constants/evidence";
import type { RoadmapItem } from "@roleready/shared/domain/roadmap/build-roadmap";
import type { Profile } from "@roleready/shared/schemas/profile";
import type { DerivedProfile } from "../profile/derive.ts";

/** Skill names shown per group before "show all"; enough to scan without pushing the page down. */
const VISIBLE_NAMES = 6;

/** Props. */
export interface StatStripProps {
  view: DerivedProfile;
  profile: Profile;
  /** Opens the skill drawer for a skill id. */
  onOpenSkill: (skillId: string) => void;
}

/**
 * One group: a heading with the count, a one-line meaning and the skill names.
 * @param props - Group props.
 */
function SkillGroup(props: {
  title: string;
  hint: string;
  items: readonly RoadmapItem[];
  tone: string;
  onOpenSkill: (skillId: string) => void;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? props.items : props.items.slice(0, VISIBLE_NAMES);
  const hidden = props.items.length - shown.length;
  return (
    <section aria-label={props.title} className="flex flex-col gap-3 bg-surface px-5 py-4">
      <h2 className="flex items-baseline gap-2 text-sm font-medium text-ink">
        <span className={`text-2xl font-semibold tracking-tight tabular-nums ${props.tone}`}>
          {props.items.length}
        </span>
        {props.title}
      </h2>
      <p className="text-xs leading-snug text-ink-muted">{props.hint}</p>
      {props.items.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {shown.map((item) => (
            <li key={item.skillId}>
              <button
                type="button"
                onClick={() => {
                  props.onOpenSkill(item.skillId);
                }}
                className="rounded-full border border-border px-2.5 py-1 text-xs text-ink transition-colors hover:border-border-strong hover:bg-surface-2"
              >
                {item.name}
              </button>
            </li>
          ))}
          {hidden > 0 || all ? (
            <li>
              <button
                type="button"
                aria-expanded={all}
                onClick={() => {
                  setAll(!all);
                }}
                className="rounded-full px-2.5 py-1 text-xs font-medium text-accent hover:underline"
              >
                {all ? "Show fewer" : `+${String(hidden)} more`}
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </section>
  );
}

/**
 * Where the role's skills stand, by name.
 * @param props - View, profile and the drawer opener.
 */
export function StatStrip({ view, profile, onOpenSkill }: StatStripProps) {
  const ordered = [...view.roadmap].sort((a, b) => a.order - b.order);
  const proven = ordered.filter((i) => levelRank(i.level) >= levelRank("dependency"));
  const mentioned = ordered.filter((i) => i.level === "claimed");
  const missing = ordered.filter((i) => levelRank(i.level) < levelRank("claimed"));
  const repos = profile.analysis?.repos.length ?? 0;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-ink-muted">
        This role needs {view.roadmap.length} skills. We read {repos} public{" "}
        {repos === 1 ? "repository" : "repositories"} (never run) and sorted them:
      </p>
      <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-border bg-border md:grid-cols-3">
        <SkillGroup
          title="your code proves"
          hint="Each one links to the file that shows it. Click a skill to see the evidence."
          items={proven}
          tone="text-evidence"
          onOpenSkill={onOpenSkill}
        />
        <SkillGroup
          title="mentioned, not shown"
          hint="Named in a README or your resume, but no code shows them yet."
          items={mentioned}
          tone="text-claim"
          onOpenSkill={onOpenSkill}
        />
        <SkillGroup
          title="not found yet"
          hint="Your roadmap covers these in order, starting with the next action below."
          items={missing}
          tone="text-ink"
          onOpenSkill={onOpenSkill}
        />
      </div>
    </div>
  );
}
