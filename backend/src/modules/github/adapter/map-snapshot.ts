/**
 * @file Maps GitHub payloads into the bounded RepoSnapshot the rule engine reads.
 * Owns: README choice and truncation, manifest kinds by file name, nested-manifest discovery and text caps.
 * Does not: fetch anything or keep file contents beyond the snapshot passed to detectors.
 * Why: detectors stay pure and safe only if every snapshot is size-bounded and shaped the same way.
 */
import type { ManifestKind, RepoSnapshot } from "@roleready/shared/schemas/github";
import {
  MANIFEST_MAX_BYTES,
  NESTED_MANIFESTS_PER_REPO,
  README_MAX_BYTES,
  SAMPLED_FILE_MAX_BYTES,
} from "@roleready/shared/constants/limits";
import type { Blob, RepoCore } from "./payloads.js";
import type { TreeEntry } from "./rest-client.js";

/** Manifest file names → kind. */
export const MANIFEST_KINDS: Readonly<Record<string, ManifestKind>> = {
  "package.json": "npm",
  "requirements.txt": "pip",
  "pyproject.toml": "pyproject",
  "pom.xml": "maven",
  "go.mod": "go",
};
/** Folders whose manifests belong to dependencies, not the student. */
const SKIPPED_DIRS = /(?:^|\/)(?:node_modules|vendor|\.venv|venv|dist|build|site-packages)\//;
/** Nested manifests deeper than this are ignored (IMPLEMENTATION §3.1). */
const MAX_DEPTH = 3;

/**
 * Text of a blob, or undefined for missing/binary blobs.
 * @param blob - GraphQL blob.
 * @param maxBytes - Characters kept.
 * @returns Truncated text.
 */
export function blobText(blob: Blob, maxBytes: number): string | undefined {
  if (!blob || blob.isBinary === true || blob.text === null) return undefined;
  return blob.text.slice(0, maxBytes);
}

/**
 * Nested manifest paths worth fetching for a monorepo.
 * @param entries - Tree entries.
 * @returns Up to NESTED_MANIFESTS_PER_REPO paths, shallowest first.
 */
export function nestedManifestPaths(entries: readonly TreeEntry[]): string[] {
  return entries
    .filter((e) => {
      const parts = e.path.split("/");
      const file = parts.at(-1) ?? "";
      return (
        parts.length > 1 &&
        parts.length <= MAX_DEPTH + 1 &&
        file in MANIFEST_KINDS &&
        e.size <= MANIFEST_MAX_BYTES &&
        !SKIPPED_DIRS.test(e.path)
      );
    })
    .sort(
      (a, b) => a.path.split("/").length - b.path.split("/").length || a.path.localeCompare(b.path),
    )
    .slice(0, NESTED_MANIFESTS_PER_REPO)
    .map((e) => e.path);
}

/**
 * Commit dates and total from the default branch (empty for empty repositories).
 * @param core - Repository core payload.
 * @returns Dates and total count.
 */
function historyOf(core: RepoCore): { dates: string[]; total: number } {
  const history = core.defaultBranchRef?.target?.history;
  return {
    dates: history ? history.nodes.map((n) => n.committedDate) : [],
    total: history ? history.totalCount : 0,
  };
}

/**
 * Language byte counts.
 * @param core - Repository core payload.
 * @returns Languages largest first.
 */
function languagesOf(core: RepoCore): RepoSnapshot["languages"] {
  return core.languages
    ? core.languages.edges.map((e) => ({ name: e.node.name, bytes: e.size }))
    : [];
}

/** Everything needed to assemble one snapshot. */
export interface SnapshotParts {
  core: RepoCore;
  entries: TreeEntry[];
  truncated: boolean;
  /** Fetched nested manifests and samples: path → text. */
  files: ReadonlyMap<string, string>;
}

/**
 * Builds the snapshot.
 * @param parts - Core payload, tree and fetched files.
 * @returns Bounded RepoSnapshot.
 */
export function mapSnapshot(parts: SnapshotParts): RepoSnapshot {
  const { core } = parts;
  const rootManifests = Object.entries(MANIFEST_KINDS).flatMap(([file, kind]) => {
    const text = blobText(core[kind], MANIFEST_MAX_BYTES);
    return text === undefined ? [] : [{ path: file, kind, text }];
  });
  const history = historyOf(core);
  const fetched = [...parts.files.entries()];
  const nested = fetched.flatMap(([path, text]) => {
    const kind = MANIFEST_KINDS[path.split("/").at(-1) ?? ""];
    return kind && path.includes("/")
      ? [{ path, kind, text: text.slice(0, MANIFEST_MAX_BYTES) }]
      : [];
  });
  const samples = fetched
    .filter(([path]) => !nested.some((m) => m.path === path))
    .map(([path, text]) => ({ path, text: text.slice(0, SAMPLED_FILE_MAX_BYTES) }));
  const readme =
    blobText(core.readme, README_MAX_BYTES) ?? blobText(core.readmeLower, README_MAX_BYTES);
  return {
    name: core.name,
    url: core.url,
    ownerLogin: core.owner.login,
    pushedAt: core.pushedAt ?? new Date(0).toISOString(),
    description: core.description,
    isFork: core.isFork,
    isArchived: core.isArchived,
    languages: languagesOf(core),
    ...(readme === undefined ? {} : { readme }),
    manifests: [...rootManifests, ...nested],
    paths: parts.entries,
    treeTruncated: parts.truncated,
    samples,
    commitDates: history.dates,
    totalCommits: history.total,
    pullRequests: core.pullRequests.totalCount,
  };
}
