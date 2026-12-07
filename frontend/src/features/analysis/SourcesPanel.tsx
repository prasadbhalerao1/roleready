/**
 * @file Optional sources: resume (PDF read in the browser, or pasted text) and a job description.
 * Owns: resume file handling feedback, the skills found in the resume (shown for confirmation) and the JD textarea.
 * Does not: upload the resume or call the JD API (the analysis hook does on submit).
 * States: empty, reading, resume read (chips of found skills), resume error (reason + paste fallback).
 * A11y: native file input with a visible label, textareas with labels and hints, status text in a live region.
 */
import { useId, useState, type ChangeEvent } from "react";
import { JD_MAX_CHARS } from "@roleready/shared/constants/limits";
import { matchSkillSlugs } from "@roleready/shared/domain/skills/match-aliases";
import type { Knowledge } from "@roleready/shared/knowledge";
import { Field, TextArea } from "../../components/ui/Field.tsx";
import { readResume } from "./read-resume.ts";

/** Panel props. */
export interface SourcesPanelProps {
  knowledge: Knowledge;
  jdText: string;
  onJdChange: (text: string) => void;
  onResumeSkills: (skillIds: string[]) => void;
  resumeSkills: readonly string[];
}

/**
 * Job description textarea.
 * @param props - Value and change handler.
 * @param props.value - JD text.
 * @param props.onChange - Updates the text.
 */
function JdField({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  return (
    <Field
      label="Job description (optional)"
      hint="Paste a JD to boost the skills it asks for. Requirements are only kept when we can quote them from the text."
    >
      {(control) => (
        <TextArea
          {...control}
          value={value}
          maxLength={JD_MAX_CHARS}
          onChange={(e) => {
            onChange(e.target.value);
          }}
          placeholder="We are hiring a backend intern who knows Node.js, PostgreSQL and Docker…"
        />
      )}
    </Field>
  );
}

/**
 * Resume and JD inputs.
 * @param props - Panel props.
 */
export function SourcesPanel({
  knowledge,
  jdText,
  onJdChange,
  onResumeSkills,
  resumeSkills,
}: SourcesPanelProps) {
  const fileId = useId();
  const [status, setStatus] = useState<string>("");
  const [pasted, setPasted] = useState("");
  const skills = [...knowledge.skills.values()];

  const applyText = (text: string) => {
    const found = matchSkillSlugs(text, skills);
    onResumeSkills(found);
    setStatus(
      found.length
        ? `Found ${String(found.length)} skills in your resume. They count as claims until code backs them up.`
        : "No known skills found in that text.",
    );
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setStatus("Reading your resume on this device…");
    const result = await readResume(file);
    if (result.ok) applyText(result.text);
    else setStatus(result.reason);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <label htmlFor={fileId} className="text-sm font-semibold text-ink">
          Resume (optional, PDF)
        </label>
        <input
          id={fileId}
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => void onFile(e)}
          className="file-input"
        />
        <p className="text-sm text-ink-muted">
          Read in your browser and never uploaded. Skills it lists are recorded as claims.
        </p>
        <TextArea
          aria-label="Or paste your resume text"
          placeholder="Or paste your resume text here"
          value={pasted}
          onChange={(e) => {
            setPasted(e.target.value);
          }}
          onBlur={() => {
            if (pasted.trim()) applyText(pasted);
          }}
          className="min-h-20"
        />
        <p role="status" className="text-sm text-ink-muted">
          {status}
        </p>
        {resumeSkills.length ? (
          <ul className="flex flex-wrap gap-1.5" aria-label="Skills found in your resume">
            {resumeSkills.map((id) => (
              <li
                key={id}
                className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs text-ink"
              >
                {knowledge.skills.get(id)?.name ?? id}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <JdField value={jdText} onChange={onJdChange} />
    </div>
  );
}
