/**
 * @file Interactive evidence ladder: a 6-step slider that shows what each level means and an example citation.
 * Owns: the slider state and the per-level explanation copy.
 * Does not: compute levels (the copy mirrors shared/constants/evidence.ts order).
 * States: one per level; the example chip cross-fades (200 ms) on change.
 * A11y: native <input type="range"> (arrow keys, Home/End, screen-reader value text) with visible tick labels.
 */
import { useId, useState } from "react";
import { EVIDENCE_LEVELS, type EvidenceLevel } from "@roleready/shared/constants/evidence";
import { StatusPill } from "../../components/ui/StatusPill.tsx";

const LEVEL_COPY: Record<EvidenceLevel, { means: string; example: string }> = {
  "not-observed": {
    means: "Nothing in your repos or resume points to this skill yet.",
    example: "no signal",
  },
  claimed: {
    means: "Your resume or you say so. A claim is a starting point, not proof.",
    example: 'resume · "Redis"',
  },
  dependency: {
    means: "A library is installed. It shows exposure, not that you built anything with it.",
    example: "shop-api / package.json · redis.dependency",
  },
  implementation: {
    means: "Code that uses the skill exists in a file we can link to.",
    example: "shop-api / src/cache.ts · redis.client-usage",
  },
  tested: {
    means: "There are tests around it, so it was built to work, not just to compile.",
    example: "shop-api / tests/cache.test.ts · testing.unit",
  },
  "proof-checked": {
    means: "A recommended project repo passed its acceptance checks.",
    example: "rate-limiter · 7 of 8 criteria found",
  },
};

const LABEL: Record<EvidenceLevel, string> = {
  "not-observed": "Not found yet",
  claimed: "Mentioned only",
  dependency: "Library installed",
  implementation: "Built in code",
  tested: "Built and tested",
  "proof-checked": "Project checked",
};

/** The ladder slider. */
export function EvidenceLadder() {
  const id = useId();
  const [index, setIndex] = useState(3);
  const level = EVIDENCE_LEVELS[index] ?? "implementation";
  const copy = LEVEL_COPY[level];
  return (
    <div className="grid gap-8 md:grid-cols-[1.1fr_1fr] md:items-center">
      <div>
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          Slide through the evidence ladder
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={EVIDENCE_LEVELS.length - 1}
          step={1}
          value={index}
          aria-valuetext={LABEL[level]}
          onChange={(e) => {
            setIndex(Number(e.target.value));
          }}
          className="ladder-range mt-4 w-full"
        />
        <ol
          className="mt-2 grid grid-cols-6 gap-1 text-[0.7rem] leading-tight text-ink-muted"
          aria-hidden="true"
        >
          {EVIDENCE_LEVELS.map((l, i) => (
            <li key={l} className={i === index ? "font-semibold text-ink" : undefined}>
              {LABEL[l]}
            </li>
          ))}
        </ol>
      </div>
      <div
        key={level}
        className="animate-[rr-fade_200ms_ease-out] rounded-[var(--radius-card)] border border-border bg-surface p-5"
      >
        <StatusPill status={level} />
        <p className="mt-3 text-ink">{copy.means}</p>
        <code className="mt-3 inline-block rounded-md bg-surface-2 px-2 py-0.5 font-mono text-[0.78rem] break-all text-ink">
          {copy.example}
        </code>
      </div>
    </div>
  );
}
