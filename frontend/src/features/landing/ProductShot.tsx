/**
 * @file Landing product shot: a full-width window showing the real product layout - the live evidence demo on the
 * left and a skill detail panel (evidence, caveat, reason, next step) on the right.
 * Owns: the static detail-panel illustration (example data, clearly an example) around HeroEvidenceDemo.
 * Does not: use the visitor's data or call the API.
 * A11y: the illustration is aria-hidden with a one-sentence text description; the demo's pause control stays usable.
 */
import { Check, ExternalLink } from "lucide-react";
import { StatusPill } from "../../components/ui/StatusPill.tsx";
import { HeroEvidenceDemo } from "./HeroEvidenceDemo.tsx";

/** Example skill panel, mirroring the real SkillPanel layout. */
function PanelExample() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4 p-5 sm:p-6">
      <div>
        <p className="text-xs text-ink-muted">Skill</p>
        <p className="text-xl font-semibold tracking-tight text-ink">Redis and caching</p>
        <div className="mt-2 flex gap-1.5">
          <StatusPill status="implementation" size="sm" />
          <span className="inline-flex items-center rounded-full border border-signal/40 px-2 py-px text-xs font-medium text-signal">
            High priority
          </span>
        </div>
      </div>
      <div className="rounded-[var(--radius-control)] border border-border p-3">
        <code className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 font-mono text-[0.72rem] text-ink">
          shop-api / src/cache.ts · redis.client-usage <ExternalLink className="size-3" />
        </code>
        <p className="mt-2 text-sm text-ink">Redis client created and used for reads and writes.</p>
        <p className="mt-1 text-xs text-ink-muted">
          <span className="font-semibold">Does not prove:</span> cache invalidation or eviction
          policy.
        </p>
      </div>
      <div className="text-sm">
        <p className="text-xs text-ink-muted">Why it is ranked here</p>
        <ul className="mt-1 flex flex-col gap-1 text-ink">
          <li className="flex gap-2">
            <Check className="mt-0.5 size-3.5 shrink-0 text-evidence" /> Core for Backend Developer
          </li>
          <li className="flex gap-2">
            <Check className="mt-0.5 size-3.5 shrink-0 text-evidence" /> Your job description asks
            for it
          </li>
        </ul>
      </div>
      <p className="rounded-[var(--radius-control)] bg-ink px-3 py-2 text-sm font-medium text-bg">
        Next: build the API rate limiter →
      </p>
    </div>
  );
}

/** Full-width product window. */
export function ProductShot() {
  return (
    <div className="app-window">
      <div className="app-window-bar" aria-hidden="true">
        <span className="app-window-dot" />
        <span className="app-window-dot" />
        <span className="app-window-dot" />
        <span className="ml-3 truncate rounded-md border border-border bg-surface px-2.5 py-0.5 text-xs text-ink-muted">
          roleready · dashboard · Backend Developer
        </span>
      </div>
      <p className="sr-only">
        Example of the RoleReady dashboard: files from a repository become evidence for role skills,
        and each skill opens to its files, caveats and the next step.
      </p>
      <div className="grid md:grid-cols-[1.2fr_1fr]">
        <div className="border-border md:border-r">
          <HeroEvidenceDemo />
        </div>
        <PanelExample />
      </div>
    </div>
  );
}
