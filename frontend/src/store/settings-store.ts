/**
 * @file AI provider settings (bring your own key), kept for this browser tab only.
 * Owns: the optional BYOK provider, model and key, validated with the shared ByokSchema.
 * Does not: send the key anywhere except as a request header to our own `/api` (the server forwards it to the fixed
 * provider endpoint and never stores or logs it).
 * Why: sessionStorage, not localStorage - a key should not outlive the tab or sit in storage other tabs can read.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";
import { ByokSchema, type Byok } from "@roleready/shared/schemas/byok";

/** Store shape. */
export interface SettingsState {
  byok: Byok | null;
  setByok: (byok: Byok | null) => void;
}

const PersistedSchema = z.object({ byok: ByokSchema.nullable() });

/** BYOK settings store. */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      byok: null,
      setByok: (byok) => {
        set({ byok });
      },
    }),
    {
      name: "roleready.ai-provider",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ byok: state.byok }),
      merge: (persisted, current) => {
        const parsed = PersistedSchema.safeParse(persisted);
        return parsed.success ? { ...current, byok: parsed.data.byok } : current;
      },
    },
  ),
);
