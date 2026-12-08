/**
 * @file Shapes returned by the GitHub adapter, and the pure steps that assemble a snapshot batch.
 * Owns: RepoList / SnapshotBatch / StageListener types, notes for skipped or truncated repositories, blob decoding.
 * Does not: make requests (github-client.ts and tokenless.ts do).
 * Why: both the token and token-less paths return these shapes; keeping them here avoids an import cycle.
 */
import { MANIFEST_MAX_BYTES, SAMPLED_FILE_MAX_BYTES } from "@roleready/shared/constants/limits";
import type { RepoSnapshot } from "@roleready/shared/schemas/github";
import { blobText } from "./map-snapshot.js";
import { BlobBatchPayload, type RepoCore } from "./payloads.js";

/**
 * Longest text kept from a fetched blob. Blobs here are nested manifests or sampled source files; mapSnapshot trims
 * each to its own limit, so this cap only has to cover the larger of the two.
 */
const BLOB_MAX_BYTES = Math.max(MANIFEST_MAX_BYTES, SAMPLED_FILE_MAX_BYTES);
/** A repository in the picker. */
interface ListedRepo {
  name: string;
  pushedAt: string;
  description: string | null;
  archived: boolean;
  language: string | undefined;
  empty: boolean;
}

/** A user's avatar and own public repositories. */
export interface RepoList {
  avatarUrl: string | undefined;
  repos: ListedRepo[];
}

/** Snapshots loaded in one batch, with notes about anything skipped and whether the batch is incomplete. */
export interface SnapshotBatch {
  snapshots: RepoSnapshot[];
  notes: string[];
  partial: boolean;
}

/** Progress callback for the adapter's two streamed stages. */
export type StageListener = (stage: "fetching" | "reading", done: number, total: number) => void;

/**
 * Builds the snapshot batch result with notes for missing, tree-failed, or truncated repositories.
 * @param names - Requested repository names.
 * @param cores - Loaded repository cores.
 * @param treeOf - Tree fetch outcomes per lowercase repository name.
 * @param snapshots - Assembled snapshots.
 * @returns Snapshots, notes and partial flag.
 */
export function assembleSnapshotBatch(
  names: readonly string[],
  cores: readonly RepoCore[],
  treeOf: ReadonlyMap<string, { failed: boolean }>,
  snapshots: RepoSnapshot[],
): SnapshotBatch {
  const missing = names.filter((n) => !cores.some((c) => c.name.toLowerCase() === n.toLowerCase()));
  const treeFailures = cores.filter(
    (c) => c.defaultBranchRef !== null && treeOf.get(c.name.toLowerCase())?.failed,
  );
  const notes = missing.map((n) => `${n} was not found or is not public, so it was skipped.`);
  if (treeFailures.length > 0)
    notes.push("Some repositories' file trees could not be loaded from GitHub.");
  if (snapshots.some((s) => s.treeTruncated))
    notes.push("Some very large repositories were only partly listed by GitHub.");
  return { snapshots, notes, partial: missing.length > 0 || treeFailures.length > 0 };
}

/**
 * Extracts fetched blob texts for repository alias `r{index}`.
 * @param data - GraphQL data.
 * @param index - Repository index.
 * @param paths - Requested paths (alias f{j} ↔ paths[j]).
 * @returns path → text (binary and missing files omitted).
 */
export function readBlobs(
  data: unknown,
  index: number,
  paths: readonly string[],
): Map<string, string> {
  const parsed = BlobBatchPayload.safeParse(data);
  const repo = parsed.success ? parsed.data[`r${index}`] : undefined;
  const out = new Map<string, string>();
  for (const [alias, blob] of Object.entries(repo ?? {})) {
    const path = paths[Number(alias.slice(1))];
    const text = blobText(blob, BLOB_MAX_BYTES);
    if (path !== undefined && text !== undefined) out.set(path, text);
  }
  return out;
}
