/**
 * @file Text normalisation shared by every matcher.
 * Owns: Unicode folding, lower-casing and whitespace collapsing.
 * Does not: tokenise or match aliases.
 * Why: a JD pasted from a PDF contains ligatures, non-breaking spaces and smart quotes; matching must see the
 * same text the grounding check sees, so both use this one function.
 */

/**
 * Normalises free text for matching: NFKC, lower case, typographic quotes and dashes folded, whitespace collapsed.
 * @param text - Raw text (job description, resume, README).
 * @returns Normalised text.
 * @example normalizeText("  Node.JS   API ") // "node.js api"
 */
export function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Escapes a string for literal use inside a RegExp.
 * @param value - Literal text.
 * @returns The escaped pattern source.
 */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}
