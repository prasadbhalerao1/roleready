/**
 * @file MSW tests for the GitHub adapter (GraphQL + REST + raw fallback), no real network.
 * Owns: request plan, payload mapping, caps, error mapping, retry policy and token-less mode.
 * Does not: test evidence rules (shared/domain does).
 * Why: GitHub is the main external dependency; every failure mode must map to a code the UI can explain.
 */
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { loadKnowledge } from "@roleready/shared/knowledge";
import type { EvidenceRule } from "@roleready/shared/schemas/knowledge";
import { AppError } from "../../../platform/lib/app-error.js";
import { GithubClient } from "./github-client.js";
import { retryAfterFrom } from "./http.js";
import { blobQuery, coreQuery } from "./queries.js";

const GQL = "https://api.github.com/graphql";
const server = setupServer();
let rules: readonly EvidenceRule[];
beforeAll(async () => {
  server.listen({ onUnhandledFrame: "error" });
  rules = (await loadKnowledge()).rules;
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const blob = (text: string) => ({ text, byteSize: text.length, isBinary: false });
const core = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  url: `https://github.com/student/${name}`,
  pushedAt: "2026-12-01T10:00:00Z",
  description: "demo",
  isFork: false,
  isArchived: false,
  owner: { login: "student" },
  languages: { edges: [{ size: 1200, node: { name: "TypeScript" } }] },
  readme: blob("# API\n## Setup"),
  readmeLower: null,
  npm: blob(JSON.stringify({ dependencies: { express: "4" } })),
  pip: null,
  pyproject: null,
  maven: null,
  go: null,
  defaultBranchRef: {
    target: {
      oid: "abc123",
      history: {
        totalCount: 2,
        nodes: [
          { committedDate: "2026-12-01T10:00:00Z" },
          { committedDate: "2026-12-02T10:00:00Z" },
        ],
      },
    },
  },
  pullRequests: { totalCount: 1 },
  ...extra,
});

/**
 * Routes GraphQL requests by operation name.
 * @param responses - Payload per operation name.
 * @returns MSW handler.
 */
function graphqlHandler(responses: Record<string, unknown>) {
  return http.post(GQL, async ({ request }) => {
    const body: unknown = await request.json();
    const query =
      typeof body === "object" && body !== null && "query" in body ? String(body.query) : "";
    const operation = /query (\w+)/.exec(query)?.[1] ?? "";
    return HttpResponse.json(responses[operation] ?? { data: null });
  });
}

