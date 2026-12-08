/**
 * @file Resume viewer: the text read from the student's resume, with each matched skill highlighted, plus the
 * structured summary (sections found, and every skill with the line that mentions it).
 * Owns: rendering the structured resume for inspection; nothing is uploaded or stored beyond the matched skill ids.
 * Does not: read files (read-resume.ts) or decide levels (resume skills are always "claimed").
 * States: empty (not rendered), text with matches, text without matches.
 * A11y: rendered in a Dialog; highlights use <mark> plus text (not colour alone); the summary is a list.
 */
import type { StructuredResume } from "./structure-resume.ts";

/**
 * Whether a resume line produced a skill match (so it is highlighted in the text view).
 * @param line - Resume line.
 * @param quotes - Lines that produced a match.
 * @returns True when the line is quoted by a matched skill.
 */
function isMatched(line: string, quotes: ReadonlySet<string>): boolean {
  return quotes.has(line.slice(0, 200));
}

/**
 * Structured resume view.
 * @param props - Structured resume.
 * @param props.resume - Output of structureResume.
 */
export function ResumeView({ resume }: { resume: StructuredResume }) {
  const quotes = new Set(resume.skills.map((s) => s.quote));
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
      <div className="max-h-[60dvh] overflow-y-auto rounded-[var(--radius-control)] border border-border bg-bg p-4 text-sm leading-relaxed">
        {resume.lines.map((line, i) => (
          <p
            key={`${String(i)}-${line.slice(0, 12)}`}
            className={isMatched(line, quotes) ? "rounded bg-accent/[0.07] px-1 -mx-1" : undefined}
          >
            {line}
          </p>
        ))}
      </div>
      <div className="flex flex-col gap-4 text-sm">
        <section>
          <h3 className="font-semibold text-ink">Sections found</h3>
          <p className="mt-1 text-ink-muted">
            {resume.sections.length
              ? resume.sections.map((s) => s.title).join(", ")
              : "No standard headings found."}
          </p>
        </section>
        <section>
          <h3 className="font-semibold text-ink">
            Skills recorded as claims ({resume.skills.length})
          </h3>
          <ul className="mt-2 flex flex-col gap-2">
            {resume.skills.map((s) => (
              <li key={s.skillId}>
                <mark className="rounded bg-accent/10 px-1 font-medium text-ink">{s.name}</mark>
                <span className="block text-xs text-ink-muted">
                  {s.section ? `${s.section}: ` : ""}“{s.quote}”
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
