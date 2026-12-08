/**
 * @file Route tests for `/api/github/{repos,analyze,proof}` with a fake GitHub client, plus SSRF guard tests.
 * Owns: validation, caching (second call makes no adapter calls), NDJSON streaming, proof guards, SSRF cases.
 * Does not: hit the network.
 * Why: these are the endpoints every student journey depends on.
 */
import { describe, expect, it } from "vitest";
import { AnalysisEventSchema, AnalysisResultSchema } from "@roleready/shared/schemas/github";
import { ProofResultSchema } from "@roleready/shared/schemas/proof";
import type { RepoSnapshot } from "@roleready/shared/schemas/github";
import type { EvidenceRule } from "@roleready/shared/schemas/knowledge";
import { expressPgApi, snapshot } from "../../../../tests/fixtures/snapshots.js";
import { createApp } from "../../app.js";
import { buildConfig } from "../../platform/config/env.js";
import { createLogger } from "../../platform/lib/logger.js";
import { checkDemoUrl, isBlockedAddress, isSafeTarget } from "../../platform/lib/safe-head.js";
import { GithubClient } from "./adapter/github-client.js";
import type { RepoList } from "./adapter/snapshot-batch.js";
import { GithubService } from "./github.service.js";

/** Counts calls and serves fixtures instead of GitHub. */
class FakeGithub extends GithubClient {
  listCalls = 0;
  loadCalls = 0;
  constructor(private readonly repos: Record<string, RepoSnapshot>) {
    super("fake");
  }
  override listRepos(): Promise<RepoList> {
    this.listCalls += 1;
    const repos = Object.values(this.repos).map((r) => ({
      name: r.name,
      pushedAt: r.pushedAt,
      description: r.description,
      archived: false,
      language: "JavaScript",
      empty: false,
    }));
    return Promise.resolve({ avatarUrl: undefined, repos });
  }
  override loadSnapshots(
    _owner: string,
    names: readonly string[],
    _rules: readonly EvidenceRule[],
    onStage?: (s: "fetching" | "reading", d: number, t: number) => void,
  ) {
    this.loadCalls += 1;
    onStage?.("fetching", names.length, names.length);
    const snapshots = names.flatMap((n) => this.repos[n] ?? []);
    return Promise.resolve({ snapshots, notes: [], partial: snapshots.length < names.length });
  }
}

const ORIGIN = "https://roleready-web.vercel.app";
const config = buildConfig({
  ALLOWED_ORIGINS: ORIGIN,
  APP_URL: ORIGIN,
  RATE_LIMIT_GITHUB_PER_MIN: "50",
});
const owned = { ...expressPgApi, ownerLogin: "student" };

function setup(repos: Record<string, RepoSnapshot> = { "notes-api": owned }) {
  const fake = new FakeGithub(repos);
  const app = createApp({
    config,
    logger: createLogger("error", () => undefined),
    now: () => Date.parse("2026-12-08T00:00:00Z"),
    githubClient: fake,
    demoCheck: () => Promise.resolve("reachable"),
  });
  const post = (path: string, body: unknown, accept = "application/json") =>
    app.request(path, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", origin: ORIGIN, accept },
    });
  return { fake, post };
}

describe("GithubService.snapshotsFor", () => {
  it("keeps the requested order when some repositories come from the cache", async () => {
    const alpha = { ...owned, name: "alpha" };
    const beta = { ...owned, name: "beta" };
    const fake = new FakeGithub({ alpha, beta });
    const service = new GithubService(fake, () => Date.parse("2026-12-08T00:00:00Z"));
    await service.snapshotsFor("student", ["beta"]);
    const { snapshots } = await service.snapshotsFor("student", ["alpha", "beta"]);
    expect(snapshots.map((s) => s.name)).toEqual(["alpha", "beta"]);
    expect(fake.loadCalls).toBe(2);
  });
});

describe("POST /api/github/repos", () => {
  it("lists repositories with a default selection", async () => {
    const { post } = setup();
    const res = await post("/api/github/repos", {
      username: "student",
      roleId: "backend-developer",
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ username: "student", suggested: ["notes-api"] });
  });

  it.each([{ username: "-bad" }, { username: "ok", extra: 1 }, {}, { username: "a".repeat(40) }])(
    "rejects %j with 400",
    async (body) => {
      expect((await setup().post("/api/github/repos", body)).status).toBe(400);
    },
  );
});

