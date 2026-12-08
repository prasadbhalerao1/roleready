/**
 * @file Optional sources: resume (ResumeInput: PDF/image read in the browser, or pasted text) and a job description.
 * Owns: the layout of the two optional sources and the JD textarea.
 * Does not: upload the resume or call the JD API (the analysis hook does on submit).
 * States: see ResumeInput; the JD field is a plain controlled textarea with a length cap.
 * A11y: labelled controls with hints.
 */
import { JD_MAX_CHARS } from "@roleready/shared/constants/limits";
import type { Knowledge } from "@roleready/shared/knowledge";
import { Field, TextArea } from "../../components/ui/Field.tsx";
import { ResumeInput } from "../resume/ResumeInput.tsx";

/** Panel props. */
export interface SourcesPanelProps {
  knowledge: Knowledge;
  jdText: string;
  onJdChange: (text: string) => void;
  onResumeSkills: (skillIds: string[]) => void;
  resumeSkills: readonly string[];
  initialResumeText?: string | undefined;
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
  initialResumeText,
}: SourcesPanelProps) {
  return (
    <div className="flex flex-col gap-6">
      <ResumeInput
        knowledge={knowledge}
        resumeSkills={resumeSkills}
        onResumeSkills={onResumeSkills}
        initialText={initialResumeText}
      />
      <JdField value={jdText} onChange={onJdChange} />
    </div>
  );
}
