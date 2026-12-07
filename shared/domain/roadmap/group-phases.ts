/**
 * @file Groups roadmap items into the role's curated phases (the spine of the roadmap view).
 * Owns: phase order and per-phase progress counts.
 * Does not: change item order inside a phase (roadmap order is kept).
 * Why: the generic and personal roadmaps share one layout; phases are the stable spine both lenses hang on.
 */
import type { Role } from "../../schemas/knowledge.ts";
import type { RoadmapItem } from "./build-roadmap.ts";

/** One phase with its items. */
export interface RoadmapPhase {
  id: string;
  title: string;
  summary: string;
  items: RoadmapItem[];
  done: number;
}

/**
 * Groups items by phase in curated phase order.
 * @param items - Roadmap items.
 * @param role - Role with phases.
 * @returns Phases with their items (in roadmap order) and done counts.
 * @example groupByPhase(items, role)[0]?.title // "Foundations"
 */
export function groupByPhase(items: readonly RoadmapItem[], role: Role): RoadmapPhase[] {
  const sorted = [...items].sort((a, b) => a.order - b.order);
  return role.phases.map((phase) => {
    const phaseItems = sorted.filter((item) => item.phaseId === phase.id);
    return {
      id: phase.id,
      title: phase.title,
      summary: phase.summary,
      items: phaseItems,
      done: phaseItems.filter((item) => item.status === "done").length,
    };
  });
}
