/**
 * @file Project card: a preview of what Proof Check will look for, then title, skill tags, difficulty, effort and
 * the reason it was recommended.
 * Owns: card presentation only; the whole card is one link to the project workspace.
 * Does not: rank projects or read progress beyond what it is given.
 * States: recommended, in progress, proof-checked (badges in the preview corner).
 * A11y: the link's name is its visible text; the preview is decorative (aria-hidden) and repeated as text below.
 */
import { Link } from "wouter";
import { CheckSquare2 } from "lucide-react";
import type { Knowledge } from "@roleready/shared/knowledge";
import type { Project } from "@roleready/shared/schemas/knowledge";
import type { ProjectProgress } from "@roleready/shared/schemas/profile";
import { cx } from "../../lib/cx.ts";
import { projectPath } from "../../app/routes.ts";

const DIFFICULTY: Record<Project["difficulty"], string> = {
  beginner: "bg-evidence",
  intermediate: "bg-signal",
  advanced: "bg-danger",
};

/** Card props. */
export interface ProjectCardProps {
  project: Project;
  knowledge: Knowledge;
  progress: ProjectProgress | undefined;
  recommended: boolean;
  because: string | undefined;
}

/**
 * Corner badge for the card's state.
 * @param props - State.
 * @param props.recommended - Top-ranked project.
 * @param props.progress - Saved progress.
 */
function StateBadge({
  recommended,
  progress,
}: {
  recommended: boolean;
  progress: ProjectProgress | undefined;
}) {
  if (progress?.status === "proof-checked")
    return <span className="project-badge bg-evidence text-bg">Proof-checked</span>;
  if (progress?.milestonesDone.length)
    return <span className="project-badge bg-signal text-bg">In progress</span>;
  return recommended ? (
    <span className="project-badge bg-accent text-accent-ink">Recommended</span>
  ) : null;
}

/**
 * Project card.
 * @param props - Card props.
 */
export function ProjectCard({
  project,
  knowledge,
  progress,
  recommended,
  because,
}: ProjectCardProps) {
  const skills = project.skills.filter((s) => s.coverage === "primary").slice(0, 4);
  return (
    <Link href={projectPath(project.slug)} className="project-card group">
      <span className="project-preview" aria-hidden="true">
        <StateBadge recommended={recommended} progress={progress} />
        <span className="project-preview-window">
          <span className="mb-2 block text-[0.7rem] font-medium text-ink-muted">
            Proof Check looks for
          </span>
          {project.proofCriteria.slice(0, 3).map((c) => (
            <span key={c.id} className="flex items-center gap-2 truncate text-[0.78rem] text-ink">
              <CheckSquare2 className="size-3.5 shrink-0 text-evidence" />
              <span className="truncate">{c.label}</span>
            </span>
          ))}
        </span>
      </span>
      <span className="flex flex-1 flex-col gap-3 p-5">
        <span className="text-lg font-semibold tracking-tight text-ink group-hover:text-accent">
          {project.title}
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {skills.map((s) => (
            <span
              key={s.slug}
              className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink"
            >
              {knowledge.skills.get(s.slug)?.name ?? s.slug}
            </span>
          ))}
        </span>
        <span className="flex items-center gap-3 text-xs font-medium text-ink-muted">
          <span className="flex items-center gap-1.5 capitalize">
            <span className={cx("size-2.5 rounded-sm", DIFFICULTY[project.difficulty])} />
            {project.difficulty}
          </span>
          <span>about {project.hours} h</span>
          <span>{project.milestones.length} milestones</span>
        </span>
        <span className="line-clamp-2 text-sm text-ink-muted">{project.problem}</span>
        {because ? (
          <span className="mt-auto border-t border-border pt-3 text-sm text-ink">{because}</span>
        ) : null}
      </span>
    </Link>
  );
}
