/**
 * @file Deterministic briefing used when AI is unavailable or its output fails grounding.
 * Owns: three short paragraphs built only from computed facts, with evidence citations.
 * Does not: call a model or invent anything; every sentence is assembled from the inputs.
 * Why: principle 4 - the student always gets a useful plan; AI only makes it read better.
 */

/** Facts the briefing is built from (the same facts the AI prompt receives). */
export interface BriefingFacts {
  roleName: string;
  weeklyHours: number;
  strengths: { evidenceId: string; skillName: string; level: string }[];
  topGaps: { skillName: string; band: string; reasons: string[] }[];
  nextSkill: string | null;
  recommendedProject: { title: string; covers: string[] } | null;
}

/** Briefing paragraphs plus the evidence ids they cite. */
export interface Briefing {
  paragraphs: string[];
  citations: string[];
}

/**
 * Joins names as "a, b and c".
 * @param names - Items.
 * @returns Readable list.
 */
function list(names: readonly string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;
}

/**
 * Builds the template briefing.
 * @param facts - Computed facts.
 * @returns Paragraphs (2-3) and citations.
 * @example templateBriefing(facts).paragraphs[0] // "Your public code already shows …"
 */
export function templateBriefing(facts: BriefingFacts): Briefing {
  const strengths = facts.strengths.slice(0, 3);
  const first = strengths.length
    ? `Your public code already shows ${list(strengths.map((s) => `${s.skillName} (${s.level}) [E:${s.evidenceId}]`))} for the ${facts.roleName} role.`
    : `We did not find code signals for the ${facts.roleName} role in the repositories analysed yet. That is a starting point, not a verdict.`;
  const gaps = facts.topGaps.slice(0, 3);
  const second = gaps.length
    ? `The most important gaps are ${list(gaps.map((g) => g.skillName))}. ${gaps[0]?.skillName ?? ""} comes first: ${(gaps[0]?.reasons ?? []).slice(0, 2).join("; ").toLowerCase()}.`
    : "No major gaps stand out for this role in your analysed repositories.";
  const project = facts.recommendedProject;
  const next = facts.nextSkill
    ? `Start with ${facts.nextSkill}`
    : "Keep strengthening what you have";
  const third = project
    ? `${next}, then build ${project.title} at about ${facts.weeklyHours} hours a week; it exercises ${list(project.covers.slice(0, 3))}.`
    : `${next} at about ${facts.weeklyHours} hours a week.`;
  return { paragraphs: [first, second, third], citations: strengths.map((s) => s.evidenceId) };
}
