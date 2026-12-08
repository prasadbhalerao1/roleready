/**
 * @file Roadmap map: a vertical spine you scroll like a page. Each phase sits on the spine; its skills branch left
 * and right with dotted connectors. The current phase says "You are here" and the next skill says "Start here".
 * Owns: splitting each phase's skills into two branches and the node presentation (status stripe, pill, band).
 * Does not: order skills (shared roadmap engine) or open the skill panel itself (calls onOpen).
 * States: done (green stripe + check), next (indigo, "Start here"), in progress (amber), to learn / locked (grey).
 * A11y: every skill is a real <button> in reading order (phase, left branch, right branch); status is text + icon;
 * on small screens the branches stack under the phase in one column.
 */
import { Check } from "lucide-react";
import type { RoadmapItem } from "@roleready/shared/domain/roadmap/build-roadmap";
import type { RoadmapPhase } from "@roleready/shared/domain/roadmap/group-phases";
import { Badge } from "../../components/ui/Feedback.tsx";
import { StatusPill } from "../../components/ui/StatusPill.tsx";
import { cx } from "../../lib/cx.ts";

/** Map props. */
export interface RoadmapMapProps {
  phases: RoadmapPhase[];
  onOpen: (skillId: string) => void;
  /** Skill the student should start with (first "next" or "in progress"). */
  nextId: string | undefined;
}

/**
 * One skill node.
 * @param props - Node props.
 * @param props.item - Roadmap item.
 * @param props.isNext - Whether this is the starting skill.
 * @param props.onOpen - Opens the skill panel.
 */
function SkillNode({
  item,
  isNext,
  onOpen,
}: {
  item: RoadmapItem;
  isNext: boolean;
  onOpen: (id: string) => void;
}) {
  const done = item.status === "done";
  return (
    <li className="relative">
      {isNext ? <span className="map-start-tag">Start here</span> : null}
      <button
        type="button"
        onClick={() => {
          onOpen(item.skillId);
        }}
        className={cx("map-skill", `map-skill-${item.status}`)}
      >
        <span className="flex items-start justify-between gap-2">
          <span className="text-left text-[0.92rem] leading-snug font-medium text-ink">
            {item.name}
          </span>
          {done ? <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-evidence" /> : null}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusPill status={done ? item.level : item.status} size="sm" />
          {done ? null : <Badge tone={item.band}>{item.band}</Badge>}
        </span>
      </button>
    </li>
  );
}

/**
 * Skills on one side of the spine.
 * @param props - Branch props.
 * @param props.items - Skills in this branch.
 * @param props.side - Which side of the spine.
 * @param props.nextId - Starting skill id.
 * @param props.onOpen - Opens the skill panel.
 */
function Branch({
  items,
  side,
  nextId,
  onOpen,
}: {
  items: RoadmapItem[];
  side: "left" | "right";
  nextId: string | undefined;
  onOpen: (id: string) => void;
}) {
  return (
    <ul className={cx("map-branch", side === "left" ? "map-branch-left" : "map-branch-right")}>
      {items.map((item) => (
        <SkillNode
          key={item.skillId}
          item={item}
          isNext={item.skillId === nextId}
          onOpen={onOpen}
        />
      ))}
    </ul>
  );
}

/**
 * The roadmap as a vertical spine with branches.
 * @param props - Map props.
 */
export function RoadmapMap({ phases, onOpen, nextId }: RoadmapMapProps) {
  const currentPhase = phases.find((p) => p.items.some((i) => i.skillId === nextId))?.id;
  return (
    <ol className="map-spine" aria-label="Roadmap by phase">
      {phases.map((phase, index) => {
        const half = Math.ceil(phase.items.length / 2);
        const current = phase.id === currentPhase;
        return (
          <li key={phase.id} className="map-row">
            <Branch
              items={phase.items.slice(0, half)}
              side="left"
              nextId={nextId}
              onOpen={onOpen}
            />
            <div className={cx("map-phase", current && "map-phase-current")}>
              <span className="text-xs font-medium text-ink-muted">Phase {index + 1}</span>
              <h2 className="text-base font-semibold tracking-tight text-ink">{phase.title}</h2>
              <span className="text-xs text-ink-muted tabular-nums">
                {phase.done} of {phase.items.length} done
              </span>
              {current ? <span className="map-here">You are here</span> : null}
            </div>
            <Branch items={phase.items.slice(half)} side="right" nextId={nextId} onOpen={onOpen} />
          </li>
        );
      })}
    </ol>
  );
}
