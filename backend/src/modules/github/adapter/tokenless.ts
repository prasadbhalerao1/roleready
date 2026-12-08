/**
 * @file Fallback F2: analysis without a server token (REST metadata + raw files, no commit history).
 * Owns: the limited, clearly-labelled snapshot path used when GITHUB_TOKEN is absent.
 * Does not: run in production when a token is configured.
 * Why: CLAUDE.md §8 - a missing secret must degrade the product honestly, not break it.
 */
import { selectSampleFiles } from "@roleready/shared/domain/detectors/sampling";
import type { RepoSnapshot } from "@roleready/shared/schemas/github";
import type { EvidenceRule } from "@roleready/shared/schemas/knowledge";
import type { SnapshotBatch } from "./snapshot-batch.js";
import { MANIFEST_KINDS, mapSnapshot, nestedManifestPaths } from "./map-snapshot.js";
import type { RepoCore } from "./payloads.js";
import {
  fetchTree,
  rawFile,
  restListRepos,
  type RestRepository,
  type TreeEntry,
} from "./rest-client.js";

/** Repositories analysed per request without a token (60 requests/hour budget). */
const TOKENLESS_REPO_LIMIT = 5;

/**
 * Builds a snapshot from REST metadata and raw file texts.
 * @param repo - REST repository.
 * @param tree - Tree entries and truncation flag.
 * @param tree.entries - Files in the repository.
 * @param tree.truncated - Whether the tree was truncated.
 * @param files - path → text for README, manifests and samples.
 * @returns Snapshot without commit history.
 */
function snapshotFromRaw(
  repo: RestRepository,
  tree: { entries: TreeEntry[]; truncated: boolean },
  files: ReadonlyMap<string, string>,
): RepoSnapshot {
  const blob = (path: string) => {
    const text = files.get(path);
    return text === undefined ? null : { text, byteSize: text.length, isBinary: false };
  };
  const core: RepoCore = {
    name: repo.name,
    url: repo.html_url,
    pushedAt: repo.pushed_at,
    description: repo.description,
    isFork: repo.fork,
    isArchived: repo.archived,
    owner: repo.owner,
    languages: { edges: repo.language ? [{ size: 1, node: { name: repo.language } }] : [] },
    readme: blob("README.md"),
    readmeLower: null,
    npm: blob("package.json"),
    pip: blob("requirements.txt"),
    pyproject: blob("pyproject.toml"),
    maven: blob("pom.xml"),
    go: blob("go.mod"),
    defaultBranchRef: null,
    pullRequests: { totalCount: 0 },
  };
  const rootFiles = new Set(["README.md", ...Object.keys(MANIFEST_KINDS)]);
  const rest = new Map([...files].filter(([path]) => !rootFiles.has(path)));
  return mapSnapshot({ core, entries: tree.entries, truncated: tree.truncated, files: rest });
}

/**
 * Loads up to TOKENLESS_REPO_LIMIT snapshots without a token.
 * @param owner - Owner login.
 * @param names - Requested repository names.
 * @param rules - Evidence rules for sampling.
 * @returns Partial snapshots with an explanatory note.
 */
export async function loadWithoutToken(
  owner: string,
  names: readonly string[],
  rules: readonly EvidenceRule[],
): Promise<SnapshotBatch> {
  const { repos } = await restListRepos(owner);
  const requested = new Set(names.map((n) => n.toLowerCase()));
  const chosen = repos
    .filter((r) => requested.has(r.name.toLowerCase()))
    .slice(0, TOKENLESS_REPO_LIMIT);
  const snapshots = await Promise.all(
    chosen.map(async (repo) => {
      const tree = await fetchTree(owner, repo.name, repo.default_branch, undefined);
      const paths = [
        "README.md",
        ...Object.keys(MANIFEST_KINDS),
        ...nestedManifestPaths(tree.entries),
        ...selectSampleFiles(tree.entries, rules),
      ];
      const texts = await Promise.all(
        paths.map(async (p) => [p, await rawFile(owner, repo.name, p)] as const),
      );
      return snapshotFromRaw(
        repo,
        tree,
        new Map(texts.flatMap(([p, t]) => (t === undefined ? [] : [[p, t] as const]))),
      );
    }),
  );
  const note = `Limited mode: analysed ${snapshots.length} repositories without commit history because the server has no GitHub token.`;
  return { snapshots, notes: [note], partial: true };
}
