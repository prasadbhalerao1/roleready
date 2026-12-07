/**
 * @file Below-the-fold landing sections: three sources, Proof Check demo, honesty strip.
 * Owns: static explanatory content and the self-ticking proof checklist (ticks once when scrolled into view).
 * Does not: fetch anything.
 * States: proof demo idle → ticking → done; reduced motion shows the finished list immediately.
 * A11y: real lists and headings; the ticking is decorative, the final text is always in the DOM.
 */
import { useEffect, useRef, useState } from "react";
import {
  Check,
  FileCode2,
  FileText,
  GitBranch,
  Lock,
  ScanSearch,
  ShieldCheck,
  X,
} from "lucide-react";
import { cx } from "../../lib/cx.ts";

const SOURCES = [
  {
    Icon: GitBranch,
    title: "GitHub",
    verdict: "Evidence",
    body: "Manifests, file paths, tests and CI in your public repos. Every finding links to the file it came from.",
  },
  {
    Icon: FileText,
    title: "Resume",
    verdict: "Claims",
    body: "Read in your browser and never uploaded. Skills it lists count as claims until code backs them up.",
  },
  {
    Icon: ScanSearch,
    title: "Job description",
    verdict: "Requirements",
    body: "Paste any JD. Requirements are extracted with a quote from the text, so nothing is invented.",
  },
] as const;

/** Three sources, three jobs. */
export function SourcesSection() {
  return (
    <ol className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-border bg-border md:grid-cols-3">
      {SOURCES.map(({ Icon, title, verdict, body }, i) => (
        <li key={title} className="reveal-on-view flex flex-col gap-3 bg-surface p-6">
          <span className="font-mono text-xs text-ink-muted">0{i + 1}</span>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <Icon aria-hidden className="size-5 text-accent" />
            {title}
          </h3>
          <p className="text-ink-muted">{body}</p>
          <p className="mt-auto font-display text-2xl text-ink italic">{verdict}</p>
        </li>
      ))}
    </ol>
  );
}

const CRITERIA: { label: string; found: boolean }[] = [
  { label: "Token-bucket limiter implemented", found: true },
  { label: "Redis used for shared counters", found: true },
  { label: "429 with Retry-After returned", found: true },
  { label: "Load test script committed", found: false },
  { label: "Unit tests for refill maths", found: true },
  { label: "CI runs the tests", found: true },
];
const TICK_MS = 220;

/** Proof Check checklist that ticks once when it scrolls into view. */
export function ProofDemo() {
  const root = useRef<HTMLDivElement>(null);
  const reduced =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [shown, setShown] = useState(reduced ? CRITERIA.length : 0);
  useEffect(() => {
    const element = root.current;
    if (reduced || !element || typeof IntersectionObserver === "undefined") {
      setShown(CRITERIA.length);
      return;
    }
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      timer = window.setInterval(() => {
        setShown((n) => (n >= CRITERIA.length ? n : n + 1));
      }, TICK_MS);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [reduced]);
  const found = CRITERIA.filter((c) => c.found).length;
  return (
    <div
      ref={root}
      className="rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6"
    >
      <p className="font-mono text-xs text-ink-muted">
        github.com/you/rate-limiter · checked just now
      </p>
      <ul className="mt-4 flex flex-col gap-2.5">
        {CRITERIA.map((c, i) => {
          const done = i < shown;
          return (
            <li key={c.label} className="flex items-center gap-3">
              <span
                className={cx(
                  "proof-tick",
                  done && (c.found ? "proof-tick-found" : "proof-tick-missing"),
                )}
                aria-hidden="true"
              >
                {done ? (
                  c.found ? (
                    <Check className="size-3.5" />
                  ) : (
                    <X className="size-3.5" />
                  )
                ) : null}
              </span>
              <span
                className={cx(
                  "transition-colors duration-200",
                  done ? "text-ink" : "text-ink-muted",
                )}
              >
                {c.label}
              </span>
              <span className="sr-only">{c.found ? "found" : "missing"}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 border-t border-border pt-4 font-semibold text-ink">
        {found} of {CRITERIA.length} signals found
      </p>
    </div>
  );
}

const PROMISES = [
  { Icon: ShieldCheck, text: "No job-readiness scores or hiring odds." },
  { Icon: Lock, text: "Your resume is read in your browser, never uploaded." },
  { Icon: FileCode2, text: "Public repositories only, read and never run." },
] as const;

/** Honesty strip. */
export function HonestyStrip() {
  return (
    <ul className="grid gap-4 border-y border-border py-6 sm:grid-cols-3">
      {PROMISES.map(({ Icon, text }) => (
        <li key={text} className="flex items-start gap-3 text-ink">
          <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-evidence" />
          {text}
        </li>
      ))}
    </ul>
  );
}
