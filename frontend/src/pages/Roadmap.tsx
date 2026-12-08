/**
 * @file Roadmap: a scrollable map (phases on a spine, skills branching left and right), the phases as a list, and a
 * week-by-week plan at the student's
 * study pace. Every row opens the skill panel with its evidence and reasons.
 * Owns: page composition, the active tab and the selected skill.
 * Does not: order or schedule skills (shared roadmap/topo-sort and schedule do).
 * States: no profile (empty state), all done, mixed statuses; locked rows say what blocks them.
 * A11y: Radix Tabs (arrow keys); map nodes are buttons; each phase list has a heading; status is icon + text.
 */
import { useState } from "react";
import type { RoadmapItem } from "@roleready/shared/domain/roadmap/build-roadmap";
import type { RoadmapPhase } from "@roleready/shared/domain/roadmap/group-phases";
import type { ScheduledSkill } from "@roleready/shared/domain/roadmap/schedule";
import type { Knowledge } from "@roleready/shared/knowledge";
import { Badge } from "../components/ui/Feedback.tsx";
import { StatusPill } from "../components/ui/StatusPill.tsx";
import { Tabs } from "../components/ui/Overlay.tsx";
import { SkillDrawer } from "../features/evidence/SkillDrawer.tsx";
import { RequireProfile, type ProfilePageProps } from "../features/profile/RequireProfile.tsx";
import { nextSkill } from "../features/profile/derive.ts";
import { cx } from "../lib/cx.ts";
import { RoadmapMap } from "../features/roadmap/RoadmapMap.tsx";
import { RoadmapLegend } from "../features/roadmap/RoadmapLegend.tsx";

/** What every row needs besides its item. */
interface RowContext {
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
function rowContext(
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
function PhaseSpine({ phases, ctx }: { phases: RoadmapPhase[]; ctx: RowContext }) {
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
function WeeklyPlan({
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
  const start = new Map(schedule.map((s) => [s.skillId, s.startWeek]));
  const byWeek = new Map<number, RoadmapItem[]>();
  for (const item of [...roadmap].sort((a, b) => a.order - b.order)) {
    const week = start.get(item.skillId);
    if (week !== undefined) byWeek.set(week, [...(byWeek.get(week) ?? []), item]);
  }
  const totalWeeks = Math.max(0, ...schedule.map((s) => s.endWeek));
  if (!byWeek.size)
    return <p className="text-ink">Nothing left to schedule. Every role skill shows evidence.</p>;
  return (
    <div className="flex flex-col gap-5">
      <p className="text-ink-muted">
        At {weeklyHours} hours a week, the open skills take about {totalWeeks} week
        {totalWeeks === 1 ? "" : "s"}. Change your hours on the dashboard.
      </p>
      {[...byWeek.entries()].map(([week, items]) => (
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

/**
 * Roadmap content.
 * @param props - Profile, view and knowledge.
 */
function RoadmapContent({ profile, view, knowledge }: ProfilePageProps) {
  const [tab, setTab] = useState("map");
  const allItems = view.phases.flatMap((p) => p.items);
  const next = nextSkill(view.roadmap, knowledge.skills);
  const [skillId, setSkillId] = useState<string | null>(null);
  const ctx = rowContext(view.schedule, knowledge, setSkillId);
  const items = [
    {
      value: "map",
      label: "Map",
      content: (
        <div className="flex flex-col gap-6">
          <RoadmapLegend
            done={allItems.filter((i) => i.status === "done").length}
            total={allItems.length}
            next={next ? { id: next.skillId, name: next.name } : null}
            onOpen={setSkillId}
          />
          <RoadmapMap phases={view.phases} nextId={next?.skillId} onOpen={setSkillId} />
        </div>
      ),
    },
    { value: "phases", label: "Phases", content: <PhaseSpine phases={view.phases} ctx={ctx} /> },
    {
      value: "weeks",
      label: "Weekly plan",
      content: (
        <WeeklyPlan
          roadmap={view.roadmap}
          schedule={view.schedule}
          weeklyHours={profile.weeklyHours}
          ctx={ctx}
        />
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="eyebrow">Roadmap · {view.role.name}</p>
        <h1 className="mt-1 text-[clamp(2rem,3vw+1rem,3rem)] leading-tight font-semibold tracking-tight text-ink">
          What to learn, in an order that works.
        </h1>
        <p className="mt-2 max-w-2xl text-ink-muted">
          Ordered by prerequisites, then by priority (role importance × job description emphasis ×
          how far you are). Open any skill to see exactly why.
        </p>
      </header>
      <Tabs label="Roadmap views" value={tab} onValueChange={setTab} items={items} />
      <SkillDrawer
        skillId={skillId}
        onClose={() => {
          setSkillId(null);
        }}
        view={view}
        knowledge={knowledge}
        profile={profile}
      />
    </div>
  );
}

/** Roadmap page. */
export default function Roadmap() {
  return (
    <RequireProfile title="Roadmap">{(props) => <RoadmapContent {...props} />}</RequireProfile>
  );
}