describe("listRepos", () => {
  it("lists a user's repositories", async () => {
    server.use(
      graphqlHandler({
        RepoList: {
          data: {
            repositoryOwner: {
              __typename: "User",
              avatarUrl: "https://avatars.githubusercontent.com/u/1",
              repositories: {
                nodes: [
                  {
                    name: "api",
                    pushedAt: "2026-12-01T00:00:00Z",
                    description: null,
                    isArchived: false,
                    diskUsage: 120,
                    primaryLanguage: { name: "TypeScript" },
                  },
                  {
                    name: "empty",
                    pushedAt: null,
                    description: null,
                    isArchived: true,
                    diskUsage: 0,
                    primaryLanguage: null,
                  },
                ],
              },
            },
          },
        },
      }),
    );
    const result = await new GithubClient("t").listRepos("student");
    expect(result.avatarUrl).toContain("avatars");
    expect(result.repos).toEqual([
      {
        name: "api",
        pushedAt: "2026-12-01T00:00:00Z",
        description: null,
        archived: false,
        language: "TypeScript",
        empty: false,
      },
      {
        name: "empty",
        pushedAt: "1970-01-01T00:00:00.000Z",
        description: null,
        archived: true,
        language: undefined,
        empty: true,
      },
    ]);
  });

  it.each([
    [{ data: { repositoryOwner: null } }, "GITHUB_USER_NOT_FOUND"],
    [{ data: { repositoryOwner: { __typename: "Organization" } } }, "GITHUB_ORG_NOT_SUPPORTED"],
    [{ data: { repositoryOwner: { __typename: 7 } } }, "GITHUB_UNAVAILABLE"],
    [{ errors: [{ type: "RATE_LIMITED", message: "slow down" }] }, "GITHUB_RATE_LIMITED"],
    [{ errors: [{ message: "boom" }] }, "GITHUB_UNAVAILABLE"],
    ["not an envelope", "GITHUB_UNAVAILABLE"],
  ])("maps %j to %s", async (payload, code) => {
    server.use(http.post(GQL, () => HttpResponse.json(payload)));
    await expect(new GithubClient("t").listRepos("x")).rejects.toMatchObject({ code });
  });

  it("surfaces the rate-limit reset time on 403", async () => {
    const reset = Math.floor(Date.now() / 1000) + 120;
    server.use(
      http.post(
        GQL,
        () =>
          new HttpResponse(null, {
            status: 403,
            headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(reset) },
          }),
      ),
    );
    const error: unknown = await new GithubClient("t").listRepos("x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "GITHUB_RATE_LIMITED" });
    const retry = error instanceof AppError ? error.options.retryAfterSeconds : undefined;
    expect(retry ?? 0).toBeGreaterThan(100);
  });

  it.each([
    [429, {}],
    [403, {}],
    [403, { "x-ratelimit-remaining": "12" }],
  ])(
    "treats %i with headers %j as a rate limit (secondary limits omit remaining: 0)",
    async (status, headers) => {
      server.use(http.post(GQL, () => new HttpResponse(null, { status, headers })));
      await expect(new GithubClient("t").listRepos("x")).rejects.toMatchObject({
        code: "GITHUB_RATE_LIMITED",
      });
    },
  );

  it("retries once after a 502 and then succeeds", async () => {
    let calls = 0;
    server.use(
      http.post(GQL, () => {
        calls += 1;
        return calls === 1
          ? new HttpResponse(null, { status: 502 })
          : HttpResponse.json({
              data: { repositoryOwner: { __typename: "User", repositories: { nodes: [] } } },
            });
      }),
    );
    expect((await new GithubClient("t").listRepos("x")).repos).toEqual([]);
    expect(calls).toBe(2);
  });

  it("fails as unavailable after two network errors and never retries 4xx", async () => {
    server.use(http.post(GQL, () => HttpResponse.error()));
    await expect(new GithubClient("t").listRepos("x")).rejects.toMatchObject({
      code: "GITHUB_UNAVAILABLE",
    });
    let calls = 0;
    server.use(http.post(GQL, () => ((calls += 1), new HttpResponse(null, { status: 401 }))));
    await expect(new GithubClient("t").listRepos("x")).rejects.toMatchObject({
      code: "GITHUB_UNAVAILABLE",
    });
    expect(calls).toBe(1);
  });

  it("parses Retry-After headers", () => {
    expect(retryAfterFrom(new Headers({ "retry-after": "30" }), 0)).toBe(30);
    expect(retryAfterFrom(new Headers(), 0)).toBeUndefined();
  });
});

