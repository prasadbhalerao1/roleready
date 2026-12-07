/**
 * @file Evidence contracts: a single cited finding and where it came from.
 * Owns: the Evidence shape every detector, merger and UI component exchanges.
 * Does not: assign levels (detectors do) or render citations (the UI does).
 * Why: principle 2 - every claim is traceable to {source, repo, path, ruleId}.
 */
import { z } from "zod";
import { EvidenceLevelSchema, SlugSchema } from "./common.ts";

/** Where a piece of evidence originated. */
export const EvidenceSourceSchema = z.enum(["github", "resume", "self", "proof-check"]);

/** One traceable finding for one skill. */
export const EvidenceSchema = z.strictObject({
  /** Stable id: `${ruleId}:${repo}:${path}` - used for briefing citations `[E:id]`. */
  id: z.string().min(1).max(300),
  skillId: SlugSchema,
  level: EvidenceLevelSchema,
  source: EvidenceSourceSchema,
  ruleId: z.string().min(1).max(80),
  repo: z.string().max(100).optional(),
  path: z.string().max(400).optional(),
  line: z.number().int().positive().optional(),
  /** Human sentence, e.g. "redis listed in package.json dependencies". */
  detail: z.string().max(300),
  /** What the signal does not prove, shown next to it. */
  caveat: z.string().max(300).optional(),
});

/** Inferred type of {@link EvidenceSchema}. */
export type Evidence = z.infer<typeof EvidenceSchema>;
/** Inferred type of {@link EvidenceSourceSchema}. */
export type EvidenceSource = z.infer<typeof EvidenceSourceSchema>;
