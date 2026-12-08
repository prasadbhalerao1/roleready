/**
 * @file Projects: industry-style briefs for the role, ranked by how many high-priority open skills each exercises.
 * Owns: the ranked list, the "recommended" marker and per-project progress badges.
 * Does not: rank (shared recommend/rankProjects does) or hide the reason for a rank.
 * States: no profile (empty state); each card shows not started / in progress (milestones) / proof-checked.
 * A11y: whole card is one link whose name is its visible text (title, badges, reason), so voice control matches.
 */
import { RequireProfile, type ProfilePageProps } from "../features/profile/RequireProfile.tsx";
import { ProjectCard } from "../features/projects/ProjectCard.tsx";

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
        <h1 className="mt-1 text-[clamp(2rem,3vw+1rem,3rem)] leading-tight font-semibold tracking-tight text-ink">
          Build something an interviewer can open.
        </h1>
        <p className="mt-2 max-w-2xl text-ink-muted">
          Each brief has milestones, acceptance criteria and a Proof Check. Ranked by how many of
          your highest-priority open skills it exercises.
        </p>
      </header>
      <ol className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {ranked.map((id, index) => {
          const project = knowledge.projects.get(id);
          if (!project) return null;
          const rec = view.projects.find((r) => r.projectId === id);
          return (
            <li key={id}>
              <ProjectCard
                project={project}
                knowledge={knowledge}
                progress={profile.projects[id]}
                recommended={index === 0 && rec !== undefined}
                because={rec?.because}
              />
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