describe("POST /api/github/analyze", () => {
  const body = { username: "student", roleId: "backend-developer", repoNames: ["notes-api"] };

  it("returns a valid analysis with cited evidence and caches snapshots", async () => {
    const { post, fake } = setup();
    const first = AnalysisResultSchema.parse(
      await (await post("/api/github/analyze", body)).json(),
    );
    expect(first.evidence.length).toBeGreaterThan(5);
    expect(first.evidence.every((e) => e.ruleId && e.path)).toBe(true);
    expect(first.repos[0]).toMatchObject({ name: "notes-api", distinctCommitDays: 3 });
    await post("/api/github/analyze", body);
    expect(fake.loadCalls).toBe(1);
    expect(fake.listCalls).toBe(1);
  });

  it("streams progress and the result as NDJSON", async () => {
    const res = await setup().post("/api/github/analyze", body, "application/x-ndjson");
    expect(res.headers.get("content-type")).toContain("application/x-ndjson");
    const events = (await res.text())
      .trim()
      .split("\n")
      .map((l) => AnalysisEventSchema.parse(JSON.parse(l)));
    expect(events.map((e) => (e.type === "progress" ? e.stage : e.type))).toEqual([
      "listing",
      "fetching",
      "mapping",
      "mapping",
      "result",
    ]);
  });

  it("streams an error line for an unknown role", async () => {
    const res = await setup().post(
      "/api/github/analyze",
      { ...body, roleId: "astronaut" },
      "application/x-ndjson",
    );
    const last = (await res.text()).trim().split("\n").at(-1) ?? "{}";
    expect(JSON.parse(last)).toMatchObject({ type: "error", code: "UNKNOWN_ROLE" });
    expect(
      (await setup().post("/api/github/analyze", { ...body, roleId: "astronaut" })).status,
    ).toBe(400);
  });

  it.each([
    { ...body, repoNames: [] },
    { ...body, repoNames: Array(11).fill("a") },
    { ...body, repoNames: ["../etc"] },
  ])("rejects invalid repo lists", async (bad) => {
    expect((await setup().post("/api/github/analyze", bad)).status).toBe(400);
  });
});

describe("POST /api/github/proof", () => {
  const proof = {
    username: "student",
    projectId: "be-notes-api",
    repoUrl: "https://github.com/student/notes-api",
  };

  it("evaluates the repository and bypasses the list cache for fresh pushes", async () => {
    const { post, fake } = setup();
    const result = ProofResultSchema.parse(
      await (
        await post("/api/github/proof", { ...proof, demoUrl: "https://notes.example.com" })
      ).json(),
    );
    expect(result.guardFailures).toEqual([]);
    expect(result.criteria.find((c) => c.id === "proof.deployed")?.status).toBe("found");
    await post("/api/github/proof", proof);
    expect(fake.listCalls).toBe(2);
  });

  it("reports an ownership guard failure instead of upgrading", async () => {
    const res = await setup().post("/api/github/proof", { ...proof, username: "someone-else" });
    expect(ProofResultSchema.parse(await res.json())).toMatchObject({
      guardFailures: ["guard.owner"],
      upgradesSkills: false,
    });
  });

  it("returns 404 for a missing repository and 400 for unknown projects or bad links", async () => {
    const { post } = setup({});
    expect((await post("/api/github/proof", proof)).status).toBe(404);
    expect((await post("/api/github/proof", { ...proof, projectId: "nope" })).status).toBe(400);
    expect(
      (await post("/api/github/proof", { ...proof, repoUrl: "https://gitlab.com/a/b" })).status,
    ).toBe(400);
    expect(
      (await post("/api/github/proof", { ...proof, demoUrl: "http://insecure.example" })).status,
    ).toBe(400);
  });
});

describe("SSRF guard", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.5.4",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
  ])("blocks %s", (ip) => {
    expect(isBlockedAddress(ip)).toBe(true);
  });

  it("allows public addresses", () => {
    expect(isBlockedAddress("8.8.8.8")).toBe(false);
    expect(isBlockedAddress("2606:4700::1111")).toBe(false);
  });

  it("rejects non-https, credentials and private literals before any request", async () => {
    expect(await isSafeTarget(new URL("http://example.com"))).toBe(false);
    expect(await isSafeTarget(new URL("https://u:p@example.com"))).toBe(false);
    expect(await isSafeTarget(new URL("https://127.0.0.1"))).toBe(false);
    expect(await isSafeTarget(new URL("https://[::1]"))).toBe(false);
    expect(await isSafeTarget(new URL("https://8.8.8.8"))).toBe(true);
    expect(await isSafeTarget(new URL("https://no-such-host.invalid"))).toBe(false);
  });

  it("re-validates redirects and treats failures as unreachable", async () => {
    const redirectTo =
      (location: string, status = 302) =>
      () =>
        Promise.resolve(new Response(null, { status, headers: { location } }));
    expect(
      await checkDemoUrl("https://8.8.8.8", redirectTo("https://169.254.169.254/latest")),
    ).toBe("unreachable");
    expect(
      await checkDemoUrl("https://8.8.8.8", () =>
        Promise.resolve(new Response(null, { status: 200 })),
      ),
    ).toBe("reachable");
    expect(
      await checkDemoUrl("https://8.8.8.8", () =>
        Promise.resolve(new Response(null, { status: 500 })),
      ),
    ).toBe("unreachable");
    expect(await checkDemoUrl("https://8.8.8.8", () => Promise.reject(new Error("down")))).toBe(
      "unreachable",
    );
    expect(await checkDemoUrl("https://8.8.8.8", redirectTo("https://8.8.4.4/"))).toBe(
      "unreachable",
    );
    expect(await checkDemoUrl("https://8.8.8.8", redirectTo("http://[::invalid"))).toBe(
      "unreachable",
    );
    expect(await checkDemoUrl("not a url")).toBe("unreachable");
  });

  it("keeps fixtures honest", () => {
    expect(snapshot({ name: "x" }).paths).toEqual([]);
  });
});
