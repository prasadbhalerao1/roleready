/**
 * @file GitHub use cases: list a user's repositories (with a default selection) and analyse them for a role.
 * Owns: per-instance caches (repo lists 5 min; snapshots keyed `owner/name@pushedAt`), evidence assembly and
 * repository summaries, and progress events for the streamed UI.
 * Does not: speak HTTP (routes do) or decide levels itself (shared/domain detectors do).
 * Why: EFFICIENCY.md - unchanged repositories cost zero GitHub calls on a warm instance, and the same
 * function serves streaming and plain-JSON clients.
 */
import { distinctCommitDays } from "@roleready/shared/domain/detectors/activity";
import { evaluateRepository } from "@roleready/shared/domain/detectors/engine";
import { readmeClaims } from "@roleready/shared/domain/detectors/readme";
import { autoSelect } from "@roleready/shared/domain/repos/auto-select";
import { loadKnowledge } from "@roleready/shared/knowledge";
import type {
  AnalysisResult,
  AnalysisStage,
  AnalyzeRequest,
  RepoSnapshot,
  ReposResponse,
} from "@roleready/shared/schemas/github";
import {
  REPO_LIST_CACHE_TTL_MS,
  SNAPSHOT_CACHE_SIZE,
  SNAPSHOT_CACHE_TTL_MS,
} from "../../platform/config/limits.js";
import { AppError } from "../../platform/lib/app-error.js";
import { LruCache } from "../../platform/lib/lru-cache.js";
import type { GithubClient, RepoList, SnapshotBatch } from "./adapter/github-client.js";

/** Progress callback for streamed analysis. */
export type ProgressListener = (stage: AnalysisStage, done: number, total: number) => void;

/** Options for loading snapshots. */
export interface SnapshotOptions {
  /** Stage listener for streamed progress. */
  onProgress?: ProgressListener;
  /** Bypass the repository-list cache so a just-pushed commit changes the snapshot key (Proof Check). */
  fresh?: boolean;
}

/** Repository lists kept per instance. */
const LIST_CACHE_SIZE = 500;

/** GitHub-backed use cases with per-instance caches. */
export class GithubService {
  private readonly lists: LruCache<RepoList>;
  private readonly snapshots: LruCache<RepoSnapshot>;

  /**
   * @param client - GitHub adapter.
   * @param now - Clock (injectable for tests).
   */
  constructor(
    private readonly client: GithubClient,
    private readonly now: () => number = Date.now,
  ) {
    this.lists = new LruCache(LIST_CACHE_SIZE, REPO_LIST_CACHE_TTL_MS, now);
    this.snapshots = new LruCache(SNAPSHOT_CACHE_SIZE, SNAPSHOT_CACHE_TTL_MS, now);
  }

  /**
   * Repositories for the picker plus the default selection.
   * @param username - GitHub login.
   * @param roleId - Optional role whose languages tune the selection.
   * @returns Picker data.
   */
  async listRepos(username: string, roleId?: string): Promise<ReposResponse> {
    const list = await this.cachedList(username);
    const role = roleId ? (await loadKnowledge()).roles.get(roleId) : undefined;
    return {
      username,
      ...(list.avatarUrl ? { avatarUrl: list.avatarUrl } : {}),
      repos: list.repos.map((r) => ({
        name: r.name,
        pushedAt: r.pushedAt,
        archived: r.archived,
        description: r.description,
        ...(r.language ? { language: r.language } : {}),
      })),
      suggested: autoSelect(list.repos, role?.languages ?? [], this.now()),
    };
  }

