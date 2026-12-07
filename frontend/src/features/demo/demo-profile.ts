/**
 * @file Demo profile for judges and visitors without a GitHub account: a dated snapshot of the real analyser's output.
 * Owns: turning demo-snapshot.json (written by scripts/snapshot-demo.mjs) into a validated Profile.
 * Does not: contain hand-written evidence; regenerate the snapshot with `node scripts/snapshot-demo.mjs`.
 * Why: loaded lazily (only when "Explore a demo profile" is pressed) so the landing chunk stays small.
 */
import { z } from "zod";
import { JdResponseSchema } from "@roleready/shared/schemas/ai";
import { AnalysisResultSchema } from "@roleready/shared/schemas/github";
import { ProfileSchema, type Profile } from "@roleready/shared/schemas/profile";
import snapshotJson from "./demo-snapshot.json";
import { emptyProfile } from "../../store/profile-store.ts";

const SnapshotSchema = z.object({
  generatedAt: z.string(),
  source: z.string(),
  analysis: AnalysisResultSchema,
  jd: JdResponseSchema,
});

/** Skills the demo student lists on their resume (claims only; shows the claimed vs evidenced distinction). */
const DEMO_RESUME_SKILLS = ["javascript-typescript", "nodejs", "sql", "redis", "docker", "git"];

/**
 * Builds the demo profile from the validated snapshot.
 * @returns A schema-valid profile.
 */
export function demoProfile(): Profile {
  const snapshot = SnapshotSchema.parse(snapshotJson);
  const base = emptyProfile(snapshot.analysis.roleId, snapshot.analysis.username);
  return ProfileSchema.parse({
    ...base,
    analysis: snapshot.analysis,
    resumeSkillIds: DEMO_RESUME_SKILLS,
    jd: {
      requirements: snapshot.jd.requirements,
      unmapped: snapshot.jd.unmapped,
      mode: snapshot.jd.mode,
    },
  });
}
