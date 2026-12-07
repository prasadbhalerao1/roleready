/**
 * @file Proof Check contracts: the request and the per-criterion result.
 * Owns: ProofRequest, ProofCriterionResult and ProofResult.
 * Does not: evaluate criteria (shared/domain/proof does).
 * Why: a result must say, per criterion, what was found and where, so the student can verify it themselves.
 */
import { z } from "zod";
import { GithubLoginSchema, HttpsUrlSchema, IsoDateSchema, SlugSchema } from "./common.ts";

/** `https://github.com/<owner>/<repo>` with an optional trailing slash or `.git`. */
export const GITHUB_REPO_URL_PATTERN =
  /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38})\/([\w.-]{1,100}?)(?:\.git)?\/?$/;

/** `POST /api/github/proof` body. */
export const ProofRequestSchema = z.strictObject({
  username: GithubLoginSchema,
  projectId: SlugSchema,
  repoUrl: z
    .string()
    .trim()
    .max(200)
    .regex(GITHUB_REPO_URL_PATTERN, "Use a link like https://github.com/you/your-repo"),
  demoUrl: HttpsUrlSchema.optional(),
});

/** Outcome of one criterion. */
export const CriterionStatusSchema = z.enum(["found", "partial", "missing"]);

/** One evaluated criterion with its citations. */
export const ProofCriterionResultSchema = z.strictObject({
  id: z.string().max(80),
  label: z.string().max(200),
  status: CriterionStatusSchema,
  detail: z.string().max(300),
  skillIds: z.array(SlugSchema),
  citations: z
    .array(z.strictObject({ path: z.string().max(400), note: z.string().max(200).optional() }))
    .max(5),
});

/** Full Proof Check result. */
export const ProofResultSchema = z.strictObject({
  projectId: SlugSchema,
  repo: z.string(),
  repoUrl: z.string(),
  checkedAt: IsoDateSchema,
  criteria: z.array(ProofCriterionResultSchema),
  summary: z.strictObject({
    found: z.number().int().nonnegative(),
    partial: z.number().int().nonnegative(),
    missing: z.number().int().nonnegative(),
  }),
  /** Guard ids that failed (`guard.owner`, `guard.not-fork`); any failure blocks skill upgrades. */
  guardFailures: z.array(z.string()),
  /** True when at least 70% of criteria are found and no guard failed. */
  upgradesSkills: z.boolean(),
  upgradedSkillIds: z.array(SlugSchema),
});

/** Inferred types. */
export type ProofRequest = z.infer<typeof ProofRequestSchema>;
export type CriterionStatus = z.infer<typeof CriterionStatusSchema>;
export type ProofCriterionResult = z.infer<typeof ProofCriterionResultSchema>;
export type ProofResult = z.infer<typeof ProofResultSchema>;
