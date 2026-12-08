/**
 * @file Proof Check: submit the project repo (and optional demo URL), trigger verification, and render the outcome.
 * Owns: the form, validation, API call, and storing the result (which re-ranks the roadmap).
 * Does not: decide outcomes (backend proof service + shared proof/evaluate do) or run any submitted code.
 * States: idle, checking (button loading), result (via ProofOutcome), error (reason + retry).
 * A11y: labelled inputs with inline errors; outcome rendered by ProofOutcome.
 */
import { useState, type SubmitEvent } from "react";
import { GITHUB_REPO_URL_PATTERN } from "@roleready/shared/schemas/proof";
import type { Project } from "@roleready/shared/schemas/knowledge";
import type { Profile } from "@roleready/shared/schemas/profile";
import { Button } from "../../components/ui/Button.tsx";
import { Alert } from "../../components/ui/Feedback.tsx";
import { Field, TextInput } from "../../components/ui/Field.tsx";
import { api, errorMessage } from "../../lib/api-client.ts";
import { useProfileStore } from "../../store/profile-store.ts";
import { ProofOutcome } from "./ProofOutcome.tsx";

/**
 * Proof Check form and result.
 * @param props - Project and profile.
 * @param props.project - Project being checked.
 * @param props.profile - Current profile.
 */
export function ProofCheck({ project, profile }: { project: Project; profile: Profile }) {
  const record = useProfileStore((s) => s.recordProof);
  const progress = profile.projects[project.slug];
  const username = profile.githubUsername ?? "";
  const [repoUrl, setRepoUrl] = useState(
    progress?.repoUrl ?? (username ? `https://github.com/${username}/` : ""),
  );
  const [demoUrl, setDemoUrl] = useState(progress?.demoUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const result = progress?.lastCheck;

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!GITHUB_REPO_URL_PATTERN.test(repoUrl.trim())) {
      setFieldError("Use a link like https://github.com/you/your-repo");
      return;
    }
    if (!username) {
      setError(
        "Analyse your GitHub first, so we know which account the repository should belong to.",
      );
      return;
    }
    setFieldError(undefined);
    setBusy(true);
    try {
      const checked = await api.proof({
        username,
        projectId: project.slug,
        repoUrl: repoUrl.trim(),
        ...(demoUrl.trim() ? { demoUrl: demoUrl.trim() } : {}),
      });
      record(checked, { repoUrl: repoUrl.trim(), demoUrl: demoUrl.trim() || undefined });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <form
        onSubmit={(e) => void submit(e)}
        noValidate
        className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      >
        <Field label="Project repository" error={fieldError}>
          {(control) => (
            <TextInput
              {...control}
              value={repoUrl}
              onChange={(e) => {
                setRepoUrl(e.target.value);
              }}
              inputMode="url"
              spellCheck={false}
            />
          )}
        </Field>
        <Field label="Live demo (optional)">
          {(control) => (
            <TextInput
              {...control}
              value={demoUrl}
              onChange={(e) => {
                setDemoUrl(e.target.value);
              }}
              inputMode="url"
              placeholder="https://"
              spellCheck={false}
            />
          )}
        </Field>
        <Button type="submit" loading={busy} loadingLabel="Checking…">
          Run Proof Check
        </Button>
      </form>
      {error ? <Alert tone="danger" title={error} /> : null}
      {result ? <ProofOutcome result={result} profile={profile} /> : null}
    </div>
  );
}
