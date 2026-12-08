/**
 * @file Turns raw resume text into a structured, inspectable view: sections, and each matched skill with the line
 * that mentions it.
 * Owns: line splitting, section-heading detection and per-line skill matching (via the shared alias matcher).
 * Does not: judge the resume or upgrade any level; resume skills stay "claimed" in the evidence merge.
 * Why: the student should see exactly why a claim was recorded, so a wrong match can be spotted and the text fixed.
 */
import {
  matchSkillSlugs,
  type MatchableSkill,
} from "@roleready/shared/domain/skills/match-aliases";

/** Common resume section headings (lower case). */
const SECTION_HEADINGS = [
  "summary",
  "objective",
  "skills",
  "technical skills",
  "projects",
  "experience",
  "work experience",
  "internships",
  "education",
  "certifications",
  "achievements",
  "publications",
] as const;
/** Headings are short; longer lines that start with a heading word are sentences, not headings. */
const MAX_HEADING_CHARS = 40;

/** One matched skill with where it was found. */
interface ResumeSkill {
  skillId: string;
  name: string;
  quote: string;
  section: string | null;
}

/** Structured resume. */
export interface StructuredResume {
  lines: string[];
  sections: { title: string; lineCount: number }[];
  skills: ResumeSkill[];
}

/**
 * Section title for a line, if the line is a heading.
 * @param line - Trimmed line.
 * @returns Heading title or null.
 */
function headingOf(line: string): string | null {
  const clean = line
    .replace(/[:\-–|]+$/u, "")
    .trim()
    .toLowerCase();
  if (clean.length === 0 || clean.length > MAX_HEADING_CHARS) return null;
  return SECTION_HEADINGS.find((h) => clean === h) ?? null;
}

/**
 * Structures resume text.
 * @param text - Resume text (line breaks preserved where available).
 * @param skills - Skills to look for.
 * @returns Lines, detected sections and matched skills with their source line.
 * @example structureResume("Skills\nNode.js, Redis", skills).skills[0] // { skillId: "nodejs", quote: "Node.js, Redis", section: "skills" }
 */
export function structureResume(text: string, skills: readonly MatchableSkill[]): StructuredResume {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const names = new Map(skills.map((s) => [s.slug, s.name]));
  const sections: { title: string; lineCount: number }[] = [];
  const found = new Map<string, ResumeSkill>();
  let current: string | null = null;
  for (const line of lines) {
    const heading = headingOf(line);
    if (heading) {
      current = heading;
      sections.push({ title: heading, lineCount: 0 });
      continue;
    }
    const last = sections.at(-1);
    if (last) last.lineCount += 1;
    for (const skillId of matchSkillSlugs(line, skills)) {
      if (!found.has(skillId))
        found.set(skillId, {
          skillId,
          name: names.get(skillId) ?? skillId,
          quote: line.slice(0, 200),
          section: current,
        });
    }
  }
  return { lines, sections, skills: [...found.values()] };
}
