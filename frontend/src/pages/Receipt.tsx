/**
 * @file Read-only Proof Receipt opened from a shared link (`/receipt#r=…`). Works without a profile or server call.
 * Owns: decoding and validating the fragment, and presenting the snapshot with its limits stated plainly.
 * Does not: verify anything again or claim certification; the receipt is a snapshot of what RoleReady found then.
 * States: valid receipt, invalid/tampered/oversized link (designed error with a way forward).
 * A11y: h1, criteria as a list with text status, date as <time>.
 */
import { Link } from "wouter";
import { Check, CircleDashed, X } from "lucide-react";
import { decodeReceipt } from "@roleready/shared/domain/receipt/codec";
import { buttonClass } from "../components/ui/Button.tsx";
import { useKnowledge } from "../features/profile/use-profile-view.ts";
import { ROUTES } from "../app/routes.ts";
import { ErrorPage } from "./errors/ErrorPage.tsx";

const ICON = { found: Check, partial: CircleDashed, missing: X } as const;
const TONE = { found: "text-evidence", partial: "text-signal", missing: "text-danger" } as const;

/** Receipt page. */
export default function Receipt() {
  const knowledge = useKnowledge();
  const fragment = window.location.hash.startsWith("#r=") ? window.location.hash.slice(3) : "";
  const receipt = decodeReceipt(fragment);
  if (!receipt)
    return (
      <ErrorPage kind="not-found">
        <p className="text-ink-muted">
          This receipt link is incomplete or was changed after it was shared, so it cannot be shown.
          Ask for the link again.
        </p>
      </ErrorPage>
    );
  const project = knowledge.projects.get(receipt.project);
  const role = knowledge.roles.get(receipt.role);
  const found = receipt.criteria.filter((c) => c.status === "found").length;
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6">
      <header className="receipt-head">
        <p className="eyebrow">Proof receipt</p>
        <h1 className="mt-2 text-[clamp(1.9rem,3vw+1rem,2.6rem)] leading-tight font-semibold tracking-tight text-ink">
          {project?.title ?? receipt.project}
        </h1>
        <p className="mt-2 text-ink-muted">
          <span className="font-mono">@{receipt.user}</span> · {role?.name ?? receipt.role} · repo{" "}
          <a
            href={`https://github.com/${encodeURIComponent(receipt.user)}/${encodeURIComponent(receipt.repo)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono"
          >
            {receipt.repo}
          </a>
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          Checked <time dateTime={receipt.at}>{new Date(receipt.at).toLocaleString()}</time>
        </p>
      </header>
      <p className="text-2xl font-semibold text-ink">
        {found} of {receipt.criteria.length} signals found
      </p>
      <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
        {receipt.criteria.map((c) => {
          const Icon = ICON[c.status];
          return (
            <li key={c.id} className="flex items-start gap-3 p-4">
              <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${TONE[c.status]}`} />
              <span className="text-ink">
                {c.label}
                <span className="sr-only">: {c.status}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {receipt.upgraded.length ? (
        <p className="text-ink">
          Skills upgraded to proof-checked:{" "}
          {receipt.upgraded.map((id) => knowledge.skills.get(id)?.name ?? id).join(", ")}.
        </p>
      ) : (
        <p className="text-ink-muted">This check did not reach the threshold to upgrade skills.</p>
      )}
      <p className="rounded-[var(--radius-control)] border border-border bg-surface-2 p-4 text-sm text-ink-muted">
        This receipt records which acceptance signals RoleReady found in a public repository on the
        date shown. It is not a certification or an employer endorsement, and the repository may
        have changed since. Open the repo to judge the work yourself.
      </p>
      <Link href={ROUTES.home} className={buttonClass("secondary", "md", "self-start")}>
        What is RoleReady?
      </Link>
    </article>
  );
}
