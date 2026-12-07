/**
 * @file Turns skill mentions in a README into "claimed" evidence.
 * Owns: README alias matching and the claimed-level findings it produces.
 * Does not: upgrade anything beyond "claimed" - writing about a skill is not building it (D-037).
 * Why: README text is useful context for the student ("you mention Redis but no code uses it yet") as long as
 * it stays at the weakest rung of the ladder.
 */
import type { Evidence } from "../../schemas/evidence.ts";
import { compileMatchers, findMentions, type MatchableSkill } from "../skills/match-aliases.ts";
import { normalizeText } from "../skills/normalize.ts";

/** Rule id used for README mentions. */
export const README_RULE_ID = "readme-mention";

/**
 * Finds skills mentioned in a README.
 * @param readme - README text (already capped by the adapter), or undefined.
 * @param repo - Repository name, used in the citation.
 * @param skills - Skills to look for.
 * @returns One claimed finding per mentioned skill.
 * @example readmeClaims("Built with Redis", "api", skills) // [{ skillId: "redis", level: "claimed", ... }]
 */
export function readmeClaims(
  readme: string | undefined,
  repo: string,
  skills: readonly MatchableSkill[],
): Evidence[] {
  if (!readme) return [];
  return findMentions(normalizeText(readme), compileMatchers(skills)).map((mention) => ({
    id: `${README_RULE_ID}:${repo}:${mention.slug}`,
    skillId: mention.slug,
    level: "claimed",
    source: "github",
    ruleId: README_RULE_ID,
    repo,
    path: "README.md",
    detail: `README mentions "${mention.alias}"`,
    caveat: "A README mention is a claim; code evidence is stronger.",
  }));
}
