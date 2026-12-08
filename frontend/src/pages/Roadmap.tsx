/**
 * @file Roadmap: a scrollable map (phases on a spine, skills branching left and right), the phases as a list, and a
 * week-by-week plan at the student's study pace. Every row opens the skill panel with its evidence and reasons.
 * Owns: page composition, the active tab and the selected skill.
 * Does not: order or schedule skills (shared roadmap/topo-sort and schedule do) or render rows (features/roadmap does).
 * States: no profile (empty state), all done, mixed statuses; locked rows say what blocks them.
 * A11y: Radix Tabs (arrow keys); map nodes are buttons; each phase list has a heading; status is icon + text.
 */
import { useState } from "react";
import { Tabs } from "../components/ui/Overlay.tsx";
import { SkillDrawer } from "../features/evidence/SkillDrawer.tsx";
import { RequireProfile, type ProfilePageProps } from "../features/profile/RequireProfile.tsx";
import { nextSkill } from "../features/profile/derive.ts";
import { RoadmapMap } from "../features/roadmap/RoadmapMap.tsx";
import { RoadmapLegend } from "../features/roadmap/RoadmapLegend.tsx";
import { PhaseSpine, rowContext, WeeklyPlan } from "../features/roadmap/RoadmapLists.tsx";

/**
 * Roadmap content.
 * @param props - Profile, view and knowledge.
 */
function RoadmapContent({ profile, view, knowledge }: ProfilePageProps) {
  const [tab, setTab] = useState("map");
  const allItems = view.phases.flatMap((p) => p.items);
  const next = nextSkill(view.roadmap, knowledge.skills);
  const [skillId, setSkillId] = useState<string | null>(null);
  const ctx = rowContext(view.schedule, knowledge, setSkillId);
  const items = [
    {
      value: "map",
      label: "Map",
      content: (
        <div className="flex flex-col gap-6">
          <RoadmapLegend
            done={allItems.filter((i) => i.status === "done").length}
            total={allItems.length}
            next={next ? { id: next.skillId, name: next.name } : null}
            onOpen={setSkillId}
          />
          <RoadmapMap phases={view.phases} nextId={next?.skillId} onOpen={setSkillId} />
        </div>
      ),
    },
    { value: "phases", label: "Phases", content: <PhaseSpine phases={view.phases} ctx={ctx} /> },
    {
      value: "weeks",
      label: "Weekly plan",
      content: (
        <WeeklyPlan
          roadmap={view.roadmap}
          schedule={view.schedule}
          weeklyHours={profile.weeklyHours}
          ctx={ctx}
        />
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="eyebrow">Roadmap · {view.role.name}</p>
        <h1 className="mt-1 text-[clamp(2rem,3vw+1rem,3rem)] leading-tight font-semibold tracking-tight text-ink">
          What to learn, in an order that works.
        </h1>
        <p className="mt-2 max-w-2xl text-ink-muted">
          Ordered by prerequisites, then by priority (role importance × job description emphasis ×
          how far you are). Open any skill to see exactly why.
        </p>
      </header>
      <Tabs label="Roadmap views" value={tab} onValueChange={setTab} items={items} />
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

/** Roadmap page. */
export default function Roadmap() {
  return (
    <RequireProfile title="Roadmap">{(props) => <RoadmapContent {...props} />}</RequireProfile>
  );
}
