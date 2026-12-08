/**
 * @file GitHub REST calls: recursive trees, plus the token-less fallback used when GITHUB_TOKEN is absent.
 * Owns: tree fetching with the entry cap, and the fallback owner/repo/raw-file requests (F2).
 * Does not: batch (REST has no batching) or interpret file contents.
 * Why: GraphQL has no recursive tree; and without a server token the app must still work in a limited,
 * clearly-labelled mode instead of failing.
 */
import { TREE_MAX_ENTRIES } from "@roleready/shared/constants/limits";
import { z } from "zod";
import { GITHUB_TIMEOUT_MS } from "../../../platform/config/limits.js";
import { AppError } from "../../../platform/lib/app-error.js";
import { GITHUB_API, githubFetch } from "./http.js";
import { TreePayload } from "./payloads.js";

/** A file in the repository tree. */
export interface TreeEntry {
  path: string;
  size: number;
}

/**
 * Fetches the recursive file tree of a commit (blobs only, capped).
 * @param owner - Repository owner.
 * @param name - Repository name.
 * @param ref - Commit oid or branch.
 * @param token - Server token, if any.
 * @returns Files and whether the list was truncated (by GitHub or by our cap).
 */
export async function fetchTree(
  owner: string,
  name: string,
  ref: string,
  token: string | undefined,
): Promise<{ entries: TreeEntry[]; truncated: boolean }> {
  const url = `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/git/trees/${encodeURIComponent(ref)}?recursive=1`;
  const response = await githubFetch(url, {}, { token, notFound: "GITHUB_REPO_NOT_FOUND" });
  const parsed = TreePayload.safeParse(await response.json());
  if (!parsed.success) throw new AppError("GITHUB_UNAVAILABLE");
  const blobs = parsed.data.tree
    .filter((e) => e.type === "blob")
    .map((e) => ({ path: e.path, size: e.size ?? 0 }));
  return {
    entries: blobs.slice(0, TREE_MAX_ENTRIES),
    truncated: parsed.data.truncated || blobs.length > TREE_MAX_ENTRIES,
  };
}

/** Fields read from REST `GET /users/:login` and `/repos/:owner/:name`. */
const RestUser = z.object({ type: z.string(), avatar_url: z.string().optional() });
const RestRepo = z.object({
  name: z.string(),
  html_url: z.string(),
  pushed_at: z.string().nullable(),
  description: z.string().nullable(),
  fork: z.boolean(),
  archived: z.boolean(),
  size: z.number(),
  language: z.string().nullable(),
  default_branch: z.string(),
  owner: z.object({ login: z.string() }),
});

/** Parsed REST repository. */
export type RestRepository = z.infer<typeof RestRepo>;

/**
 * Token-less fallback: owner type and public repositories (60 requests/hour budget).
 * @param login - GitHub username.
 * @returns Avatar and repositories, most recently pushed first.
 * @throws {AppError} GITHUB_ORG_NOT_SUPPORTED for organisations.
 */
export async function restListRepos(
  login: string,
): Promise<{ avatarUrl: string | undefined; repos: RestRepository[] }> {
  const user = RestUser.parse(
    await (
      await githubFetch(
        `${GITHUB_API}/users/${encodeURIComponent(login)}`,
        {},
        { token: undefined },
      )
    ).json(),
  );
  if (user.type !== "User") throw new AppError("GITHUB_ORG_NOT_SUPPORTED");
  const url = `${GITHUB_API}/users/${encodeURIComponent(login)}/repos?type=owner&sort=pushed&per_page=100`;
  const repos = z
    .array(RestRepo)
    .parse(await (await githubFetch(url, {}, { token: undefined })).json());
  return { avatarUrl: user.avatar_url, repos };
}

/**
 * Token-less fallback: reads a file from raw.githubusercontent.com (not counted against the API limit).
 * @param owner - Repository owner.
 * @param name - Repository name.
 * @param path - File path.
 * @returns File text, or undefined when missing.
 */
export async function rawFile(
  owner: string,
  name: string,
  path: string,
): Promise<string | undefined> {
  const url = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/HEAD/${path.split("/").map(encodeURIComponent).join("/")}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS) });
    return response.ok ? await response.text() : undefined;
  } catch {
    return undefined;
  }
}
