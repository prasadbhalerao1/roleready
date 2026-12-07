/**
 * @file The Evidence Map (DESIGN.md §Signature): repos on the left, role skills on the right, lines whose style shows
 * evidence depth, plus a gaps row. A table view shows the identical data.
 * Owns: hover/focus highlighting, arrow-key movement within a column, the live description, the map/table toggle.
 * Does not: compute evidence (receives MapData) or open the skill panel itself (calls onSelectSkill).
 * States: idle, active repo/skill (others dim), table view (default under 640 px), reduced motion (no line draw).
 * A11y: every node is a <button> with aria-pressed; Up/Down move within a column; a polite live region describes links.
 */
import { useState } from "react";
import { StatusPill } from "../../components/ui/StatusPill.tsx";
import { EvidenceTable } from "./EvidenceTable.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { cx } from "../../lib/cx.ts";
import { describeActive, type MapData } from "./map-data.ts";
import { columnOffset, moveInColumn, PITCH, ROW, strokeFor } from "./map-layout.ts";

type Active = { kind: "repo" | "skill"; id: string } | null;

/** Map props. */
export interface EvidenceMapProps {
  data: MapData;
  onSelectSkill: (skillId: string) => void;
}

/**
 * The connecting lines between repo and skill columns.
 * @param props - Data, canvas height and highlight test.
 * @param props.data - Map data.
 * @param props.height - Canvas height in px.
 * @param props.isLit - Whether a link belongs to the active item (always true when nothing is active).
 * @param props.idle - True when nothing is hovered or focused.
 */
function MapLinks({
  data,
  height,
  isLit,
  idle,
}: {
  data: MapData;
  height: number;
  isLit: (repo: string, skillId: string) => boolean;
  idle: boolean;
}) {
  // Idle: every line in a quiet neutral; active: the item's lines turn evidence-green, the rest fade back.
  const highlight = (repo: string, skillId: string) =>
    idle ? "opacity-60" : isLit(repo, skillId) ? "map-link-lit" : "opacity-10";
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 100 ${String(height)}`}
      preserveAspectRatio="none"
      className="w-full"
      style={{ height }}
    >
      {data.links.map((link) => {
        const y1 =
          columnOffset(data.repos.length, height) + data.repos.indexOf(link.repo) * PITCH + ROW / 2;
        const y2 =
          columnOffset(data.skills.length, height) +
          data.skills.findIndex((s) => s.id === link.skillId) * PITCH +
          ROW / 2;
        const { dash, width } = strokeFor(link.level);
        return (
          <path
            key={`${link.repo}-${link.skillId}`}
            d={`M0 ${String(y1)} C50 ${String(y1)} 50 ${String(y2)} 100 ${String(y2)}`}
            fill="none"
            strokeDasharray={dash}
            strokeWidth={width}
            vectorEffect="non-scaling-stroke"
            className={cx("map-link", highlight(link.repo, link.skillId))}
          />
        );
      })}
    </svg>
  );
}

/**
 * Role skills with no repo-backed evidence, as buttons that open the skill panel.
 * @param props - Gaps and handler.
 * @param props.gaps - Gap skills.
 * @param props.onSelectSkill - Opens a skill.
 */
function GapList({
  gaps,
  onSelectSkill,
}: {
  gaps: MapData["gaps"];
  onSelectSkill: (skillId: string) => void;
}) {
  if (!gaps.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-ink">Not shown by your code yet ({gaps.length})</h3>
      <ul className="flex flex-wrap gap-2">
        {gaps.map((gap) => (
          <li key={gap.id}>
            <button
              type="button"
              onClick={() => {
                onSelectSkill(gap.id);
              }}
              className="gap-chip"
            >
              {gap.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Legend and the map/table toggle.
 * @param props - Toolbar props.
 * @param props.table - Whether the table view is showing.
 * @param props.onToggle - Switches views.
 */
function MapToolbar({ table, onToggle }: { table: boolean; onToggle: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-ink-muted">
        Dashed: library used · Solid: code built · Thick: tested or proof-checked
      </p>
      <Button variant="secondary" size="sm" onClick={onToggle}>
        {table ? "View as map" : "View as table"}
      </Button>
    </div>
  );
}

/**
 * Evidence Map with a table toggle.
 * @param props - Map props.
 */
export function EvidenceMap({ data, onSelectSkill }: EvidenceMapProps) {
  const [table, setTable] = useState(() => window.matchMedia("(max-width: 639px)").matches);
  const [active, setActive] = useState<Active>(null);
  const height = Math.max(data.repos.length, data.skills.length, 1) * PITCH - (PITCH - ROW);
  const isLit = (repo: string, skillId: string) =>
    !active || (active.kind === "repo" ? active.id === repo : active.id === skillId);
  const nodeLit = (kind: "repo" | "skill", id: string) =>
    !active ||
    active.id === id ||
    data.links.some(
      (l) => (kind === "repo" ? l.repo === id : l.skillId === id) && isLit(l.repo, l.skillId),
    );
  const bind = (kind: "repo" | "skill", id: string) => ({
    onMouseEnter: () => {
      setActive({ kind, id });
    },
    onFocus: () => {
      setActive({ kind, id });
    },
    onMouseLeave: () => {
      setActive(null);
    },
    onKeyDown: moveInColumn,
    "aria-pressed": active?.kind === kind && active.id === id,
  });

  return (
    <div className="flex flex-col gap-4">
      <MapToolbar
        table={table}
        onToggle={() => {
          setTable((t) => !t);
        }}
      />
      {table ? (
        <EvidenceTable data={data} onSelectSkill={onSelectSkill} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_clamp(4rem,20vw,15rem)_minmax(0,1fr)]">
          <ul
            aria-label="Repositories"
            className="flex flex-col gap-2"
            style={{ paddingTop: columnOffset(data.repos.length, height) }}
          >
            {data.repos.map((repo) => (
              <li key={repo}>
                <button
                  type="button"
                  {...bind("repo", repo)}
                  className={cx("map-node font-mono", !nodeLit("repo", repo) && "opacity-35")}
                >
                  <span className="truncate">{repo}</span>
                </button>
              </li>
            ))}
          </ul>
          <MapLinks data={data} height={height} isLit={isLit} idle={active === null} />
          <ul
            aria-label="Skills with evidence"
            className="flex flex-col gap-2"
            style={{ paddingTop: columnOffset(data.skills.length, height) }}
          >
            {data.skills.map((skill) => (
              <li key={skill.id}>
                <button
                  type="button"
                  {...bind("skill", skill.id)}
                  onClick={() => {
                    onSelectSkill(skill.id);
                  }}
                  className={cx(
                    "map-node justify-between",
                    !nodeLit("skill", skill.id) && "opacity-35",
                  )}
                >
                  <span className="truncate">{skill.name}</span>
                  <span className="hidden sm:inline">
                    <StatusPill status={skill.level} size="sm" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p aria-live="polite" className="min-h-6 text-sm text-ink">
        {active && !table ? describeActive(data, active) : ""}
      </p>
      <GapList gaps={data.gaps} onSelectSkill={onSelectSkill} />
    </div>
  );
}
