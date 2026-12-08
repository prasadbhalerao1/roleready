/**
 * @file Proof Check outcome: summary status, guard failure warnings, per-criterion citations, share receipt link, and
 * navigation back to the updated roadmap and dashboard.
 * Owns: rendering the ProofResult and copying the encoded receipt URL.
 * Does not: run Proof Check or store results (ProofCheck.tsx does).
 * States: passed (with roadmap/dashboard links), failed/partial, guard warnings, receipt copied.
 * A11y: status announced via role="status"; criteria in a list with sr-only status text; real buttons/links.
 */
import { useState } from "react";
import { Link } from "wouter";
import { Check, CircleDashed, Link2, X } from "lucide-react";
import { GUARD_NOT_FORK, GUARD_OWNER } from "@roleready/shared/domain/proof/guards";
import { encodeReceipt, toReceipt } from "@roleready/shared/domain/receipt/codec";
import type { ProofResult } from "@roleready/shared/schemas/proof";
import type { Profile } from "@roleready/shared/schemas/profile";
import { Button, buttonClass } from "../../components/ui/Button.tsx";
import { Alert } from "../../components/ui/Feedback.tsx";
import { EvidenceChip } from "../../components/ui/EvidenceChip.tsx";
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
export function ProofOutcome({ result, profile }: { result: ProofResult; profile: Profile }) {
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
            : "Not yet enough to upgrade skills. Finish missing criteria (70% overall, half of project checks) and retry."
        }
      />
      <ProofResults result={result} owner={profile.githubUsername} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => void share()}>
          <Link2 aria-hidden className="size-4" />{" "}
          {copied ? "Receipt link copied" : "Copy receipt link"}
        </Button>
        {result.upgradesSkills ? (
          <Link href={ROUTES.roadmap} className={buttonClass("ghost", "md")}>
            View updated roadmap
          </Link>
        ) : null}
        {result.upgradesSkills ? (
          <Link href={ROUTES.dashboard} className={buttonClass("ghost", "md")}>
            View dashboard
          </Link>
        ) : null}
      </div>
    </div>
  );
}
