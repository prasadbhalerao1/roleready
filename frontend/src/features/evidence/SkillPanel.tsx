/**
 * @file Skill detail panel: why the role needs it, every piece of evidence with its file, rule and caveat, why it is
 * ranked where it is, what blocks it, three concrete tasks and curated resources.
 * Owns: presenting one skill's full reasoning so the student can inspect (and challenge) the assessment.
 * Does not: change levels itself; the two actions write overrides that the shared engine treats as claims.
 * States: evidence present / none ("not established" explained), undetectable skill, in-progress, claimed by student.
 * A11y: rendered inside Drawer (focus trap, Escape, focus return); headings per section; links name their destination.
 */
import { ExternalLink } from "lucide-react";
import type { Knowledge } from "@roleready/shared/knowledge";
import type { DerivedProfile } from "../profile/derive.ts";
import type { Profile } from "@roleready/shared/schemas/profile";
import type { Evidence } from "@roleready/shared/schemas/evidence";
import type { Resource } from "@roleready/shared/schemas/knowledge";
import { Badge } from "../../components/ui/Feedback.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { EvidenceChip } from "../../components/ui/EvidenceChip.tsx";
import { StatusPill } from "../../components/ui/StatusPill.tsx";
import { useProfileStore } from "../../store/profile-store.ts";
import type { PriorityBand } from "@roleready/shared/schemas/ai";

/** Priority bands in words a student reads without knowing the scoring formula. */
const BAND_LABEL: Record<PriorityBand, string> = {
  critical: "Learn first",
  high: "High priority",
  medium: "Medium priority",
  later: "Can wait",
};

/** Panel props. */
export interface SkillPanelProps {
  skillId: string;
  view: DerivedProfile;
  knowledge: Knowledge;
  profile: Profile;
}

/**
 * Heading for a panel section.
 * @param props - Text.
 * @param props.children - Heading text.
 */
function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="mt-6 mb-2 text-xs font-semibold tracking-[0.08em] text-ink-muted uppercase">
      {children}
    </h3>
  );
}

/**
 * Evidence list, or an explanation of why there is none.
 * @param props - Evidence and context.
 * @param props.evidence - Merged evidence items for the skill.
 * @param props.owner - GitHub login for file links.
 * @param props.detectable - Whether code can show this skill at all.
 */
function EvidenceList({
  evidence,
  owner,
  detectable,
}: {
  evidence: Evidence[];
  owner: string | undefined;
  detectable: boolean;
}) {
  if (!evidence.length)
    return (
      <p className="text-ink-muted">
        {detectable
          ? "Not established. None of the analysed repositories, your resume or a Proof Check shows this skill yet."
          : "Code cannot show this skill directly, so it is never marked from repositories. Use the tasks below and mark it yourself."}
      </p>
    );
  return (
    <ul className="flex flex-col gap-3">
      {evidence.map((e) => (
        <li key={e.id} className="rounded-[var(--radius-control)] border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={e.level} size="sm" />
            <EvidenceChip
              owner={e.source === "github" ? owner : undefined}
              repo={e.repo}
              path={e.path}
              line={e.line}
              ruleId={e.ruleId}
            />
          </div>
          <p className="mt-2 text-ink">{e.detail}</p>
          {e.caveat ? (
            <p className="mt-1 text-sm text-ink-muted">
              <span className="font-semibold">Does not prove: </span>
              {e.caveat}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * Curated free resources for a skill.
 * @param props - Resources.
 * @param props.resources - Resources to list.
 */
function ResourceList({ resources }: { resources: Resource[] }) {
  if (!resources.length) return null;
  return (
    <>
      <SectionTitle>Free resources</SectionTitle>
      <ul className="flex flex-col gap-2">
        {resources.map((r) => (
          <li key={r.slug}>
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-start gap-1.5 font-medium"
            >
              {r.title}
              <ExternalLink
                aria-hidden
                className="mt-1 size-3.5 shrink-0 transition-transform duration-[120ms] group-hover:translate-x-0.5"
              />
              <span className="sr-only">(opens {r.provider} in a new tab)</span>
            </a>
            <span className="block text-sm text-ink-muted">
              {r.provider} · {r.type} · {r.costStatus === "free" ? "free" : "free to audit"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * The two self-report actions (both are claims, never evidence).
 * @param props - Skill and current override.
 * @param props.skillId - Skill slug.
 * @param props.override - Current override.
 */
function SkillActions({
  skillId,
  override,
}: {
  skillId: string;
  override: "in-progress" | "known" | undefined;
}) {
  const setOverride = useProfileStore((s) => s.setSkillOverride);
  return (
    <>
      <div className="mt-8 flex flex-wrap gap-2 border-t border-border pt-5">
        <Button
          variant={override === "in-progress" ? "primary" : "secondary"}
          size="sm"
          aria-pressed={override === "in-progress"}
          onClick={() => {
            setOverride(skillId, override === "in-progress" ? null : "in-progress");
          }}
        >
          {override === "in-progress" ? "Learning this" : "Mark as learning"}
        </Button>
        <Button
          variant={override === "known" ? "primary" : "secondary"}
          size="sm"
          aria-pressed={override === "known"}
          onClick={() => {
            setOverride(skillId, override === "known" ? null : "known");
          }}
        >
          {override === "known" ? "Claimed by you" : "I know this"}
        </Button>
      </div>
      <p className="mt-2 text-xs text-ink-muted">
        "I know this" records a claim. It never counts as code evidence.
      </p>
    </>
  );
}

/**
 * Skill detail content.
 * @param props - Panel props.
 */
export function SkillPanel({ skillId, view, knowledge, profile }: SkillPanelProps) {
  const skill = knowledge.skills.get(skillId);
  const item = view.roadmap.find((i) => i.skillId === skillId);
  if (!skill || !item)
    return <p className="text-ink-muted">This skill is not part of the selected role.</p>;
  const requirement = view.role.requirements.find((r) => r.skillSlug === skillId);
  const resources = skill.resourceSlugs.flatMap((slug) => knowledge.resources.get(slug) ?? []);
  return (
    <div className="text-[0.95rem]">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill status={item.level} />
        <Badge tone={item.band}>{BAND_LABEL[item.band]}</Badge>
        {requirement ? <Badge>{requirement.tier}</Badge> : null}
      </div>
      <p className="mt-3 text-ink">{skill.description}</p>
      {requirement ? <p className="mt-2 text-ink-muted">{requirement.why}</p> : null}
      <SectionTitle>Evidence</SectionTitle>
      <EvidenceList
        evidence={view.evidence.get(skillId)?.items ?? []}
        owner={profile.analysis?.username}
        detectable={skill.detectable}
      />
      <SectionTitle>Why it is ranked here</SectionTitle>
      <ul className="list-disc pl-5 text-ink marker:text-ink-muted">
        {item.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      {item.blockedBy.length ? (
        <p className="mt-2 text-sm text-ink-muted">
          Learn first: {item.blockedBy.map((id) => knowledge.skills.get(id)?.name ?? id).join(", ")}
        </p>
      ) : null}
      <SectionTitle>Do this next</SectionTitle>
      <ol className="list-decimal pl-5 text-ink marker:text-ink-muted">
        {skill.tasks.map((task) => (
          <li key={task} className="mb-1">
            {task}
          </li>
        ))}
      </ol>
      <ResourceList resources={resources} />
      <SkillActions skillId={skillId} override={profile.skillOverrides[skillId]} />
    </div>
  );
}
