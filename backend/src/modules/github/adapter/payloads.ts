/**
 * @file zod schemas for the GitHub payloads we consume (GraphQL and REST).
 * Owns: tolerant validation of exactly the fields we read; unknown fields are ignored.
 * Does not: map to domain shapes (map-snapshot.ts does).
 * Why: upstream data is untrusted input too; a changed or hostile payload must fail as GITHUB_UNAVAILABLE,
 * never crash a handler with `undefined` access.
 */
import { z } from "zod";

/** A Blob object (or null when the file does not exist). */
export const BlobSchema = z
  .object({ text: z.string().nullable(), byteSize: z.number(), isBinary: z.boolean().nullable() })
  .nullable()
  .optional();

/** Owner + repository list. */
export const RepoListPayload = z.object({
  repositoryOwner: z
    .object({
      __typename: z.string(),
      avatarUrl: z.string().optional(),
      repositories: z
        .object({
          nodes: z.array(
            z.object({
              name: z.string(),
              pushedAt: z.string().nullable(),
              description: z.string().nullable(),
              isArchived: z.boolean(),
              diskUsage: z.number().nullable(),
              primaryLanguage: z.object({ name: z.string() }).nullable(),
            }),
          ),
        })
        .optional(),
    })
    .nullable(),
});

/** Core fields of one repository (see queries.ts CORE_FIELDS). */
export const RepoCorePayload = z.object({
  name: z.string(),
  url: z.string(),
  pushedAt: z.string().nullable(),
  description: z.string().nullable(),
  isFork: z.boolean(),
  isArchived: z.boolean(),
  owner: z.object({ login: z.string() }),
  languages: z
    .object({
      edges: z.array(z.object({ size: z.number(), node: z.object({ name: z.string() }) })),
    })
    .nullable(),
  readme: BlobSchema,
  readmeLower: BlobSchema,
  npm: BlobSchema,
  pip: BlobSchema,
  pyproject: BlobSchema,
  maven: BlobSchema,
  go: BlobSchema,
  defaultBranchRef: z
    .object({
      target: z
        .object({
          oid: z.string(),
          history: z.object({
            totalCount: z.number(),
            nodes: z.array(z.object({ committedDate: z.string() })),
          }),
        })
        .nullable(),
    })
    .nullable(),
  pullRequests: z.object({ totalCount: z.number() }),
});

/** REST git tree. */
export const TreePayload = z.object({
  truncated: z.boolean(),
  tree: z.array(z.object({ path: z.string(), type: z.string(), size: z.number().optional() })),
});

/** Blob batch: `{ r0: { f0: Blob, f1: Blob }, r1: … }` (missing repositories are null). */
export const BlobBatchPayload = z.record(z.string(), z.record(z.string(), BlobSchema).nullable());

/** GraphQL envelope. */
export const GraphqlEnvelope = z.object({
  data: z.unknown().optional(),
  errors: z.array(z.object({ type: z.string().optional(), message: z.string() })).optional(),
});

/** Inferred types. */
export type RepoCore = z.infer<typeof RepoCorePayload>;
export type Blob = z.infer<typeof BlobSchema>;
