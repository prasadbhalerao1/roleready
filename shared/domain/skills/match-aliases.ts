/**
 * @file Finds which catalogue skills a piece of text mentions, by name or alias.
 * Owns: compiling alias patterns with technology-aware boundaries and scanning text with them.
 * Does not: decide emphasis (match-jd.ts) or evidence levels (a mention is at most "claimed").
 * Why: plain `\b` boundaries break on names like `c++`, `node.js` and `ci/cd` and confuse `java` with
 * `javascript`; custom boundaries keep matching precise without an LLM.
 */
import { escapeRegExp, normalizeText } from "./normalize.ts";

/** Minimal skill shape the matcher needs. */
export interface MatchableSkill {
  slug: string;
  name: string;
  aliases: readonly string[];
}

/** A compiled matcher for one skill. */
export interface SkillMatcher {
  slug: string;
  pattern: RegExp;
}

/** One skill found in text. */
export interface AliasMatch {
  slug: string;
  /** Alias text as it appears in the normalised input. */
  alias: string;
  /** Character offset in the normalised input. */
  index: number;
}

// Characters that may continue a technology name: letters, digits and `+ # .` followed by a letter.
const BEFORE = "(?<![a-z0-9+#.\\-])";
const AFTER = "(?![a-z0-9+#]|\\.[a-z0-9]|-[a-z])";

/**
 * Compiles one case-insensitive pattern per skill covering its name and aliases (longest first).
 * @param skills - Skills to match.
 * @returns One matcher per skill with at least one usable alias.
 * @example compileMatchers([{ slug: "nodejs", name: "Node.js", aliases: ["node"] }])
 */
export function compileMatchers(skills: readonly MatchableSkill[]): SkillMatcher[] {
  return skills.map((skill) => {
    const terms = [...new Set([skill.name, ...skill.aliases].map(normalizeText))]
      .filter((term) => term.length > 1)
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp);
    return {
      slug: skill.slug,
      pattern: new RegExp(`${BEFORE}(?:${terms.join("|")})${AFTER}`, "g"),
    };
  });
}

/**
 * Finds the first mention of each skill in already-normalised text.
 * @param normalized - Output of {@link normalizeText}.
 * @param matchers - Output of {@link compileMatchers}.
 * @returns One match per mentioned skill, in order of first appearance.
 */
export function findMentions(normalized: string, matchers: readonly SkillMatcher[]): AliasMatch[] {
  const found: AliasMatch[] = [];
  for (const { slug, pattern } of matchers) {
    pattern.lastIndex = 0;
    const match = pattern.exec(normalized);
    if (match) found.push({ slug, alias: match[0], index: match.index });
  }
  return found.sort((a, b) => a.index - b.index);
}

/**
 * Convenience wrapper: normalise text and return the slugs of mentioned skills.
 * @param text - Raw text such as resume content.
 * @param skills - Skills to look for.
 * @returns Slugs in order of first mention.
 * @example matchSkillSlugs("Built APIs in Node.js with Redis", skills) // ["nodejs", "redis"]
 */
export function matchSkillSlugs(text: string, skills: readonly MatchableSkill[]): string[] {
  return findMentions(normalizeText(text), compileMatchers(skills)).map((m) => m.slug);
}
