/**
 * @file In-memory hand-off from the landing composer to the Analyze page (optional resume text and JD).
 * Owns: one draft that the Analyze page reads once and clears.
 * Does not: persist anything; a refresh drops the draft on purpose (resume text is personal data).
 * Why: lets a student attach everything on the first screen without the resume ever touching storage or a server.
 */
import { create } from "zustand";

/** Draft shape. */
export interface DraftState {
  resumeText: string;
  jdText: string;
  set: (draft: { resumeText: string; jdText: string }) => void;
  take: () => { resumeText: string; jdText: string };
}

/** Draft store (memory only). */
export const useDraftStore = create<DraftState>()((set, get) => ({
  resumeText: "",
  jdText: "",
  set: (draft) => {
    set(draft);
  },
  take: () => {
    const { resumeText, jdText } = get();
    set({ resumeText: "", jdText: "" });
    return { resumeText, jdText };
  },
}));
