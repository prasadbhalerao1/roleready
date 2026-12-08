/**
 * @file Project workspace: the brief, skills it exercises (with the student's current level), milestones with tasks
 * and acceptance criteria (sequential unlock, saved), stretch goals, and the Proof Check.
 * Owns: page composition and milestone toggling.
 * Does not: evaluate the repo (ProofCheck → API) or rank projects.
 * States: unknown project (404 page), no profile (empty state), milestones locked/unlocked/done, checked.
 * A11y: milestones are checkboxes with labels; locked ones are disabled with a visible reason; sections have headings.
 */
import { useParams } from "wouter";
import type { Project } from "@roleready/shared/schemas/knowledge";
import { Badge } from "../components/ui/Feedback.tsx";
import { StatusPill } from "../components/ui/StatusPill.tsx";
import { ProofCheck } from "../features/proof/ProofCheck.tsx";
import { RequireProfile, type ProfilePageProps } from "../features/profile/RequireProfile.tsx";
import { useProfileStore } from "../store/profile-store.ts";
import { ErrorPage } from "./errors/ErrorPage.tsx";
import { cx } from "../lib/cx.ts";

/**
 * Milestone checklist.
 * @param props - Project and done milestones.
 * @param props.project - Project.
 * @param props.done - Completed milestone numbers.
 */
function Milestones({ project, done }: { project: Project; done: readonly number[] }) {
  const toggle = useProfileStore((s) => s.toggleMilestone);
  return (
    <ol className="flex flex-col gap-4">
      {project.milestones.map((m) => {
        const checked = done.includes(m.seq);
        const unlocked = m.seq === 1 || done.includes(m.seq - 1) || checked;
        return (
          <li
            key={m.seq}
            className={cx(
              "rounded-[var(--radius-card)] border border-border bg-surface p-5",
              !unlocked && "opacity-70",
            )}
          >
            <div className="flex items-start gap-3">
              <input
                id={`${project.slug}-m${String(m.seq)}`}
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-[var(--evidence)]"
                checked={checked}
                disabled={!unlocked}
                aria-describedby={`${project.slug}-m${String(m.seq)}-d`}
                onChange={() => {
                  toggle(project.slug, m.seq);
                }}
              />
              <div>
                <label
                  htmlFor={`${project.slug}-m${String(m.seq)}`}
                  className={unlocked ? "cursor-pointer" : "cursor-not-allowed"}
                >
                  <span className="font-mono text-xs text-ink-muted">Milestone {m.seq}</span>
                  <span className="block font-semibold text-ink">{m.title}</span>
                </label>
                <p id={`${project.slug}-m${String(m.seq)}-d`} className="text-sm text-ink-muted">
                  {unlocked ? m.description : `Unlocks after milestone ${String(m.seq - 1)}.`}
                </p>
              </div>
            </div>
            {unlocked ? (
              <div className="mt-3 grid gap-4 pl-8 md:grid-cols-2">
                <div>
                  <h4 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                    Tasks
                  </h4>
                  <ul className="mt-1 list-disc pl-5 text-sm text-ink marker:text-ink-muted">
                    {m.tasks.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                    Acceptance criteria
                  </h4>
                  <ul className="mt-1 list-disc pl-5 text-sm text-ink marker:text-ink-muted">
                    {m.acceptanceCriteria.map((a) => (
                      <li key={a.criterion}>
                        {a.criterion}{" "}
                        <span className="text-ink-muted">({a.verification.replace("-", " ")})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Workspace content.
 * @param props - Profile page props plus project.
 * @param props.project - Project.
 */
function Workspace({ profile, view, knowledge, project }: ProfilePageProps & { project: Project }) {
  const progress = profile.projects[project.slug];
  const levelOf = (id: string) =>
    view.roadmap.find((i) => i.skillId === id)?.level ?? "not-observed";
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <p className="eyebrow">
          Project · {project.type} · {project.difficulty} · about {project.hours} h
        </p>
        <h1 className="text-[clamp(2rem,3vw+1rem,3rem)] leading-tight font-semibold tracking-tight text-ink">
          {project.title}
        </h1>
        <p className="max-w-3xl text-lg text-ink">{project.problem}</p>
        <p className="max-w-3xl text-ink-muted">
          <strong className="text-ink">Outcome:</strong> {project.outcome}
        </p>
        <p className="max-w-3xl text-ink-muted">
          <strong className="text-ink">Scope:</strong> {project.scope}
        </p>
        <p className="font-mono text-sm text-ink-muted">{project.techSummary}</p>
      </header>
      <section aria-labelledby="skills-title">
        <h2 id="skills-title" className="card-title">
          Skills it exercises
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {project.skills.map((s) => (
            <li
              key={s.slug}
              className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pr-1 pl-3 text-sm"
            >
              <span className="text-ink">{knowledge.skills.get(s.slug)?.name ?? s.slug}</span>
              {s.coverage === "primary" ? <Badge tone="ai">core</Badge> : null}
              <StatusPill status={levelOf(s.slug)} size="sm" />
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="milestones-title">
        <h2 id="milestones-title" className="card-title">
          Milestones
        </h2>
        <p className="mt-1 mb-4 text-sm text-ink-muted">
          {progress?.milestonesDone.length ?? 0} of {project.milestones.length} done. Progress saves
          in this browser.
        </p>
        <Milestones project={project} done={progress?.milestonesDone ?? []} />
      </section>
      {project.stretchGoals.length ? (
        <section aria-labelledby="stretch-title">
          <h2 id="stretch-title" className="card-title">
            Stretch goals
          </h2>
          <ul className="mt-2 list-disc pl-5 text-ink marker:text-ink-muted">
            {project.stretchGoals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="proof-title" className="card-block">
        <h2 id="proof-title" className="card-title">
          Proof Check
        </h2>
        <p className="mt-1 mb-5 max-w-2xl text-sm text-ink-muted">
          We read your public repo (never run it) and look for each criterion:{" "}
          {project.proofCriteria.map((c) => c.label).join("; ")}. At least 70% found overall and at
          least half of project criteria, on your own non-fork repo, upgrades the skills to
          proof-checked.
        </p>
        {/* Keyed so form state and results never carry over when the route switches projects. */}
        <ProofCheck key={project.slug} project={project} profile={profile} />
      </section>
    </div>
  );
}

/** Project workspace page. */
export default function ProjectWorkspace() {
  const { projectId } = useParams<{ projectId: string }>();
  return (
    <RequireProfile title="Project">
      {(props) => {
        const project = props.knowledge.projects.get(projectId);
        return project ? (
          <Workspace {...props} project={project} />
        ) : (
          <ErrorPage kind="not-found" />
        );
      }}
    </RequireProfile>
  );
}
