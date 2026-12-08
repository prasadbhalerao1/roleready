/**
 * @file Hero composer: everything a student needs to start, in one card - target role (chips), GitHub username,
 * and optional resume and job description.
 * Owns: input validation, reading an attached resume on the device, and handing the optional sources to the
 * Analyze page through the in-memory draft store.
 * Does not: call the API (the Analyze page does) or persist the resume text anywhere.
 * States: idle, invalid username (inline error), resume reading/read/failed, JD expanded.
 * A11y: role chips are a radio group; every control has a label; errors use role="alert".
 */
import { useId, useState, type ChangeEvent, type SubmitEvent } from "react";
import { useLocation } from "wouter";
import { ArrowRight, AtSign, FileText, Paperclip, X } from "lucide-react";
import { catalog } from "@roleready/shared/knowledge/catalog.ts";
import { GITHUB_LOGIN_PATTERN, JD_MAX_CHARS } from "@roleready/shared/constants/limits";
import { Button } from "../../components/ui/Button.tsx";
import { cx } from "../../lib/cx.ts";
import { useDraftStore } from "../../store/draft-store.ts";
import { useLatestResumeRead } from "../resume/use-latest-resume-read.ts";
import { analyzeUrl, DEFAULT_ROLE } from "./StartForm.tsx";

type AttachedResume = { name: string; text: string } | null;

/**
 * Role chips as a radio group.
 * @param props - Value and change handler.
 * @param props.value - Selected role slug.
 * @param props.onChange - Selects a role.
 */
function RoleChips({ value, onChange }: { value: string; onChange: (slug: string) => void }) {
  return (
    <fieldset className="role-switch">
      <legend className="sr-only">Target role</legend>
      {catalog.roles.map((role) => (
        <label
          key={role.slug}
          className={cx("role-chip", value === role.slug && "role-chip-active")}
        >
          <input
            type="radio"
            name="hero-role"
            value={role.slug}
            checked={value === role.slug}
            onChange={() => {
              onChange(role.slug);
            }}
            className="sr-only"
          />
          {role.name}
        </label>
      ))}
    </fieldset>
  );
}

/**
 * Attach-resume pill, attached file chip and the read status.
 * @param props - Current resume and setter.
 * @param props.resume - Attached resume or null.
 * @param props.onResume - Sets or clears the resume.
 */
function ResumePill({
  resume,
  onResume,
}: {
  resume: AttachedResume;
  onResume: (r: AttachedResume) => void;
}) {
  const fileId = useId();
  const [status, setStatus] = useState("");
  const reader = useLatestResumeRead();
  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear the hidden input so picking the same file again (after Remove) fires onChange.
    event.target.value = "";
    if (!file) return;
    setStatus("Reading on this device…");
    const result = await reader.read(file);
    if (!result) return;
    setStatus(result.ok ? "" : result.reason);
    if (result.ok) onResume({ name: file.name, text: result.text });
  };
  return (
    <>
      <label htmlFor={fileId} className="composer-pill">
        <Paperclip aria-hidden className="size-4" />{" "}
        {resume ? "Change resume" : "Attach resume (PDF or image)"}
      </label>
      <input
        id={fileId}
        type="file"
        accept="application/pdf,.pdf,image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(e) => void onFile(e)}
      />
      {resume ? (
        <span className="composer-pill composer-pill-active">
          <FileText aria-hidden className="size-4" />{" "}
          <span className="max-w-40 truncate">{resume.name}</span>
          <button
            type="button"
            onClick={() => {
              reader.cancel();
              setStatus("");
              onResume(null);
            }}
            aria-label="Remove resume"
            className="-mr-1 rounded p-0.5 hover:bg-surface-2"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </span>
      ) : null}
      <span role="status" className="basis-full text-ink-muted empty:hidden">
        {status}
      </span>
    </>
  );
}

/**
 * Job description toggle and textarea.
 * @param props - Current JD and setter.
 * @param props.value - JD text.
 * @param props.onChange - Updates the text.
 */
function JdToggle({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-controls={id}
        className={cx("composer-pill", (open || value.trim().length > 0) && "composer-pill-active")}
      >
        {value.trim().length > 0 && !open ? "+ Job description (added)" : "+ Job description"}
      </button>
      {open ? (
        <div id={id} className="basis-full">
          <label htmlFor={`${id}-text`} className="sr-only">
            Job description
          </label>
          <textarea
            id={`${id}-text`}
            value={value}
            maxLength={JD_MAX_CHARS}
            onChange={(e) => {
              onChange(e.target.value);
            }}
            placeholder="Paste the job description you are applying for"
            className="min-h-28 w-full resize-y rounded-[var(--radius-control)] border border-border bg-bg p-3 text-sm text-ink outline-none focus-visible:border-accent"
          />
        </div>
      ) : null}
    </>
  );
}

/** The hero composer card. */
export function HeroComposer() {
  const ids = { user: useId(), error: useId() };
  const [, navigate] = useLocation();
  const setDraft = useDraftStore((s) => s.set);
  const [roleId, setRoleId] = useState(DEFAULT_ROLE);
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resume, setResume] = useState<AttachedResume>(null);
  const [jd, setJd] = useState("");

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const login = username.trim().replace(/^@/, "");
    if (!GITHUB_LOGIN_PATTERN.test(login)) {
      setError(
        login
          ? "GitHub usernames use letters, numbers and single hyphens."
          : "Enter your GitHub username.",
      );
      return;
    }
    setDraft({ resumeText: resume?.text ?? "", jdText: jd });
    navigate(analyzeUrl(login, roleId));
  };

  return (
    <form onSubmit={submit} noValidate className="composer">
      <RoleChips value={roleId} onChange={setRoleId} />
      <div className="composer-input">
        <AtSign aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <label htmlFor={ids.user} className="sr-only">
          GitHub username
        </label>
        <input
          id={ids.user}
          value={username}
          onChange={(e) => {
            setUsername(e.target.value);
            setError(null);
          }}
          placeholder="GitHub username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? ids.error : undefined}
          className="min-w-0 flex-1 bg-transparent text-lg text-ink outline-none placeholder:text-ink-muted/70"
        />
        <Button type="submit" aria-label="Analyse my GitHub" className="shrink-0">
          <span className="hidden sm:inline">Analyse</span>{" "}
          <ArrowRight aria-hidden className="size-4" />
        </Button>
      </div>
      {error ? (
        <p id={ids.error} role="alert" className="-mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <ResumePill resume={resume} onResume={setResume} />
        <JdToggle value={jd} onChange={setJd} />
      </div>
      <p className="text-xs text-ink-muted">
        Public repositories only, read and never run. Your resume is read in your browser and never
        uploaded.
      </p>
    </form>
  );
}
