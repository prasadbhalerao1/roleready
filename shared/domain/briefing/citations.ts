/**
 * @file Citation markers in briefing text: `[E:id]`, including grouped `[E:a, E:b]` that models sometimes write.
 * Owns: the marker pattern and splitting grouped markers into one marker per id.
 * Does not: check that an id exists (backend grounding does) or render anything (the SPA does).
 * Why: the server grounds citations and the browser turns them into buttons; both must read markers the same way.
 */

/** Any citation bracket, grouped ones included. Global: use with `replace`, `split` or `matchAll`. */
export const CITATION_MARKER = /\[E:([^\]]+)\]/g;

/**
 * Splits grouped citations into one `[E:id]` marker per id, so each id is grounded and rendered on its own.
 * @param text - Paragraph text.
 * @returns The text with `[E:a, E:b]` rewritten as `[E:a] [E:b]`.
 * @example normalizeCitations("SQL [E:a, E:b].") // "SQL [E:a] [E:b]."
 */
export function normalizeCitations(text: string): string {
  return text.replace(CITATION_MARKER, (_match, group: string) =>
    group
      .split(",")
      .map((id) => `[E:${id.trim().replace(/^E:/, "")}]`)
      .join(" "),
  );
}
