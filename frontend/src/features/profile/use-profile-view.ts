/**
 * @file React hooks that expose the knowledge base and the derived profile view.
 * Owns: suspending until the knowledge base is loaded and memoising deriveProfile per profile change.
 * Does not: mutate the store.
 * Why: knowledge JSON loads as separate chunks on first use; `use()` + Suspense shows the page skeleton meanwhile.
 */
import { use, useMemo } from "react";
import { loadKnowledge, type Knowledge } from "@roleready/shared/knowledge";
import type { Profile } from "@roleready/shared/schemas/profile";
import { useProfileStore } from "../../store/profile-store.ts";
import { deriveProfile, type DerivedProfile } from "./derive.ts";

/**
 * Knowledge base (suspends on first call; loadKnowledge caches the promise).
 * @returns Loaded knowledge.
 */
export function useKnowledge(): Knowledge {
  return use(loadKnowledge());
}

/** Profile plus its derived view. */
export interface ProfileView {
  profile: Profile | null;
  view: DerivedProfile | null;
  knowledge: Knowledge;
}

/**
 * Current profile with its derived view.
 * @returns Profile, view (null without a profile) and knowledge.
 */
export function useProfileView(): ProfileView {
  const knowledge = useKnowledge();
  const profile = useProfileStore((s) => s.profile);
  const view = useMemo(
    () => (profile ? deriveProfile(profile, knowledge) : null),
    [profile, knowledge],
  );
  return { profile, view, knowledge };
}
