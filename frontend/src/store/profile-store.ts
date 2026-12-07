/**
 * @file Guest profile store: the student's role, sources, analysis and project progress, persisted in this browser.
 * Owns: profile mutations and versioned persistence (validated with the shared ProfileSchema on every load).
 * Does not: compute evidence levels, priorities or roadmaps (features/profile/derive.ts does, from this state).
 * Why: guest mode needs no account and keeps data on the device; a corrupted or older entry is discarded, not trusted.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";
import type { AnalysisResult } from "@roleready/shared/schemas/github";
import { PROFILE_VERSION, ProfileSchema, type Profile } from "@roleready/shared/schemas/profile";
import type { ProofResult } from "@roleready/shared/schemas/proof";
import {
  applyMilestone,
  applyOverride,
  applyProof,
  applySources,
  type SourceUpdate,
} from "./profile-transforms.ts";

/** Default study time; the dashboard lets the student change it. */
const DEFAULT_WEEKLY_HOURS = 8;
const STORAGE_KEY = "roleready.profile";

const PersistedSchema = z.object({ profile: ProfileSchema.nullable() });

/** Store shape. */
export interface ProfileState {
  profile: Profile | null;
  /** Starts (or restarts) a profile for a role, keeping nothing from the previous one. */
  start: (roleId: string, githubUsername?: string) => void;
  /** Replaces the whole profile (demo profile, import). */
  load: (profile: Profile) => void;
  setAnalysis: (analysis: AnalysisResult) => void;
  setSources: (sources: SourceUpdate) => void;
  setRole: (roleId: string) => void;
  setWeeklyHours: (hours: number) => void;
  setSkillOverride: (skillId: string, value: "in-progress" | "known" | null) => void;
  toggleMilestone: (projectId: string, seq: number) => void;
  recordProof: (
    result: ProofResult,
    urls: { repoUrl: string; demoUrl?: string | undefined },
  ) => void;
  reset: () => void;
}

/**
 * Fresh profile for a role.
 * @param roleId - Target role slug.
 * @param githubUsername - Optional GitHub login.
 * @param now - Clock (injected for tests).
 * @returns A valid empty profile.
 */
export function emptyProfile(roleId: string, githubUsername?: string, now = new Date()): Profile {
  return {
    version: PROFILE_VERSION,
    roleId,
    ...(githubUsername ? { githubUsername } : {}),
    resumeSkillIds: [],
    selfSkillIds: [],
    skillOverrides: {},
    skillTasksDone: {},
    skillNotes: {},
    projects: {},
    weeklyHours: DEFAULT_WEEKLY_HOURS,
    updatedAt: now.toISOString(),
  };
}

/**
 * Applies a change to the current profile and stamps updatedAt; no-op without a profile.
 * @param state - Current state.
 * @param change - Pure profile transform.
 * @returns Partial state.
 */
function patch(state: ProfileState, change: (profile: Profile) => Profile): Partial<ProfileState> {
  return state.profile
    ? { profile: { ...change(state.profile), updatedAt: new Date().toISOString() } }
    : {};
}

/** The profile store (persisted to localStorage under a versioned key). */
export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      profile: null,
      start: (roleId, githubUsername) => {
        set({ profile: emptyProfile(roleId, githubUsername) });
      },
      load: (profile) => {
        set({ profile });
      },
      setAnalysis: (analysis) => {
        set((s) =>
          patch(s, (p) => ({
            ...p,
            analysis,
            githubUsername: analysis.username,
            roleId: analysis.roleId,
          })),
        );
      },
      setSources: (sources) => {
        set((s) => patch(s, (p) => applySources(p, sources)));
      },
      setRole: (roleId) => {
        set((s) => patch(s, (p) => ({ ...p, roleId })));
      },
      setWeeklyHours: (weeklyHours) => {
        set((s) => patch(s, (p) => ({ ...p, weeklyHours })));
      },
      setSkillOverride: (skillId, value) => {
        set((s) => patch(s, (p) => applyOverride(p, skillId, value)));
      },
      toggleMilestone: (projectId, seq) => {
        set((s) => patch(s, (p) => applyMilestone(p, projectId, seq)));
      },
      recordProof: (result, urls) => {
        set((s) => patch(s, (p) => applyProof(p, result, urls)));
      },
      reset: () => {
        set({ profile: null });
      },
    }),
    {
      name: STORAGE_KEY,
      version: PROFILE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ profile: state.profile }),
      // Validate on every load: a tampered, truncated or older entry falls back to "no profile" instead of crashing.
      merge: (persisted, current) => {
        const parsed = PersistedSchema.safeParse(persisted);
        return parsed.success ? { ...current, profile: parsed.data.profile } : current;
      },
    },
  ),
);
