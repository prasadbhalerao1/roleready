/**
 * @file Builds the briefing request (facts only, no raw resume or code) and the local template fallback.
 * Owns: choosing strengths (strongest code evidence), top gaps (highest priority open skills) and the next step.
 * Does not: call the API.
 * Why: the AI only rephrases computed facts; the same facts drive the offline template, so both say the same thing.
 */
import { levelRank } from "@roleready/shared/constants/evidence";
import { BRIEFING_MAX_GAPS, BRIEFING_MAX_STRENGTHS } from "@roleready/shared/constants/limits";
import { templateBriefing, type Briefing } from "@roleready/shared/domain/briefing/template";
import type { Knowledge } from "@roleready/shared/knowledge";
import type { BriefingRequest } from "@roleready/shared/schemas/ai";
import { nextSkill, type DerivedProfile } from "../profile/derive.ts";

/**
 * Facts sent to /api/ai/briefing.
 * @param view - Derived profile.
 * @param weeklyHours - Study hours per week.
 * @param skills - Knowledge skills, to prefer a detectable next skill.
 * @returns Briefing request.
 */
export function briefingRequest(
  view: DerivedProfile,
  weeklyHours: number,
  skills?: Knowledge["skills"],
): BriefingRequest {
  const strengths = view.roadmap
    .flatMap((item) => {
      const top = view.evidence.get(item.skillId)?.items[0];
      return top && levelRank(top.level) >= levelRank("dependency")
        ? [{ skillId: item.skillId, level: top.level, evidenceId: top.id }]
        : [];
    })
    .sort((a, b) => levelRank(b.level) - levelRank(a.level))
    .slice(0, BRIEFING_MAX_STRENGTHS);
  const topGaps = view.roadmap
    .filter((i) => i.status !== "done")
    .sort((a, b) => b.priority - a.priority)
    .slice(0, BRIEFING_MAX_GAPS)
    .map((i) => ({
      skillId: i.skillId,
      band: i.band,
      reasons: i.reasons.slice(0, 4).map((r) => r.slice(0, 160)),
    }));
  const next = skills
    ? nextSkill(view.roadmap, skills)
    : view.roadmap.find((i) => i.status === "next");
  const project = view.projects[0];
  return {
    roleId: view.role.slug,
    weeklyHours,
    topGaps,
    strengths,
    ...(next ? { nextSkillId: next.skillId } : {}),
    ...(project ? { recommendedProjectId: project.projectId } : {}),
  };
}

/**
 * Same facts rendered by the deterministic template (used offline or when the API fails).
 * @param request - Briefing request.
 * @param view - Derived profile.
 * @param knowledge - Knowledge base for names.
 * @returns Template briefing.
 */
export function localBriefing(
  request: BriefingRequest,
  view: DerivedProfile,
  knowledge: Knowledge,
): Briefing {
  const name = (id: string) => knowledge.skills.get(id)?.name ?? id;
  const project = request.recommendedProjectId
    ? knowledge.projects.get(request.recommendedProjectId)
    : undefined;
  const covers = view.projects[0]?.covers ?? [];
  return templateBriefing({
    roleName: view.role.name,
    weeklyHours: request.weeklyHours,
    strengths: request.strengths.map((s) => ({
      evidenceId: s.evidenceId,
      skillName: name(s.skillId),
      level: s.level,
    })),
    topGaps: request.topGaps.map((g) => ({
      skillName: name(g.skillId),
      band: g.band,
      reasons: g.reasons,
    })),
    nextSkill: request.nextSkillId ? name(request.nextSkillId) : null,
    recommendedProject: project ? { title: project.title, covers: covers.map(name) } : null,
  });
}
