/**
 * @file Pure profile transforms used by the profile store (one function per user action).
 * Owns: how sources, overrides, milestones and Proof Check results change a Profile.
 * Does not: persist, stamp times or touch React.
 * Why: pure functions are unit-tested directly, and the store stays a thin wiring layer.
 */
import type { JdResponse } from "@roleready/shared/schemas/ai";
import type { Profile, ProjectProgress } from "@roleready/shared/schemas/profile";
import type { ProofResult } from "@roleready/shared/schemas/proof";

const NO_PROGRESS: ProjectProgress = { status: "not-started", milestonesDone: [] };

/** Sources gathered on the Analyze page; an explicit `jd: undefined` removes a previous JD. */
export interface SourceUpdate {
  resumeSkillIds?: string[];
  selfSkillIds?: string[];
  jd?: JdResponse | undefined;
}

/**
 * Copy of a profile without its JD.
 * @param profile - Profile.
 * @returns Profile without `jd`.
 */
function withoutJd(profile: Profile): Profile {
  const copy = { ...profile };
  delete copy.jd;
  return copy;
}

/**
 * Applies resume, self-reported and JD sources.
 * @param profile - Current profile.
 * @param sources - Updates.
 * @returns Updated profile.
 */
export function applySources(profile: Profile, sources: SourceUpdate): Profile {
  const next: Profile = {
    ...profile,
    resumeSkillIds: sources.resumeSkillIds ?? profile.resumeSkillIds,
    selfSkillIds: sources.selfSkillIds ?? profile.selfSkillIds,
  };
  if (!("jd" in sources)) return next;
  const base = withoutJd(next);
  return sources.jd
    ? {
        ...base,
        jd: {
          requirements: sources.jd.requirements,
          unmapped: sources.jd.unmapped,
          mode: sources.jd.mode,
        },
      }
    : base;
}

/**
 * Sets or clears a skill override.
 * @param profile - Current profile.
 * @param skillId - Skill slug.
 * @param value - Override, or null to clear.
 * @returns Updated profile.
 */
export function applyOverride(
  profile: Profile,
  skillId: string,
  value: "in-progress" | "known" | null,
): Profile {
  const overrides = Object.fromEntries(
    Object.entries(profile.skillOverrides).filter(([id]) => id !== skillId),
  );
  return { ...profile, skillOverrides: value ? { ...overrides, [skillId]: value } : overrides };
}

/**
 * Toggles a milestone; a proof-checked project keeps that status.
 * @param profile - Current profile.
 * @param projectId - Project slug.
 * @param seq - Milestone number.
 * @returns Updated profile.
 */
export function applyMilestone(profile: Profile, projectId: string, seq: number): Profile {
  const current = profile.projects[projectId] ?? NO_PROGRESS;
  const done = current.milestonesDone.includes(seq)
    ? current.milestonesDone.filter((m) => m !== seq)
    : [...current.milestonesDone, seq].sort((a, b) => a - b);
  const status =
    current.status === "proof-checked"
      ? current.status
      : done.length
        ? "in-progress"
        : "not-started";
  return {
    ...profile,
    projects: { ...profile.projects, [projectId]: { ...current, milestonesDone: done, status } },
  };
}

/**
 * Records a Proof Check. The latest check is what counts: evidence always reflects the repo as it was last read.
 * @param profile - Current profile.
 * @param result - Check result.
 * @param urls - Submitted URLs.
 * @param urls.repoUrl - Repository URL.
 * @param urls.demoUrl - Optional demo URL.
 * @returns Updated profile.
 */
export function applyProof(
  profile: Profile,
  result: ProofResult,
  urls: { repoUrl: string; demoUrl?: string | undefined },
): Profile {
  const current = profile.projects[result.projectId] ?? NO_PROGRESS;
  const status = result.upgradesSkills ? "proof-checked" : "in-progress";
  const next: ProjectProgress = {
    ...current,
    status,
    repoUrl: urls.repoUrl,
    lastCheck: result,
    ...(urls.demoUrl ? { demoUrl: urls.demoUrl } : {}),
  };
  return { ...profile, projects: { ...profile.projects, [result.projectId]: next } };
}
