/**
 * @file Projects: industry-style briefs for the role, ranked by how many high-priority open skills each exercises.
 * Owns: the ranked list, the "recommended" marker and per-project progress badges.
 * Does not: rank (shared recommend/rankProjects does) or hide the reason for a rank.
 * States: no profile (empty state); each card shows not started / in progress (milestones) / proof-checked.
 * A11y: whole card is one link whose name is its visible text (title, badges, reason), so voice control matches.
 */
import { Link } from "wouter";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "../components/ui/Feedback.tsx";
import { StatusPill } from "../components/ui/StatusPill.tsx";
import { RequireProfile, type ProfilePageProps } from "../features/profile/RequireProfile.tsx";
import { projectPath } from "../app/routes.ts";

/**
 * Project list for the profile's role.
 * @param props - Profile, view and knowledge.
 */
function ProjectsContent({ profile, view, knowledge }: ProfilePageProps) {
  const done = Object.entries(profile.projects)
    .filter(([, p]) => p.status === "proof-checked")
    .map(([id]) => id);
  const ranked = [...view.projects.map((r) => r.projectId), ...done];
  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="eyebrow">Projects · {view.role.name}</p>
        <h1 className="mt-1 font-display text-[clamp(2rem,3vw+1rem,3rem)] leading-tight font-semibold tracking-tight text-ink">
          Build something an interviewer can open.
        </h1>
        <p className="mt-2 max-w-2xl text-ink-muted">
          Each brief has milestones, acceptance criteria and a Proof Check. Ranked by how many of
          your highest-priority open skills it exercises.
        </p>
      </header>
      <ol className="grid gap-4 md:grid-cols-2">
        {ranked.map((id, index) => {
          const project = knowledge.projects.get(id);
          if (!project) return null;
          const progress = profile.projects[id];
          const rec = view.projects.find((r) => r.projectId === id);
          return (
            <li key={id}>
              <Link href={projectPath(id)} className="project-card group">
                <span className="flex flex-wrap items-center gap-2">
                  {index === 0 && rec ? <Badge tone="ai">Recommended</Badge> : null}
                  <Badge>{project.difficulty}</Badge>
                  <span className="text-xs text-ink-muted">about {project.hours} h</span>
                  {progress?.status === "proof-checked" ? (
                    <StatusPill status="proof-checked" size="sm" />
                  ) : progress?.milestonesDone.length ? (
                    <StatusPill status="in-progress" size="sm" />
                  ) : null}
                </span>
                <span className="mt-3 flex items-start justify-between gap-3">
                  <span className="font-display text-xl font-semibold text-ink">
                    {project.title}
                  </span>
                  <ArrowUpRight
                    aria-hidden
                    className="size-5 shrink-0 text-ink-muted transition-transform duration-[120ms] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </span>
                <span className="mt-2 line-clamp-3 text-ink-muted">{project.problem}</span>
                {rec ? <span className="mt-3 text-sm text-ink">{rec.because}</span> : null}
                <span className="mt-3 font-mono text-xs text-ink-muted">{project.techSummary}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Projects page. */
export default function Projects() {
  return (
    <RequireProfile title="Projects">{(props) => <ProjectsContent {...props} />}</RequireProfile>
  );
}
