/**
 * @file Analyze page: confirm repos, optionally add a resume and JD, then run the streamed GitHub analysis.
 * Owns: page layout for each analysis state and the hand-off to the dashboard.
 * Does not: talk to the API directly (useAnalysis does) or compute evidence (shared engine does, after save).
 * States: no username (start form), loading repos (skeleton), pick, running (stage checklist), error (designed,
 * with cause-specific actions), empty account.
 * A11y: h1 names the account; every state has a heading or status; Cancel and Retry are always keyboard reachable.
 */
import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { catalog } from "@roleready/shared/knowledge";
import { GITHUB_LOGIN_PATTERN } from "@roleready/shared/constants/limits";
import { Button } from "../components/ui/Button.tsx";
import { Alert, EmptyState, Skeleton } from "../components/ui/Feedback.tsx";
import { WaitNote } from "../features/analysis/WaitNote.tsx";
import { AnalysisProgress } from "../features/analysis/AnalysisProgress.tsx";
import { RepoPicker } from "../features/analysis/RepoPicker.tsx";
import { SourcesPanel } from "../features/analysis/SourcesPanel.tsx";
import { useAnalysis, type AnalysisState } from "../features/analysis/use-analysis.ts";
import { DEFAULT_ROLE, StartForm } from "../features/landing/StartForm.tsx";
import { useKnowledge } from "../features/profile/use-profile-view.ts";
import { structureResume } from "../features/resume/structure-resume.ts";
import { useDraftStore } from "../store/draft-store.ts";
import { ROUTES } from "../app/routes.ts";

/**
 * Error panel with actions that fit the cause.
 * @param props - Error state and retry.
 * @param props.state - Error state.
 * @param props.onRetry - Retries loading.
 */
function AnalysisError({
  state,
  onRetry,
}: {
  state: Extract<AnalysisState, { phase: "error" }>;
  onRetry: () => void;
}) {
  const notFound =
    state.code === "GITHUB_USER_NOT_FOUND" || state.code === "GITHUB_ORG_NOT_SUPPORTED";
  const wait = state.retryAfterSeconds
    ? ` You can try again in about ${String(Math.max(1, Math.ceil(state.retryAfterSeconds / 60)))} min.`
    : "";
  return (
    <div className="flex flex-col gap-6">
      <Alert
        tone="danger"
        title={state.message}
        action={notFound ? undefined : <Button onClick={onRetry}>Try again</Button>}
      >
        {notFound
          ? "Check the spelling, or try another username."
          : `Nothing was saved, so you can retry safely.${wait}`}
      </Alert>
      <StartForm idPrefix="retry" />
    </div>
  );
}

/**
 * Analysis flow for a validated username and role.
 * @param props - Inputs.
 * @param props.username - GitHub login.
 * @param props.roleId - Role slug.
 */
function AnalysisFlow({ username, roleId }: { username: string; roleId: string }) {
  const [, navigate] = useLocation();
  const knowledge = useKnowledge();
  // Sources attached on the landing composer arrive once through the in-memory draft store.
  // Read (not consume) during render: React may discard a render (Suspense, StrictMode) and run initializers again.
  // The draft is cleared only once the page has mounted.
  const [draft] = useState(() => {
    const { resumeText, jdText } = useDraftStore.getState();
    return { resumeText, jdText };
  });
  useEffect(() => {
    useDraftStore.getState().take();
  }, []);
  const [jdText, setJdText] = useState(draft.jdText);
  const [resumeSkills, setResumeSkills] = useState<string[]>(() =>
    draft.resumeText
      ? structureResume(draft.resumeText, [...knowledge.skills.values()]).skills.map(
          (s) => s.skillId,
        )
      : [],
  );
  const { state, selected, toggle, run, cancel, retry } = useAnalysis(username, roleId, () => {
    navigate(ROUTES.dashboard);
  });
  const roleName = knowledge.roles.get(roleId)?.name ?? "your role";

  if (state.phase === "loading-repos")
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <WaitNote label={`Listing public repositories for @${username}`} />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    );
  if (state.phase === "error") return <AnalysisError state={state} onRetry={retry} />;
  if (state.phase === "running")
    return <AnalysisProgress progress={state.progress} onCancel={cancel} />;
  if (!state.repos.repos.length)
    return (
      <EmptyState
        title={`@${username} has no public repositories yet`}
        description="Push a project to GitHub, or explore the demo profile to see how RoleReady works."
      />
    );

  return (
    <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
      <RepoPicker repos={state.repos} selected={selected} onToggle={toggle} />
      <div className="flex flex-col gap-8">
        <SourcesPanel
          knowledge={knowledge}
          jdText={jdText}
          onJdChange={setJdText}
          resumeSkills={resumeSkills}
          onResumeSkills={setResumeSkills}
          initialResumeText={draft.resumeText}
        />
        <div className="sticky bottom-4 flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface/95 p-4 backdrop-blur">
          <Button
            disabled={!selected.length}
            onClick={() => void run(state.repos, { resumeSkillIds: resumeSkills, jdText })}
          >
            {`Analyse ${String(selected.length)} repo${selected.length === 1 ? "" : "s"} for ${roleName}`}
          </Button>
          <p className="text-xs text-ink-muted">
            Usually 3 to 10 seconds. Code is read, never run.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Analyze page. */
export default function Analyze() {
  const params = new URLSearchParams(useSearch());
  const username = (params.get("user") ?? "").trim();
  const requestedRole = params.get("role") ?? DEFAULT_ROLE;
  const roleId = catalog.roles.some((r) => r.slug === requestedRole) ? requestedRole : DEFAULT_ROLE;
  const valid = GITHUB_LOGIN_PATTERN.test(username);
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="eyebrow">Step 1 of 2 · Choose what to analyse</p>
        <h1 className="text-[clamp(2rem,3vw+1rem,3rem)] leading-tight font-semibold tracking-tight text-ink">
          {valid ? (
            <>
              Analyse <span className="text-accent">@{username}</span>
            </>
          ) : (
            "Analyse your GitHub"
          )}
        </h1>
      </header>
      {valid ? (
        <AnalysisFlow key={`${username}:${roleId}`} username={username} roleId={roleId} />
      ) : (
        <StartForm idPrefix="analyze" />
      )}
    </div>
  );
}
