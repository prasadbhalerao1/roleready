/**
 * @file GitHub client facade: repository lists and bounded repository snapshots.
 * Owns: the request plan (1 GraphQL core batch → parallel REST trees → 1 GraphQL blob batch) and the
 * token-less fallback (≤ 5 repos, partial, labelled - Fallback F2).
 * Does not: cache (the service does), decide evidence (shared/domain does) or log file contents.
 * Why: EFFICIENCY.md - ~12 requests for 10 repositories; every input is validated before use.
 */
import { MANIFEST_MAX_BYTES, SAMPLED_FILE_MAX_BYTES } from "@roleready/shared/constants/limits";
import { selectSampleFiles } from "@roleready/shared/domain/detectors/sampling";
import type { RepoSnapshot } from "@roleready/shared/schemas/github";
import type { EvidenceRule } from "@roleready/shared/schemas/knowledge";
import { AppError } from "../../../platform/lib/app-error.js";
import { graphqlRequest } from "./graphql-client.js";
import { blobText, mapSnapshot, nestedManifestPaths } from "./map-snapshot.js";
import { BlobBatchPayload, RepoCorePayload, RepoListPayload, type RepoCore } from "./payloads.js";
import { blobQuery, coreQuery, LIST_QUERY } from "./queries.js";
import { fetchTree, restListRepos, type TreeEntry } from "./rest-client.js";
import { loadWithoutToken } from "./tokenless.js";

/** Repositories per core GraphQL request: small chunks run in parallel and keep each request fast (D-046). */
const CORE_CHUNK = 2;
/**
 * Longest text kept from a fetched blob. Blobs here are nested manifests or sampled source files; mapSnapshot trims
 * each to its own limit, so this cap only has to cover the larger of the two.
 */
const BLOB_MAX_BYTES = Math.max(MANIFEST_MAX_BYTES, SAMPLED_FILE_MAX_BYTES);
/** Tree used when a repository is empty or its tree is unavailable. */
const EMPTY_TREE = { entries: [], truncated: false } as const satisfies {
  entries: TreeEntry[];
  truncated: boolean;
};

/** A repository in the picker. */
export interface ListedRepo {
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

/** GitHub access for one server token (or none). */
export class GithubClient {
  /**
   * @param token - Server PAT with public read-only access, or undefined (fallback mode).
   */
  constructor(private readonly token: string | undefined) {}

  /**
   * Whether requests use the server token (full mode).
   * @returns True when a token is configured.
   */
  get authenticated(): boolean {
    return this.token !== undefined;
  }

  /**
   * Lists a user's own public, non-fork repositories, most recently pushed first.
   * @param login - GitHub username.
   * @returns Avatar URL and repositories.
   * @throws {AppError} GITHUB_USER_NOT_FOUND, GITHUB_ORG_NOT_SUPPORTED, GITHUB_RATE_LIMITED, GITHUB_UNAVAILABLE.
   */
  async listRepos(login: string): Promise<RepoList> {
    if (!this.token) {
      const { avatarUrl, repos } = await restListRepos(login);
      const own = repos.filter((r) => !r.fork);
      return {
        avatarUrl,
        repos: own.map((r) => ({
          name: r.name,
          pushedAt: r.pushed_at ?? new Date(0).toISOString(),
          description: r.description,
          archived: r.archived,
          language: r.language ?? undefined,
          empty: r.size === 0,
        })),
      };
    }
    const parsed = RepoListPayload.safeParse(
      await graphqlRequest(LIST_QUERY, { login }, this.token),
    );
    if (!parsed.success) throw new AppError("GITHUB_UNAVAILABLE");
    const owner = parsed.data.repositoryOwner;
    if (!owner) throw new AppError("GITHUB_USER_NOT_FOUND");
    if (owner.__typename !== "User") throw new AppError("GITHUB_ORG_NOT_SUPPORTED");
    const nodes = owner.repositories?.nodes ?? [];
    return {
      avatarUrl: owner.avatarUrl,
      repos: nodes.map((n) => ({
        name: n.name,
        pushedAt: n.pushedAt ?? new Date(0).toISOString(),
        description: n.description,
        archived: n.isArchived,
        language: n.primaryLanguage?.name,
        empty: (n.diskUsage ?? 0) === 0,
      })),
    };
  }

