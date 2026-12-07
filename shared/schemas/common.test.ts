/**
 * @file Boundary tests for identifier and URL validation.
 * Owns: valid, invalid and hostile inputs for logins, repo names, slugs, https URLs and repo links.
 * Does not: test API routes (backend tests do).
 * Why: these regexes are the first line of defence against path tricks and SSRF-shaped input.
 */
import { describe, expect, it } from "vitest";
import { GithubLoginSchema, HttpsUrlSchema, RepoNameSchema, SlugSchema } from "./common.ts";
import { ProofRequestSchema } from "./proof.ts";
import { AnalyzeRequestSchema } from "./github.ts";
import { JdRequestSchema } from "./ai.ts";

const accepts = (schema: { safeParse: (v: unknown) => { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success;

describe("GithubLoginSchema", () => {
  it.each(["a", "octocat", "prasadbhalerao1", "a-b-c", "A1", "x".repeat(39)])("accepts %s", (v) => {
    expect(accepts(GithubLoginSchema, v)).toBe(true);
  });

  it.each([
    ["empty", ""],
    ["40 chars", "x".repeat(40)],
    ["leading hyphen", "-abc"],
    ["trailing hyphen", "abc-"],
    ["double hyphen", "a--b"],
    ["unicode", "prasád"],
    ["path traversal", "../etc"],
    ["slash", "a/b"],
    ["space inside", "a b"],
    ["underscore", "a_b"],
  ])("rejects %s", (_label, v) => {
    expect(accepts(GithubLoginSchema, v)).toBe(false);
  });

  it("trims surrounding whitespace before validating", () => {
    expect(GithubLoginSchema.parse("  octocat ")).toBe("octocat");
  });
});

describe("RepoNameSchema", () => {
  it.each(["roleready", "my.repo", "a_b-c", "x".repeat(100)])("accepts %s", (v) => {
    expect(accepts(RepoNameSchema, v)).toBe(true);
  });

  it.each(["", ".", "..", "a/b", "../x", "x".repeat(101), "name with space"])("rejects %j", (v) => {
    expect(accepts(RepoNameSchema, v)).toBe(false);
  });
});

describe("SlugSchema", () => {
  it.each(["backend-developer", "redis", "a1-b2"])("accepts %s", (v) => {
    expect(accepts(SlugSchema, v)).toBe(true);
  });

  it.each(["Backend", "a--b", "-a", "a_b", "", "x".repeat(65)])("rejects %j", (v) => {
    expect(accepts(SlugSchema, v)).toBe(false);
  });
});

describe("HttpsUrlSchema", () => {
  it.each(["https://example.com", "https://demo.vercel.app/path?q=1"])("accepts %s", (v) => {
    expect(accepts(HttpsUrlSchema, v)).toBe(true);
  });

  it.each([
    "http://example.com",
    "ftp://example.com",
    "javascript:alert(1)",
    "https://user:pass@example.com",
    "https://localhost",
    "not a url",
  ])("rejects %s", (v) => {
    expect(accepts(HttpsUrlSchema, v)).toBe(false);
  });
});

describe("ProofRequestSchema", () => {
  const base = { username: "octocat", projectId: "be-url-shortener" };

  it.each([
    "https://github.com/octocat/hello-world",
    "https://github.com/octocat/hello-world/",
    "https://github.com/octocat/hello-world.git",
  ])("accepts repo link %s", (repoUrl) => {
    expect(accepts(ProofRequestSchema, { ...base, repoUrl })).toBe(true);
  });

  it.each([
    "http://github.com/octocat/x",
    "https://gitlab.com/octocat/x",
    "https://github.com/octocat",
    "https://github.com/octocat/x/tree/main",
    "https://github.com.evil.com/octocat/x",
  ])("rejects repo link %s", (repoUrl) => {
    expect(accepts(ProofRequestSchema, { ...base, repoUrl })).toBe(false);
  });

  it("rejects unknown keys", () => {
    const body = { ...base, repoUrl: "https://github.com/octocat/x", admin: true };
    expect(accepts(ProofRequestSchema, body)).toBe(false);
  });
});

describe("request limits", () => {
  it("caps analysis at 10 repositories and requires at least one", () => {
    const body = (n: number) => ({
      username: "octocat",
      roleId: "backend-developer",
      repoNames: Array.from({ length: n }, (_, i) => `r${i}`),
    });
    expect(accepts(AnalyzeRequestSchema, body(10))).toBe(true);
    expect(accepts(AnalyzeRequestSchema, body(11))).toBe(false);
    expect(accepts(AnalyzeRequestSchema, body(0))).toBe(false);
  });

  it("bounds job description length to 40..12000 characters", () => {
    const jd = (n: number) => ({ roleId: "ai-engineer", text: "a".repeat(n) });
    expect(accepts(JdRequestSchema, jd(39))).toBe(false);
    expect(accepts(JdRequestSchema, jd(40))).toBe(true);
    expect(accepts(JdRequestSchema, jd(12_000))).toBe(true);
    expect(accepts(JdRequestSchema, jd(12_001))).toBe(false);
  });
});
