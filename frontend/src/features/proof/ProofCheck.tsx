/**
 * @file Proof Check: submit the project repo (and optional demo URL), see each acceptance criterion found / partial /
 * missing with the files that showed it, guard failures explained, and a shareable receipt link.
 * Owns: the form, the API call, result rendering, storing the result (which re-ranks the roadmap) and the share action.
 * Does not: decide outcomes (backend proof service + shared proof/evaluate do) or run any submitted code.
 * States: idle, checking (button loading), result (upgrade or not), error (reason + retry), copied.
 * A11y: labelled inputs with inline errors; results are a list with text statuses; outcome announced via role=status.
 */
import { useState, type SubmitEvent } from "react";
import { Check, CircleDashed, Link2, X } from "lucide-react";
import { GUARD_NOT_FORK, GUARD_OWNER } from "@roleready/shared/domain/proof/guards";
import { encodeReceipt, toReceipt } from "@roleready/shared/domain/receipt/codec";
import { GITHUB_REPO_URL_PATTERN, type ProofResult } from "@roleready/shared/schemas/proof";
import type { Project } from "@roleready/shared/schemas/knowledge";
import type { Profile } from "@roleready/shared/schemas/profile";
import { Button } from "../../components/ui/Button.tsx";
import { Alert } from "../../components/ui/Feedback.tsx";
import { Field, TextInput } from "../../components/ui/Field.tsx";
import { EvidenceChip } from "../../components/ui/EvidenceChip.tsx";
import { api, errorMessage } from "../../lib/api-client.ts";
import { useProfileStore } from "../../store/profile-store.ts";
import { ROUTES } from "../../app/routes.ts";

const STATUS_ICON = { found: Check, partial: CircleDashed, missing: X } as const;
const STATUS_TONE = {
  found: "text-evidence",
  partial: "text-signal",
  missing: "text-danger",
} as const;
const GUARD_COPY: Record<string, string> = {
  [GUARD_OWNER]: "The repository belongs to another account, so it cannot count as your proof.",
  [GUARD_NOT_FORK]: "The repository is a fork. Proof needs your own repository.",
};

/**
 * Shareable receipt URL for a result.
 * @param result - Proof result.
 * @param profile - Profile (username and role).
 * @returns Absolute URL, or null when the receipt would be too long for a link.
 */
function receiptUrl(result: ProofResult, profile: Profile): string | null {
  try {
    return `${window.location.origin}${ROUTES.receipt}#r=${encodeReceipt(toReceipt(result, profile.githubUsername ?? "unknown", profile.roleId))}`;
  } catch {
    return null;
  }
}

/**
 * Result list for a completed check.
 * @param props - Result and owner.
 * @param props.result - Proof result.
 * @param props.owner - GitHub owner for file links.
 */
function ProofResults({ result, owner }: { result: ProofResult; owner: string | undefined }) {
  return (
    <ul className="flex flex-col divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
      {result.criteria.map((c) => {
        const Icon = STATUS_ICON[c.status];
        return (
          <li key={c.id} className="flex gap-3 p-4">
            <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${STATUS_TONE[c.status]}`} />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">
                {c.label} <span className="sr-only">: {c.status}</span>
              </p>
              <p className="text-sm text-ink-muted">{c.detail}</p>
              {c.citations.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.citations.map((cite) => (
                    <EvidenceChip
                      key={cite.path}
                      owner={owner}
                      repo={result.repo}
                      path={cite.path}
                      ruleId={c.id}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Summary, guard warnings, criteria and the share action for a completed check.
 * @param props - Result and profile.
 * @param props.result - Latest check.
 * @param props.profile - Profile (owner and role for the receipt).
 */
function ProofOutcome({ result, profile }: { result: ProofResult; profile: Profile }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = receiptUrl(result, profile);
    if (!url) return;
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };
  return (
    <div className="flex flex-col gap-4">
      <div role="status" className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-semibold text-ink">
          {result.summary.found} of {result.criteria.length} signals found
          {result.summary.partial ? `, ${String(result.summary.partial)} partial` : ""}
        </p>
        <p className="text-sm text-ink-muted">
          Checked {new Date(result.checkedAt).toLocaleString()} · {result.repo}
        </p>
      </div>
      {result.guardFailures.map((g) => (
        <Alert
          key={g}
          tone="warning"
          title={GUARD_COPY[g] ?? "A safety check did not pass, so no skills were upgraded."}
        />
      ))}
      <Alert
        tone={result.upgradesSkills ? "success" : "info"}
        title={
          result.upgradesSkills
            ? `Passed. ${String(result.upgradedSkillIds.length)} skills are now proof-checked on your roadmap.`
            : "Not yet enough to upgrade skills. Finish the missing criteria and check again."
        }
      />
      <ProofResults result={result} owner={profile.githubUsername} />
      <Button variant="secondary" className="self-start" onClick={() => void share()}>
        <Link2 aria-hidden className="size-4" />{" "}
        {copied ? "Receipt link copied" : "Copy receipt link"}
      </Button>
    </div>
  );
}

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
