/**
 * @file Persisted student profile (browser storage and the signed-in account copy).
 * Owns: the versioned profile shape and project progress.
 * Does not: migrate storage (frontend/src/store does) or talk to the database (backend repositories do).
 * Why: the same validated shape is stored locally and on the server, so corrupt or foreign data is rejected
 * in both places instead of crashing the UI.
 */
import { z } from "zod";
import { GithubLoginSchema, IsoDateSchema, SlugSchema } from "./common.ts";
import { AnalysisResultSchema } from "./github.ts";
import { JdRequirementSchema } from "./ai.ts";
import { ProofResultSchema } from "./proof.ts";
import { SKILL_NOTE_MAX_CHARS } from "../constants/limits.ts";

/** Progress on one project. */
export const ProjectProgressSchema = z.strictObject({
  status: z.enum(["not-started", "in-progress", "proof-checked"]),
  milestonesDone: z.array(z.number().int().positive()),
  repoUrl: z.string().max(200).optional(),
  demoUrl: z.string().max(500).optional(),
  lastCheck: ProofResultSchema.optional(),
});

/** Current profile schema version; bump together with a migration in the store. */
export const PROFILE_VERSION = 1;

/** The whole student profile. */
export const ProfileSchema = z.strictObject({
  version: z.literal(PROFILE_VERSION),
  roleId: SlugSchema,
  githubUsername: GithubLoginSchema.optional(),
  analysis: AnalysisResultSchema.optional(),
  resumeSkillIds: z.array(SlugSchema),
  selfSkillIds: z.array(SlugSchema),
  jd: z
    .strictObject({
      requirements: z.array(JdRequirementSchema),
      unmapped: z.array(z.string()),
      mode: z.enum(["ai", "keyword"]),
    })
    .optional(),
  skillOverrides: z.record(SlugSchema, z.enum(["in-progress", "known"])),
  skillTasksDone: z.record(SlugSchema, z.array(z.number().int().min(0).max(9))),
  skillNotes: z.record(SlugSchema, z.string().max(SKILL_NOTE_MAX_CHARS)),
  projects: z.record(SlugSchema, ProjectProgressSchema),
  weeklyHours: z.number().int().min(1).max(60),
  updatedAt: IsoDateSchema,
});

/** Inferred types. */
export type ProjectProgress = z.infer<typeof ProjectProgressSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