  /**
   * Loads bounded snapshots for the named repositories.
   * Trees start in parallel with the core queries (ref HEAD), then each repository's files are fetched in
   * parallel: more, smaller requests finish faster than one large batch (D-046).
   * @param owner - Repository owner (the student).
   * @param names - Repository names (1-10, validated by the route).
   * @param rules - Evidence rules (drive which source files are sampled).
   * @param onStage - Progress callback for streamed UI stages.
   * @returns Snapshots for repositories that exist, plus notes about anything skipped.
   */
  async loadSnapshots(
    owner: string,
    names: readonly string[],
    rules: readonly EvidenceRule[],
    onStage: StageListener = () => undefined,
  ): Promise<SnapshotBatch> {
    const token = this.token;
    if (!token) return loadWithoutToken(owner, names, rules);
    onStage("fetching", 0, names.length);
    const [cores, treeOf] = await Promise.all([
      this.fetchCores(owner, names, token),
      this.fetchTrees(owner, names, token, onStage),
    ]);
    let read = 0;
    onStage("reading", 0, cores.length);
    const snapshots = await Promise.all(
      cores.map(async (core) => {
        const tree = treeOf.get(core.name.toLowerCase())?.tree ?? EMPTY_TREE;
        const wanted = [
          ...new Set([
            ...nestedManifestPaths(tree.entries),
            ...selectSampleFiles(tree.entries, rules),
          ]),
        ];
        const files = await this.fetchBlobs(owner, core.name, wanted, token);
        onStage("reading", (read += 1), cores.length);
        return mapSnapshot({ core, entries: tree.entries, truncated: tree.truncated, files });
      }),
    );
    return assembleSnapshotBatch(names, cores, treeOf, snapshots);
  }

  /**
   * Fetches file trees in parallel, rethrowing rate limits and flagging unexpected failures.
   * @param owner - Owner login.
   * @param names - Repository names.
   * @param token - Server token.
   * @param onStage - Progress callback.
   * @returns Tree outcome per lowercase repo name.
   */
  private async fetchTrees(
    owner: string,
    names: readonly string[],
    token: string,
    onStage: StageListener,
  ): Promise<Map<string, { tree: { entries: TreeEntry[]; truncated: boolean }; failed: boolean }>> {
    let fetched = 0;
    const entries = await Promise.all(
      names.map(async (name) => {
        const outcome = await fetchTree(owner, name, "HEAD", token).then(
          (tree) => ({ tree, failed: false }),
          (error: unknown) => {
            if (error instanceof AppError && error.code === "GITHUB_RATE_LIMITED") throw error;
            const notFound = error instanceof AppError && error.code === "GITHUB_REPO_NOT_FOUND";
            return { tree: EMPTY_TREE, failed: !notFound };
          },
        );
        onStage("fetching", (fetched += 1), names.length);
        return [name.toLowerCase(), outcome] as const;
      }),
    );
    return new Map(entries);
  }

  /**
   * Core fields for all repositories, in parallel chunks of CORE_CHUNK.
   * @param owner - Owner login.
   * @param names - Repository names.
   * @param token - Server token.
   * @returns Validated cores of repositories that exist (missing ones are dropped).
   */
  private async fetchCores(
    owner: string,
    names: readonly string[],
    token: string,
  ): Promise<RepoCore[]> {
    const chunks = Array.from({ length: Math.ceil(names.length / CORE_CHUNK) }, (_, i) =>
      names.slice(i * CORE_CHUNK, (i + 1) * CORE_CHUNK),
    );
    const results = await Promise.all(
      chunks.map(async (chunk) => {
        const variables: Record<string, string> = { owner };
        chunk.forEach((name, i) => (variables[`n${i}`] = name));
        const data = await graphqlRequest(coreQuery(chunk.length), variables, token).catch(
          (error: unknown) => {
            // A chunk containing only unknown repositories comes back without data; others still count.
            if (error instanceof AppError && error.code === "GITHUB_REPO_NOT_FOUND") return {};
            throw error;
          },
        );
        const values: unknown[] =
          typeof data === "object" && data !== null ? Object.values(data) : [];
        return values;
      }),
    );
    return results.flat().flatMap((value) => {
      const parsed = RepoCorePayload.safeParse(value);
      return parsed.success ? [parsed.data] : [];
    });
  }

  /**
   * One GraphQL request for one repository's wanted files.
   * @param owner - Owner login.
   * @param repo - Repository name.
   * @param paths - Paths to fetch.
   * @param token - Server token.
   * @returns path → text (binary/missing files omitted).
   */
  private async fetchBlobs(
    owner: string,
    repo: string,
    paths: readonly string[],
    token: string,
  ): Promise<Map<string, string>> {
    if (paths.length === 0) return new Map();
    const variables: Record<string, string> = { owner, n0: repo };
    paths.forEach((path, j) => (variables[`e0_${j}`] = `HEAD:${path}`));
    const data = await graphqlRequest(blobQuery([paths.length]), variables, token);
    return readBlobs(data, 0, paths);
  }
}

/**
 * Builds the snapshot batch result with notes for missing, tree-failed, or truncated repositories.
 * @param names - Requested repository names.
 * @param cores - Loaded repository cores.
 * @param treeOf - Tree fetch outcomes per lowercase repository name.
 * @param snapshots - Assembled snapshots.
 * @returns Snapshots, notes and partial flag.
 */
function assembleSnapshotBatch(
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
function readBlobs(data: unknown, index: number, paths: readonly string[]): Map<string, string> {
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
