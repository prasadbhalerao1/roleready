/**
 * @file Dashboard building blocks: next action, evidence counts by level, top gaps with reasons, recommended project.
 * Owns: presentation of derived facts; every number shown is a count from the shared engine, never a percentage.
 * Does not: compute priorities or levels.
 * States: each card has an empty variant with a next step.
 * A11y: cards are sections with headings; counts are text; skill rows are buttons that open the skill panel.
 */
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { EVIDENCE_LEVELS } from "@roleready/shared/constants/evidence";
import type { Knowledge } from "@roleready/shared/knowledge";
import { Badge } from "../../components/ui/Feedback.tsx";
import { buttonClass } from "../../components/ui/Button.tsx";
import { StatusPill } from "../../components/ui/StatusPill.tsx";
import { projectPath, ROUTES } from "../../app/routes.ts";
import type { DerivedProfile } from "../profile/derive.ts";

/** Shared card props. */
interface CardProps {
  view: DerivedProfile;
  knowledge: Knowledge;
  onOpenSkill: (skillId: string) => void;
}

/**
 * Full-width "what to do next" card.
 * @param props - Card props.
 */
export function NextActionCard({ view, knowledge, onOpenSkill }: CardProps) {
  const next =
    view.roadmap.find((i) => i.status === "next") ??
    view.roadmap.find((i) => i.status === "in-progress");
  const project = view.projects[0] ? knowledge.projects.get(view.projects[0].projectId) : undefined;
  return (
    <section aria-labelledby="next-title" className="next-card">
      <p className="eyebrow text-accent-ink/80">Next action</p>
      <h2
        id="next-title"
        className="mt-2 font-display text-[clamp(1.5rem,2vw+1rem,2.1rem)] leading-tight font-semibold"
      >
        {next ? `Learn ${next.name}` : "Every role skill shows evidence. Prove it with a project."}
      </h2>
      <p className="mt-2 max-w-2xl text-accent-ink/85">
        {next
          ? next.reasons[0]
          : "A passed Proof Check turns code signals into proof-checked evidence."}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {next ? (
          <button
            type="button"
            onClick={() => {
              onOpenSkill(next.skillId);
            }}
            className={buttonClass("secondary", "md", "border-transparent")}
          >
            See why and how <ArrowRight aria-hidden className="size-4" />
          </button>
        ) : null}
        {project ? (
          <Link
            href={projectPath(project.slug)}
            className={buttonClass("ghost", "md", "text-accent-ink hover:bg-white/10")}
          >
            Project: {project.title}
          </Link>
        ) : null}
      </div>
    </section>
  );
}

const LEVEL_NOTE: Record<(typeof EVIDENCE_LEVELS)[number], string> = {
  "proof-checked": "passed a Proof Check",
  tested: "built and tested",
  implementation: "built in code",
  dependency: "library used",
  claimed: "claimed only",
  "not-observed": "not shown yet",
};

/**
 * Counts of role skills per evidence level.
 * @param props - Card props.
 */
export function EvidenceSummary({ view }: Pick<CardProps, "view">) {
  const levels = [...EVIDENCE_LEVELS].reverse();
  return (
    <section aria-labelledby="summary-title" className="card-block">
      <h2 id="summary-title" className="card-title">
        Signals found
      </h2>
      <p className="text-sm text-ink-muted">
        {view.roadmap.length} skills in the {view.role.name} role
      </p>
      <ul className="mt-4 flex flex-col gap-2.5">
        {levels.map((level) => (
          <li key={level} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <StatusPill status={level} size="sm" />
              <span className="hidden text-xs text-ink-muted sm:inline">{LEVEL_NOTE[level]}</span>
            </span>
            <span className="font-mono text-lg font-semibold text-ink tabular-nums">
              {view.counts[level]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Highest-priority open skills with the first reason.
 * @param props - Card props.
 */
export function TopGaps({ view, onOpenSkill }: CardProps) {
  const gaps = view.roadmap
    .filter((i) => i.status !== "done")
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 5);
  return (
    <section aria-labelledby="gaps-title" className="card-block">
      <h2 id="gaps-title" className="card-title">
        Top gaps
      </h2>
      {gaps.length ? (
        <ol className="mt-3 flex flex-col divide-y divide-border">
          {gaps.map((gap) => (
            <li key={gap.skillId}>
              <button
                type="button"
                onClick={() => {
                  onOpenSkill(gap.skillId);
                }}
                className="row-button"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink">{gap.name}</span>
                  <Badge tone={gap.band}>{gap.band}</Badge>
                </span>
                <span className="mt-0.5 line-clamp-2 text-sm text-ink-muted">{gap.reasons[0]}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-ink-muted">No open gaps for this role.</p>
      )}
      <Link
        href={ROUTES.roadmap}
        className="mt-3 inline-flex items-center gap-1 text-sm font-semibold"
      >
        Full roadmap <ArrowRight aria-hidden className="size-3.5" />
      </Link>
    </section>
  );
}

/**
 * Top-ranked project with the reason it was chosen.
 * @param props - Card props.
 */
export function RecommendedProject({ view, knowledge }: Omit<CardProps, "onOpenSkill">) {
  const top = view.projects[0];
  const project = top ? knowledge.projects.get(top.projectId) : undefined;
  return (
    <section aria-labelledby="project-title" className="card-block">
      <h2 id="project-title" className="card-title">
        Recommended project
      </h2>
      {top && project ? (
        <>
          <p className="mt-3 font-display text-xl font-semibold text-ink">{project.title}</p>
          <p className="mt-1 text-sm text-ink-muted">
            {project.difficulty} · about {project.hours} h · {project.milestones.length} milestones
          </p>
          <p className="mt-3 text-ink">{top.because}</p>
          <Link
            href={projectPath(project.slug)}
            className={buttonClass("primary", "sm", "mt-4 self-start")}
          >
            Open project
          </Link>
        </>
      ) : (
        <p className="mt-3 text-ink-muted">
          You have completed every project for this role. Try another role from the dashboard
          settings.
        </p>
      )}
    </section>
  );
}
