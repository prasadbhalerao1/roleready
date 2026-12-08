/**
 * @file Dashboard: next action, Evidence Map, signals by level, top gaps, recommended project, briefing and setup.
 * Owns: page composition and the selected-skill drawer state.
 * Does not: compute anything (derive.ts) or fetch GitHub data (Analyze page).
 * States: no profile (RequireProfile empty state), profile without analysis (map replaced by a prompt), full.
 * A11y: h1 names the student and role; sections in reading order; drawer returns focus to the opener.
 */
import { useState } from "react";
import { Link } from "wouter";
import { buttonClass } from "../components/ui/Button.tsx";
import { EmptyState } from "../components/ui/Feedback.tsx";
import { BriefingPanel } from "../features/briefing/BriefingPanel.tsx";
import {
  NextActionCard,
  EvidenceSummary,
  RecommendedProject,
  TopGaps,
} from "../features/dashboard/DashboardCards.tsx";
import { ProfileControls } from "../features/dashboard/ProfileControls.tsx";
import { StatStrip } from "../features/dashboard/StatStrip.tsx";
import { EvidenceMap } from "../features/evidence/EvidenceMap.tsx";
import { SkillDrawer } from "../features/evidence/SkillDrawer.tsx";
import { buildMapData } from "../features/evidence/map-data.ts";
import { RequireProfile, type ProfilePageProps } from "../features/profile/RequireProfile.tsx";
import { ROUTES } from "../app/routes.ts";

/**
 * Dashboard content for an existing profile.
 * @param props - Profile, view and knowledge.
 */
function DashboardContent({ profile, view, knowledge }: ProfilePageProps) {
  const [skillId, setSkillId] = useState<string | null>(null);
  const analysis = profile.analysis;
  const map = buildMapData(view.roadmap, view.evidence, analysis?.repos.map((r) => r.name) ?? []);
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <p className="eyebrow">Dashboard · {view.role.name}</p>
        <h1 className="text-[clamp(1.75rem,2vw+1rem,2.5rem)] leading-tight font-semibold tracking-tight text-ink">
          {profile.githubUsername ? (
            <>
              What <span className="text-accent">@{profile.githubUsername}</span>’s code proves
            </>
          ) : (
            "Your evidence profile"
          )}
        </h1>
        {analysis?.partial ? (
          <p className="text-sm text-signal">
            Partial analysis: some repositories could not be read fully. See the notes under Your
            setup.
          </p>
        ) : null}
      </header>
      <StatStrip view={view} profile={profile} onOpenSkill={setSkillId} />
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <NextActionCard view={view} knowledge={knowledge} onOpenSkill={setSkillId} />
        <RecommendedProject view={view} knowledge={knowledge} />
      </div>
      <section aria-labelledby="map-title" className="card-block">
        <h2 id="map-title" className="card-title">
          Evidence map
        </h2>
        <p className="mb-4 text-sm text-ink-muted">
          Which repositories show which {view.role.name} skills. Select a skill to see the files,
          rules and caveats.
        </p>
        {map.links.length ? (
          <EvidenceMap data={map} onSelectSkill={setSkillId} />
        ) : (
          <EmptyState
            title="No code evidence yet"
            description={
              analysis
                ? "The analysed repos did not match any rules for this role. Try other repos or another role."
                : "Analyse your GitHub to see which skills your code shows."
            }
            action={
              <Link href={ROUTES.analyze} className={buttonClass()}>
                Analyse GitHub
              </Link>
            }
          />
        )}
      </section>
      <div className="grid gap-6 md:grid-cols-2">
        <EvidenceSummary view={view} />
        <TopGaps view={view} knowledge={knowledge} onOpenSkill={setSkillId} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="card-block">
          <BriefingPanel
            view={view}
            knowledge={knowledge}
            weeklyHours={profile.weeklyHours}
            onOpenSkill={setSkillId}
          />
        </div>
        <ProfileControls profile={profile} />
      </div>
      <SkillDrawer
        skillId={skillId}
        onClose={() => {
          setSkillId(null);
        }}
        view={view}
        knowledge={knowledge}
        profile={profile}
      />
    </div>
  );
}

/** Dashboard page. */
export default function Dashboard() {
  return (
    <RequireProfile title="Dashboard">{(props) => <DashboardContent {...props} />}</RequireProfile>
  );
}
