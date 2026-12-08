/**
 * @file The roadmap's two list views: phases on a vertical spine, and a week-by-week study plan.
 * Owns: skill rows (status, priority band, scheduled weeks, what blocks a locked skill) and both list layouts.
 * Does not: order, prioritise or schedule skills (shared roadmap modules do) or own the selected skill (the page does).
 * A11y: every row is a real button that opens the skill panel; each phase and week has a heading; status is icon + text.
 */
import type { RoadmapItem } from "@roleready/shared/domain/roadmap/build-roadmap";
import type { RoadmapPhase } from "@roleready/shared/domain/roadmap/group-phases";
import type { ScheduledSkill } from "@roleready/shared/domain/roadmap/schedule";
import type { Knowledge } from "@roleready/shared/knowledge";
import { Badge } from "../../components/ui/Feedback.tsx";
import { StatusPill } from "../../components/ui/StatusPill.tsx";
import { cx } from "../../lib/cx.ts";
import { planWeeks } from "./weekly-plan.ts";

/** What every row needs besides its item. */
export interface RowContext {
  weeksOf: (skillId: string) => string | undefined;
  blockedNames: (item: RoadmapItem) => string;
  onOpen: (skillId: string) => void;
}

/**
 * Builds row helpers from the schedule and knowledge.
 * @param schedule - Scheduled skills.
 * @param knowledge - Knowledge base (names).
 * @param onOpen - Opens a skill.
 * @returns Row context.
 */
export function rowContext(
  schedule: readonly ScheduledSkill[],
  knowledge: Knowledge,
  onOpen: (skillId: string) => void,
): RowContext {
  const bySkill = new Map(schedule.map((s) => [s.skillId, s]));
  return {
    weeksOf: (id) => {
      const s = bySkill.get(id);
      if (!s) return undefined;
      return s.startWeek === s.endWeek
        ? `wk ${String(s.startWeek)}`
        : `wk ${String(s.startWeek)}-${String(s.endWeek)}`;
    },
    blockedNames: (item) =>
      item.blockedBy.map((id) => knowledge.skills.get(id)?.name ?? id).join(", "),
    onOpen,
  };
}

/**
 * One skill row.
 * @param props - Item and row context.
 * @param props.item - Roadmap item.
 * @param props.ctx - Row helpers.
 */
function SkillRow({ item, ctx }: { item: RoadmapItem; ctx: RowContext }) {
  const blocked = ctx.blockedNames(item);
  const weeks = ctx.weeksOf(item.skillId);
  return (
    <li>
      <button
        type="button"
        onClick={() => {
          ctx.onOpen(item.skillId);
        }}
        className={cx(
          "row-button grid grid-cols-[1fr_auto] items-center gap-x-3",
          item.status === "locked" && "opacity-75",
        )}
      >
        <span className="min-w-0">
          <span className="block font-medium text-ink">{item.name}</span>
          <span className="block truncate text-sm text-ink-muted">
            {item.status === "locked" && blocked ? `After ${blocked}` : item.reasons[0]}
          </span>
        </span>
        <span className="flex flex-col items-end gap-1">
          <StatusPill status={item.status === "done" ? item.level : item.status} size="sm" />
          <span className="flex items-center gap-1.5">
            {item.status !== "done" ? <Badge tone={item.band}>{item.band}</Badge> : null}
            {weeks ? <span className="font-mono text-xs text-ink-muted">{weeks}</span> : null}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * Phases as a vertical spine.
 * @param props - Phases and row context.
 * @param props.phases - Role phases with items.
 * @param props.ctx - Row helpers.
 */
export function PhaseSpine({ phases, ctx }: { phases: RoadmapPhase[]; ctx: RowContext }) {
  return (
    <ol className="spine">
      {phases.map((phase, index) => (
        <li key={phase.id} className="spine-phase">
          <span
            aria-hidden="true"
            className="spine-dot"
            style={{ backgroundColor: `var(--phase-${String((index % 6) + 1)})` }}
          />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">{phase.title}</h2>
            <span className="font-mono text-sm text-ink-muted">
              {phase.done} of {phase.items.length} done
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-muted">{phase.summary}</p>
          <ul className="mt-3 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
            {phase.items.map((item) => (
              <SkillRow key={item.skillId} item={item} ctx={ctx} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/**
 * Week-by-week plan.
 * @param props - Roadmap, schedule, hours and row context.
 * @param props.roadmap - Roadmap items.
 * @param props.schedule - Scheduled skills.
 * @param props.weeklyHours - Study hours per week.
 * @param props.ctx - Row helpers.
 */
export function WeeklyPlan({
  roadmap,
  schedule,
  weeklyHours,
  ctx,
}: {
  roadmap: RoadmapItem[];
  schedule: ScheduledSkill[];
  weeklyHours: number;
  ctx: RowContext;
}) {
  const { weeks, totalWeeks } = planWeeks(roadmap, schedule);
  if (!weeks.length)
    return <p className="text-ink">Nothing left to schedule. Every role skill shows evidence.</p>;
  return (
    <div className="flex flex-col gap-5">
      <p className="text-ink-muted">
        At {weeklyHours} hours a week, the open skills take about {totalWeeks} week
        {totalWeeks === 1 ? "" : "s"}. Change your hours on the dashboard.
      </p>
      {weeks.map(([week, items]) => (
        <section key={week} aria-labelledby={`week-${String(week)}`}>
          <h2
            id={`week-${String(week)}`}
            className="font-mono text-sm font-semibold text-ink-muted"
          >
            Week {week}
          </h2>
          <ul className="mt-2 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
            {items.map((item) => (
              <SkillRow key={item.skillId} item={item} ctx={ctx} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