describe("loadSnapshots", () => {
  it("batches cores, trees and blobs into bounded snapshots", async () => {
    const stages: string[] = [];
    server.use(
      graphqlHandler({
        Core: {
          data: { r0: core("mono"), r1: null },
          errors: [{ type: "NOT_FOUND", message: "missing" }],
        },
        Blobs: {
          data: {
            r0: {
              f0: blob(JSON.stringify({ dependencies: { ioredis: "5" } })),
              f1: blob("import Redis from 'ioredis';\nredis.get(k)"),
              f2: { text: null, byteSize: 10, isBinary: true },
            },
          },
        },
      }),
      http.get(
        "https://api.github.com/repos/student/gone/git/trees/HEAD",
        () => new HttpResponse(null, { status: 404 }),
      ),
      http.get("https://api.github.com/repos/student/mono/git/trees/HEAD", () =>
        HttpResponse.json({
          truncated: true,
          tree: [
            { path: "backend/package.json", type: "blob", size: 80 },
            { path: "backend/src/cache.ts", type: "blob", size: 300 },
            { path: "backend/src", type: "tree" },
            { path: "logo.png", type: "blob", size: 900 },
          ],
        }),
      ),
    );
    const result = await new GithubClient("t").loadSnapshots(
      "student",
      ["mono", "gone"],
      rules,
      (stage, done) => stages.push(`${stage}:${done}`),
    );
    const [snap] = result.snapshots;
    expect(result.snapshots).toHaveLength(1);
    expect(snap?.manifests.map((m) => m.path)).toEqual(["package.json", "backend/package.json"]);
    expect(snap?.samples.map((s) => s.path)).toContain("backend/src/cache.ts");
    expect(snap?.readme).toContain("Setup");
    expect(snap?.commitDates).toHaveLength(2);
    expect(snap?.paths.map((p) => p.path)).not.toContain("backend/src");
    expect(result.partial).toBe(true);
    expect(result.notes.join(" ")).toMatch(/gone was not found.*partly listed/);
    expect(stages).toEqual(["fetching:0", "fetching:1", "fetching:2", "reading:0", "reading:1"]);
  });

  it("handles an empty repository without a default branch", async () => {
    server.use(
      graphqlHandler({
        Core: {
          data: {
            r0: core("blank", { defaultBranchRef: null, readme: null, npm: null, languages: null }),
          },
        },
      }),
      http.get(
        "https://api.github.com/repos/student/blank/git/trees/HEAD",
        () => new HttpResponse(null, { status: 404 }),
      ),
    );
    const { snapshots, partial } = await new GithubClient("t").loadSnapshots(
      "student",
      ["blank"],
      rules,
    );
    expect(partial).toBe(false);
    expect(snapshots[0]).toMatchObject({
      name: "blank",
      paths: [],
      commitDates: [],
      totalCommits: 0,
      languages: [],
      manifests: [],
    });
    expect(snapshots[0]?.readme).toBeUndefined();
  });

  it("propagates rate-limit errors from tree fetching and marks 5xx tree failures as partial", async () => {
    server.use(
      graphqlHandler({
        Core: { data: { r0: core("api") } },
        Blobs: { data: { r0: {} } },
      }),
      http.get(
        "https://api.github.com/repos/student/api/git/trees/HEAD",
        () =>
          new HttpResponse(null, {
            status: 403,
            headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1900000000" },
          }),
      ),
    );
    await expect(
      new GithubClient("t").loadSnapshots("student", ["api"], rules),
    ).rejects.toMatchObject({
      code: "GITHUB_RATE_LIMITED",
    });

    server.use(
      graphqlHandler({
        Core: { data: { r0: core("api") } },
        Blobs: { data: { r0: {} } },
      }),
      http.get(
        "https://api.github.com/repos/student/api/git/trees/HEAD",
        () => new HttpResponse(null, { status: 503 }),
      ),
    );
    const res = await new GithubClient("t").loadSnapshots("student", ["api"], rules);
    expect(res.partial).toBe(true);
    expect(res.notes.join(" ")).toContain("file trees could not be loaded");
  });

  it("uses REST and raw files in token-less mode (Fallback F2)", async () => {
    server.use(
      http.get("https://api.github.com/users/student", () =>
        HttpResponse.json({ type: "User", avatar_url: "a" }),
      ),
      http.get("https://api.github.com/users/student/repos", () =>
        HttpResponse.json([
          {
            name: "api",
            html_url: "https://github.com/student/api",
            pushed_at: null,
            description: null,
            fork: false,
            archived: false,
            size: 10,
            language: "JavaScript",
            default_branch: "main",
            owner: { login: "student" },
          },
        ]),
      ),
      http.get("https://api.github.com/repos/student/api/git/trees/main", () =>
        HttpResponse.json({
          truncated: false,
          tree: [{ path: "src/app.js", type: "blob", size: 40 }],
        }),
      ),
      http.get("https://raw.githubusercontent.com/student/api/HEAD/*", ({ request }) =>
        request.url.endsWith("package.json")
          ? HttpResponse.text('{"dependencies":{"express":"4"}}')
          : request.url.endsWith("app.js")
            ? HttpResponse.text("app.use(x)")
            : new HttpResponse(null, { status: 404 }),
      ),
    );
    const client = new GithubClient(undefined);
    expect(client.authenticated).toBe(false);
    expect((await client.listRepos("student")).repos[0]?.name).toBe("api");
    const result = await client.loadSnapshots("student", ["api"], rules);
    expect(result.partial).toBe(true);
    expect(result.notes[0]).toMatch(/Limited mode/);
    expect(result.snapshots[0]?.manifests[0]?.path).toBe("package.json");
    expect(result.snapshots[0]?.samples).toEqual([{ path: "src/app.js", text: "app.use(x)" }]);
  });

  it("rejects organisations in token-less mode", async () => {
    server.use(
      http.get("https://api.github.com/users/acme", () =>
        HttpResponse.json({ type: "Organization" }),
      ),
    );
    await expect(new GithubClient(undefined).listRepos("acme")).rejects.toMatchObject({
      code: "GITHUB_ORG_NOT_SUPPORTED",
    });
  });
});

describe("queries", () => {
  it("passes every name and path as a variable", () => {
    expect(coreQuery(2)).toContain("$n1: String!");
    expect(coreQuery(2)).not.toContain('name: "');
    expect(blobQuery([2, 0])).toContain("$e0_1: String!");
  });
});
