/**
 * @file Layout maths and keyboard helpers for the Evidence Map.
 * Owns: row geometry, column centring, stroke style per evidence level, and arrow-key movement within a column.
 * Does not: render.
 * Why: pure helpers keep the map component readable and are testable without a DOM layout engine.
 */
import type { KeyboardEvent } from "react";
import { levelRank, type EvidenceLevel } from "@roleready/shared/constants/evidence";

/** Node height in px (44 px touch target). */
export const ROW = 44;
/** Row height plus gap. */
export const PITCH = 52;

/**
 * Stroke style per level: dashed = used, solid = built, thick = tested or proof-checked.
 * @param level - Link level.
 * @returns SVG stroke props.
 */
export function strokeFor(level: EvidenceLevel): { dash?: string; width: number } {
  if (levelRank(level) <= levelRank("dependency")) return { dash: "4 4", width: 1.25 };
  return { width: levelRank(level) >= levelRank("tested") ? 3 : 1.75 };
}

/**
 * Top offset that vertically centres a column of `count` rows inside the canvas, so lines fan out evenly.
 * @param count - Rows in the column.
 * @param height - Canvas height.
 * @returns Offset in px.
 */
export function columnOffset(count: number, height: number): number {
  return Math.max(0, (height - (count * PITCH - (PITCH - ROW))) / 2);
}

/**
 * Moves focus to the previous/next button in the same column.
 * @param event - Key event on a node button.
 */
export function moveInColumn(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const buttons = [...(event.currentTarget.closest("ul")?.querySelectorAll("button") ?? [])];
  const index = buttons.findIndex((b) => b === document.activeElement);
  const next = buttons[index + (event.key === "ArrowDown" ? 1 : -1)];
  if (!next) return;
  event.preventDefault();
  next.focus();
}
