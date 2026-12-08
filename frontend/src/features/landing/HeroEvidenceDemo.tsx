/**
 * @file Hero "live evidence" demo: files light up one by one, a line draws to a skill, and the skill's status flips.
 * Owns: the demo loop (one step every 1.4 s), pausing on hover, focus, off-screen and via a visible control.
 * Does not: use real user data (it illustrates the method with a fixed example).
 * States: playing, paused (button shows "Play"); under reduced motion the final state shows with no loop.
 * A11y: the visual is aria-hidden; a sentence describes it for screen readers; the pause control is a real button.
 */
import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { StatusPill, type PillStatus } from "../../components/ui/StatusPill.tsx";
import { cx } from "../../lib/cx.ts";
import { useDemoLoop } from "./use-demo-loop.ts";

const STEPS: { file: string; skill: string; level: PillStatus }[] = [
  { file: "package.json", skill: "REST APIs", level: "dependency" },
  { file: "prisma/schema.prisma", skill: "SQL databases", level: "implementation" },
  { file: "tests/orders.test.ts", skill: "Automated testing", level: "tested" },
  { file: ".github/workflows/ci.yml", skill: "CI/CD", level: "implementation" },
];
/** One step per 1.4 s: each step's motion (120 + 280 + 200 ms) finishes well inside it. */
const STEP_MS = 1400;

/** Whether the user asked for reduced motion. */
function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Animated demo of files turning into evidence. */
export function HeroEvidenceDemo() {
  const reduced = prefersReducedMotion();
  const [paused, setPaused] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const step = useDemoLoop({
    root,
    steps: STEPS.length,
    intervalMs: STEP_MS,
    enabled: !reduced,
    paused,
  });

  return (
    <div className="app-window">
      <div className="app-window-bar" aria-hidden="true">
        <span className="app-window-dot" />
        <span className="app-window-dot" />
        <span className="app-window-dot" />
        <span className="ml-3 truncate rounded-md border border-border bg-surface px-2.5 py-0.5 text-xs text-ink-muted">
          roleready · evidence map
        </span>
      </div>
      <div ref={root} className="hero-demo">
        <p className="sr-only">
          Example: package.json, a Prisma schema, a test file and a CI workflow each become cited
          evidence for a backend skill.
        </p>
        <div aria-hidden="true" className="flex flex-col gap-2.5">
          <div className="mb-2 flex items-center justify-between text-[0.8rem] font-medium text-ink-muted">
            <span>In your repo</span>
            <span>Becomes evidence for</span>
          </div>
          {STEPS.map((item, index) => {
            const linked = index < step;
            const active = index === step - 1;
            return (
              <div
                key={item.file}
                className="grid grid-cols-[minmax(0,1fr)_2.5rem_auto] items-center gap-2"
                data-linked={linked}
              >
                <code
                  className={cx(
                    "demo-file",
                    active && "demo-file-active",
                    linked && "demo-file-linked",
                  )}
                >
                  {item.file}
                </code>
                <svg viewBox="0 0 40 8" className="h-2 w-10 overflow-visible">
                  <line
                    x1="0"
                    y1="4"
                    x2="40"
                    y2="4"
                    className={cx("demo-line", linked && "demo-line-drawn")}
                  />
                </svg>
                <span className="flex items-center gap-2 justify-self-end">
                  <span className="hidden text-sm font-medium text-ink sm:inline">
                    {item.skill}
                  </span>
                  <StatusPill status={linked ? item.level : "not-observed"} size="sm" />
                </span>
              </div>
            );
          })}
        </div>
        {reduced ? null : (
          <button
            type="button"
            onClick={() => {
              setPaused((p) => !p);
            }}
            className="icon-button absolute right-2 bottom-2 size-9"
            aria-label={paused ? "Play the evidence demo" : "Pause the evidence demo"}
          >
            {paused ? (
              <Play aria-hidden className="size-4" />
            ) : (
              <Pause aria-hidden className="size-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
