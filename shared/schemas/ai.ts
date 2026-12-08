/**
 * @file Contracts for the two AI-assisted endpoints: job-description extraction and the briefing.
 * Owns: request/response shapes, including the `mode` label that says whether AI or the fallback answered.
 * Does not: contain prompts (backend/src/ai/prompts) or grounding rules (backend/src/ai/grounding.ts).
 * Why: principle 1 - AI output is untrusted; the response always states its mode so the UI can label it honestly.
 */
import { z } from "zod";
import { EvidenceLevelSchema, SlugSchema } from "./common.ts";
import {
  BRIEFING_MAX_GAPS,
  BRIEFING_PARAGRAPH_MAX_CHARS,
  BRIEFING_MAX_STRENGTHS,
  JD_MAX_CHARS,
  JD_MIN_CHARS,
} from "../constants/limits.ts";

/** How strongly the job description asks for a skill. */
export const JdEmphasisSchema = z.enum(["must", "mentioned", "none"]);

/** One requirement found in a job description, with the verbatim quote that shows it. */
export const JdRequirementSchema = z.strictObject({
  skillId: SlugSchema,
  emphasis: JdEmphasisSchema,
  quote: z.string().max(200),
  origin: z.enum(["keyword", "ai"]),
});

/** `POST /api/ai/jd` body. */
export const JdRequestSchema = z.strictObject({
  roleId: SlugSchema,
  text: z.string().trim().min(JD_MIN_CHARS).max(JD_MAX_CHARS),
});

/** `POST /api/ai/jd` response. */
export const JdResponseSchema = z.strictObject({
  requirements: z.array(JdRequirementSchema),
  unmapped: z.array(z.string().max(40)).max(15),
  mode: z.enum(["ai", "keyword"]),
  note: z.string().optional(),
});

/** Priority band shown to students (D-039). */
export const PriorityBandSchema = z.enum(["critical", "high", "medium", "later"]);

/** `POST /api/ai/briefing` body: skill ids and levels only, never personal text (SECURITY.md). */
export const BriefingRequestSchema = z.strictObject({
  roleId: SlugSchema,
  weeklyHours: z.number().int().min(1).max(60),
  topGaps: z
    .array(
      z.strictObject({
        skillId: SlugSchema,
        band: PriorityBandSchema,
        reasons: z.array(z.string().max(160)).max(4),
      }),
    )
    .max(BRIEFING_MAX_GAPS),
  strengths: z
    .array(
      z.strictObject({
        skillId: SlugSchema,
        level: EvidenceLevelSchema,
        evidenceId: z.string().max(300),
      }),
    )
    .max(BRIEFING_MAX_STRENGTHS),
  nextSkillId: SlugSchema.optional(),
  recommendedProjectId: SlugSchema.optional(),
});

/** `POST /api/ai/briefing` response. */
export const BriefingResponseSchema = z.strictObject({
  paragraphs: z.array(z.string().max(BRIEFING_PARAGRAPH_MAX_CHARS)).min(1).max(4),
  citations: z.array(z.string()),
  mode: z.enum(["ai", "template"]),
  note: z.string().optional(),
});

/** Inferred types. */
export type JdEmphasis = z.infer<typeof JdEmphasisSchema>;
export type JdRequirement = z.infer<typeof JdRequirementSchema>;
export type JdRequest = z.infer<typeof JdRequestSchema>;
export type JdResponse = z.infer<typeof JdResponseSchema>;
export type PriorityBand = z.infer<typeof PriorityBandSchema>;
export type BriefingRequest = z.infer<typeof BriefingRequestSchema>;
export type BriefingResponse = z.infer<typeof BriefingResponseSchema>;
