/**
 * @file Foundations implied by demonstrated work.
 * Owns: the set of role skills that are required prerequisites (directly or transitively) of a skill the
 * student's code already shows.
 * Does not: change any skill's evidence level; an implied skill keeps its own level and citations.
 * Why: built, tested JavaScript shows programming fundamentals even though no rule can detect them, so they
 * must not lock SQL behind themselves or be suggested as the first thing to learn (D-067).
 */

/**
 * Collects prerequisites implied by finished skills.
 * @param doneSkillIds - Skills at implementation level or above.
 * @param prereqsOf - Required in-role prerequisites of a skill.
 * @returns Skill ids implied by the finished skills (finished skills themselves excluded).
 * @example impliedFoundations(["javascript-typescript"], prereqsOf) // Set { "programming-fundamentals" }
 */
export function impliedFoundations(
  doneSkillIds: readonly string[],
  prereqsOf: (skillId: string) => readonly string[],
): Set<string> {
  const done = new Set(doneSkillIds);
  const implied = new Set<string>();
  const stack = doneSkillIds.flatMap((id) => prereqsOf(id));
  for (let slug = stack.pop(); slug !== undefined; slug = stack.pop()) {
    if (implied.has(slug) || done.has(slug)) continue;
    implied.add(slug);
    stack.push(...prereqsOf(slug));
  }
  return implied;
}
