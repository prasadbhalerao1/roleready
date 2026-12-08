/**
 * @file Resume input: upload a PDF or image (read on this device), or paste text; see the skills found and open the
 * structured view of the resume.
 * Owns: file feedback, the structured resume for this session, and the "View resume" dialog.
 * Does not: upload or persist the resume text (only the matched skill ids are saved, as claims).
 * States: empty, reading (status text), read (skill chips + View resume), failed (reason + paste fallback).
 * A11y: native file input with a visible label; status in a live region; the viewer is an accessible Dialog.
 */
import { useId, useState, type ChangeEvent } from "react";
import { FileText } from "lucide-react";
import type { Knowledge } from "@roleready/shared/knowledge";
import { Button } from "../../components/ui/Button.tsx";
import { TextArea } from "../../components/ui/Field.tsx";
import { Dialog } from "../../components/ui/Overlay.tsx";
import { ResumeView } from "./ResumeView.tsx";
import { structureResume, type StructuredResume } from "./structure-resume.ts";
import { useLatestResumeRead } from "./use-latest-resume-read.ts";

/** Input props. */
export interface ResumeInputProps {
  knowledge: Knowledge;
  resumeSkills: readonly string[];
  onResumeSkills: (skillIds: string[]) => void;
  /** Resume text attached on the landing page (already read on the device). */
  initialText?: string | undefined;
}

/**
 * "View resume" button and the dialog that shows the structured resume.
 * @param props - Structured resume.
 * @param props.resume - Output of structureResume.
 */
function ResumeViewer({ resume }: { resume: StructuredResume }) {
  const [viewing, setViewing] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        onClick={() => {
          setViewing(true);
        }}
      >
        <FileText aria-hidden className="size-4" /> View resume and matches
      </Button>
      <Dialog
        size="lg"
        open={viewing}
        onOpenChange={setViewing}
        title="Your resume, as Sarathi read it"
        description="Highlighted lines produced a skill claim. Nothing here was uploaded."
      >
        <ResumeView resume={resume} />
      </Dialog>
    </>
  );
}

/**
 * Chips for the skills the resume claims (nothing when there are none).
 * @param props - Skill ids and knowledge for names.
 * @param props.skillIds - Claimed skill ids.
 * @param props.knowledge - Knowledge base.
 */
function ResumeSkillChips({
  skillIds,
  knowledge,
}: {
  skillIds: readonly string[];
  knowledge: Knowledge;
}) {
  if (!skillIds.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Skills found in your resume">
      {skillIds.map((id) => (
        <li
          key={id}
          className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs text-ink"
        >
          {knowledge.skills.get(id)?.name ?? id}
        </li>
      ))}
    </ul>
  );
}

/**
 * Resume upload, paste and viewer.
 * @param props - Input props.
 */
export function ResumeInput({
  knowledge,
  resumeSkills,
  onResumeSkills,
  initialText,
}: ResumeInputProps) {
  const fileId = useId();
  const [resume, setResume] = useState<StructuredResume | null>(() =>
    initialText ? structureResume(initialText, [...knowledge.skills.values()]) : null,
  );
  const [status, setStatus] = useState(() =>
    resume ? "Resume attached on the first screen, read on this device." : "",
  );
  const [pasted, setPasted] = useState("");
  const reader = useLatestResumeRead();

  const apply = (text: string) => {
    const structured = structureResume(text, [...knowledge.skills.values()]);
    setResume(structured);
    onResumeSkills(structured.skills.map((s) => s.skillId));
    setStatus(
      structured.skills.length
        ? `Found ${String(structured.skills.length)} skills. They count as claims until code backs them up.`
        : "No known skills found in that text.",
    );
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setStatus(
      file.type.startsWith("image/")
        ? "Reading the image on this device (first time loads the text reader)…"
        : "Reading your resume on this device…",
    );
    const result = await reader.read(file);
    if (!result) return;
    if (result.ok) apply(result.text);
    else setStatus(result.reason);
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fileId} className="text-sm font-semibold text-ink">
        Resume (optional: PDF, PNG or JPG)
      </label>
      <input
        id={fileId}
        type="file"
        accept="application/pdf,.pdf,image/png,image/jpeg,image/webp"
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
          const next = e.target.value;
          reader.cancel();
          setPasted(next);
          if (next.trim().length >= 20) apply(next);
          else if (!next.trim()) {
            setResume(null);
            onResumeSkills([]);
            setStatus("");
          }
        }}
        onBlur={() => {
          if (pasted.trim()) apply(pasted);
        }}
        className="min-h-20"
      />
      <p role="status" className="text-sm text-ink-muted">
        {status}
      </p>
      <ResumeSkillChips skillIds={resumeSkills} knowledge={knowledge} />
      {resume ? <ResumeViewer resume={resume} /> : null}
    </div>
  );
}
