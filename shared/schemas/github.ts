/**
 * @file GitHub analysis contracts: requests, the in-memory repository snapshot and the analysis result.
 * Owns: shapes for /api/github/repos and /api/github/analyze, including NDJSON progress events.
 * Does not: fetch from GitHub (backend adapters do) or interpret files (detectors do).
 * Why: the snapshot is the only input detectors see, so its bounded shape is the contract that keeps them pure.
 */
import { z } from "zod";
import { GithubLoginSchema, IsoDateSchema, RepoNameSchema, SlugSchema } from "./common.ts";
import { EvidenceSchema } from "./evidence.ts";
import { MAX_REPOS_PER_ANALYSIS } from "../constants/limits.ts";

/** Manifest formats the rule engine can read dependencies from. */
export const ManifestKindSchema = z.enum(["npm", "pip", "pyproject", "maven", "go"]);

/** Everything detectors may look at for one repository (text is bounded by limits.ts). */
export const RepoSnapshotSchema = z.strictObject({
  name: z.string(),
  url: z.string(),
  ownerLogin: z.string(),
  pushedAt: IsoDateSchema,
  description: z.string().nullable(),
  isFork: z.boolean(),
  isArchived: z.boolean(),
  languages: z.array(z.strictObject({ name: z.string(), bytes: z.number().nonnegative() })),
  readme: z.string().optional(),
  /** Root and nested manifests, each attributed by path (monorepo support). */
  manifests: z.array(
    z.strictObject({ path: z.string(), kind: ManifestKindSchema, text: z.string() }),
  ),
  paths: z.array(z.strictObject({ path: z.string(), size: z.number().nonnegative() })),
  treeTruncated: z.boolean(),
  /** Sampled source files for content rules; discarded after matching. */
  samples: z.array(z.strictObject({ path: z.string(), text: z.string() })),
  commitDates: z.array(IsoDateSchema),
  totalCommits: z.number().int().nonnegative(),
  pullRequests: z.number().int().nonnegative(),
});

/** Repository facts returned to the browser (no file contents). */
export const RepoSummarySchema = z.strictObject({
  name: z.string(),
  url: z.string(),
  pushedAt: IsoDateSchema,
  description: z.string().nullable(),
  languages: z.array(z.strictObject({ name: z.string(), bytes: z.number().nonnegative() })),
  totalCommits: z.number().int().nonnegative(),
  distinctCommitDays: z.number().int().nonnegative(),
  pullRequests: z.number().int().nonnegative(),
  evidenceCount: z.number().int().nonnegative(),
});

/** `POST /api/github/repos` body; `roleId` tunes the default selection to the role's languages. */
export const ReposRequestSchema = z.strictObject({
  username: GithubLoginSchema,
  roleId: SlugSchema.optional(),
});

/** One selectable repository in the picker. */
export const RepoListItemSchema = z.strictObject({
  name: z.string(),
  pushedAt: IsoDateSchema,
  language: z.string().optional(),
  archived: z.boolean(),
  description: z.string().nullable(),
});

/** `POST /api/github/repos` response; `suggested` is the auto-selection (IMPLEMENTATION §3.4). */
export const ReposResponseSchema = z.strictObject({
  username: z.string(),
  avatarUrl: z.string().optional(),
  repos: z.array(RepoListItemSchema),
  suggested: z.array(z.string()),
});

/** `POST /api/github/analyze` body. */
export const AnalyzeRequestSchema = z.strictObject({
  username: GithubLoginSchema,
  roleId: SlugSchema,
  repoNames: z.array(RepoNameSchema).min(1).max(MAX_REPOS_PER_ANALYSIS),
});

/** Result of analysing a user's repositories against a role. */
export const AnalysisResultSchema = z.strictObject({
  username: z.string(),
  roleId: SlugSchema,
  analyzedAt: IsoDateSchema,
  repos: z.array(RepoSummarySchema),
  evidence: z.array(EvidenceSchema),
  partial: z.boolean(),
  notes: z.array(z.string()),
});

/** Stages streamed while analysing (UI shows them in order). */
export const AnalysisStageSchema = z.enum(["listing", "fetching", "reading", "mapping"]);

/** One NDJSON line from `/api/github/analyze`. */
export const AnalysisEventSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("progress"),
    stage: AnalysisStageSchema,
    done: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
  }),
  z.strictObject({ type: z.literal("result"), data: AnalysisResultSchema }),
  z.strictObject({ type: z.literal("error"), code: z.string(), message: z.string() }),
]);

/** Inferred types. */
export type RepoSnapshot = z.infer<typeof RepoSnapshotSchema>;
export type ManifestKind = z.infer<typeof ManifestKindSchema>;
export type RepoSummary = z.infer<typeof RepoSummarySchema>;
export type ReposRequest = z.infer<typeof ReposRequestSchema>;
export type ReposResponse = z.infer<typeof ReposResponseSchema>;
export type RepoListItem = z.infer<typeof RepoListItemSchema>;
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;
export type AnalysisStage = z.infer<typeof AnalysisStageSchema>;
export type AnalysisEvent = z.infer<typeof AnalysisEventSchema>;