  /**
   * Snapshots for repositories of one owner, using the pushedAt-keyed cache.
   * @param owner - GitHub login.
   * @param names - Repository names.
   * @param options - Progress listener and cache bypass.
   * @returns Snapshots, notes and the partial flag.
   */
  async snapshotsFor(
    owner: string,
    names: readonly string[],
    options: SnapshotOptions = {},
  ): Promise<SnapshotBatch> {
    if (options.fresh) this.lists.delete(owner.toLowerCase());
    const list = await this.cachedList(owner);
    const pushed = new Map(list.repos.map((r) => [r.name.toLowerCase(), r.pushedAt]));
    const cacheKey = (name: string, pushedAt: string) =>
      `${owner.toLowerCase()}/${name.toLowerCase()}@${pushedAt}`;
    const cached = names.flatMap((name) => {
      const stamp = pushed.get(name.toLowerCase());
      return stamp ? (this.snapshots.get(cacheKey(name, stamp)) ?? []) : [];
    });
    const toFetch = names.filter(
      (name) => !cached.some((s) => s.name.toLowerCase() === name.toLowerCase()),
    );
    const rules = (await loadKnowledge()).rules;
    const loaded = toFetch.length
      ? await this.client.loadSnapshots(owner, toFetch, rules, options.onProgress)
      : { snapshots: [], notes: [], partial: false };
    for (const snapshot of loaded.snapshots)
      this.snapshots.set(cacheKey(snapshot.name, snapshot.pushedAt), snapshot);
    // Keep the requested order whether a repository came from the cache or from GitHub.
    const position = new Map(names.map((name, index) => [name.toLowerCase(), index]));
    const snapshots = [...cached, ...loaded.snapshots].sort(
      (a, b) =>
        (position.get(a.name.toLowerCase()) ?? 0) - (position.get(b.name.toLowerCase()) ?? 0),
    );
    return {
      snapshots,
      notes: loaded.notes,
      partial: loaded.partial,
    };
  }

  /**
   * Analyses repositories against a role.
   * @param request - Username, role and repository names (validated).
   * @param onProgress - Stage listener for streaming.
   * @returns Analysis with cited evidence and repository facts.
   * @throws {AppError} UNKNOWN_ROLE or mapped GitHub errors.
   */
  async analyze(
    request: AnalyzeRequest,
    onProgress: ProgressListener = () => undefined,
  ): Promise<AnalysisResult> {
    const knowledge = await loadKnowledge();
    const role = knowledge.roles.get(request.roleId);
    if (!role) throw new AppError("UNKNOWN_ROLE");
    onProgress("listing", 0, 1);
    const { snapshots, notes, partial } = await this.snapshotsFor(
      request.username,
      request.repoNames,
      { onProgress },
    );
    onProgress("mapping", 0, snapshots.length);
    const roleSkills = role.requirements.flatMap((r) => knowledge.skills.get(r.skillSlug) ?? []);
    const perRepo = snapshots.map((snapshot) => {
      const evaluated = evaluateRepository(snapshot, knowledge.rules);
      return {
        snapshot,
        evidence: [
          ...evaluated.evidence,
          ...readmeClaims(snapshot.readme, snapshot.name, roleSkills),
        ],
        notes: evaluated.notes,
      };
    });
    onProgress("mapping", snapshots.length, snapshots.length);
    return {
      username: request.username,
      roleId: request.roleId,
      analyzedAt: new Date(this.now()).toISOString(),
      repos: perRepo.map(({ snapshot, evidence }) => ({
        name: snapshot.name,
        url: snapshot.url,
        pushedAt: snapshot.pushedAt,
        description: snapshot.description,
        languages: snapshot.languages,
        totalCommits: snapshot.totalCommits,
        distinctCommitDays: distinctCommitDays(snapshot.commitDates),
        pullRequests: snapshot.pullRequests,
        evidenceCount: evidence.length,
      })),
      evidence: perRepo.flatMap((r) => r.evidence),
      partial,
      notes: [...notes, ...perRepo.flatMap((r) => r.notes)],
    };
  }

  /**
   * Repository list from cache or GitHub.
   * @param username - GitHub login.
   * @returns Avatar and repositories.
   */
  private async cachedList(username: string): Promise<RepoList> {
    const key = username.toLowerCase();
    const hit = this.lists.get(key);
    if (hit) return hit;
    const list = await this.client.listRepos(username);
    this.lists.set(key, list);
    return list;
  }
}
