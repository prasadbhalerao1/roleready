/**
 * @file Tests for Proof Check guards, criteria, the 70% threshold, proof evidence and receipt encoding.
 * Owns: owner/fork guards, generic and data criteria, boundary 69/70/71%, commit-spread timezones, tampering.
 * Does not: test the demo URL network check (backend safe-head tests do).
 * Why: a Proof Check upgrades skills to the top of the ladder; it must be strict and impossible to forge.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { snapshot } from "../../../tests/fixtures/snapshots.ts";
import { loadKnowledge } from "../../knowledge/index.ts";
import type { Project } from "../../schemas/knowledge.ts";
import { decodeReceipt, encodeReceipt, toReceipt } from "../receipt/codec.ts";
import { genericCriteria, matchMatcher } from "./criteria.ts";
import { evaluateProof, proofEvidence, UPGRADE_THRESHOLD } from "./evaluate.ts";
import { checkGuards, GUARD_NOT_FORK, GUARD_OWNER } from "./guards.ts";
import { indexDependencies } from "../detectors/manifests.ts";

let limiter: Project;
beforeAll(async () => {
  const project = (await loadKnowledge()).projects.get("be-api-rate-limiter");
  if (!project) throw new Error("project missing");
  limiter = project;
});

const now = "2026-12-08T08:00:00.000Z";
const strong = snapshot({
  name: "rate-limiter",
  ownerLogin: "Student",
  readme:
    "# Rate limiter\n## Setup\nnpm i\n## Usage\nReturns 429 with Retry-After.\n## Testing\nnpm test\nLoad test: autocannon",
  manifests: [
    { path: "package.json", kind: "npm", text: JSON.stringify({ dependencies: { ioredis: "5" } }) },
  ],
  paths: [
    { path: "src/token-bucket-limiter.ts", size: 900 },
    { path: "tests/limiter.test.ts", size: 700 },
    { path: ".github/workflows/ci.yml", size: 300 },
    { path: "Dockerfile", size: 200 },
  ],
  commitDates: ["2026-12-01T18:00:00Z", "2026-12-02T09:00:00+05:30", "2026-12-04T10:00:00Z"],
});

describe("guards", () => {
  it("passes for the owner (case-insensitive) and a non-fork", () => {
    expect(checkGuards(strong, "student")).toEqual([]);
  });

  it("fails for someone else's repository and for forks", () => {
    expect(checkGuards({ ownerLogin: "other", isFork: true }, "student")).toEqual([
      GUARD_OWNER,
      GUARD_NOT_FORK,
    ]);
  });
});

describe("evaluateProof", () => {
  it("finds every criterion in a well-built project and upgrades its skills", () => {
    const result = evaluateProof({
      project: limiter,
      snapshot: strong,
      username: "student",
      demo: "reachable",
      now,
    });
    expect(result.summary).toEqual({ found: result.criteria.length, partial: 0, missing: 0 });
    expect(result.upgradesSkills).toBe(true);
    expect(result.upgradedSkillIds).toEqual(
      expect.arrayContaining(["redis", "testing", "ci-cd", "docker", "http"]),
    );
    expect(result.checkedAt).toBe(now);
    expect(result.criteria.find((c) => c.id === "redis-client")?.citations).toEqual([
      { path: "package.json" },
    ]);
  });

  it("blocks upgrades when a guard fails, even with every criterion found", () => {
    const result = evaluateProof({
      project: limiter,
      snapshot: { ...strong, isFork: true },
      username: "student",
      demo: "reachable",
      now,
    });
    expect(result.guardFailures).toEqual([GUARD_NOT_FORK]);
    expect(result.upgradesSkills).toBe(false);
    expect(proofEvidence(result)).toEqual([]);
  });

  it("reports an empty repository as missing everything", () => {
    const result = evaluateProof({
      project: limiter,
      snapshot: snapshot({ name: "x" }),
      username: "student",
      demo: "absent",
      now,
    });
    expect(result.summary.found).toBe(0);
    expect(result.upgradesSkills).toBe(false);
  });

  it.each([
    [0.69, false],
    [0.7, true],
    [0.71, true],
  ])("threshold boundary: %s found → upgrade %s", (share, upgrades) => {
    expect(share >= UPGRADE_THRESHOLD).toBe(upgrades);
  });

  it("applies the threshold to real results: 7/10 upgrades, 6/10 does not", () => {
    const base = evaluateProof({
      project: limiter,
      snapshot: strong,
      username: "student",
      demo: "reachable",
      now,
    });
    expect(base.criteria).toHaveLength(10);
    const withoutDocker = { ...strong, paths: strong.paths.filter((p) => p.path !== "Dockerfile") };
    const seven = evaluateProof({
      project: limiter,
      snapshot: { ...withoutDocker, readme: "# x\n## Setup\n## Usage\nRetry-After" },
      username: "student",
      demo: "absent",
      now,
    });
    expect(seven.summary.found).toBe(7);
    expect(seven.upgradesSkills).toBe(true);
    const six = evaluateProof({
      project: limiter,
      snapshot: { ...withoutDocker, readme: "# x\n## Setup\n## Usage" },
      username: "student",
      demo: "absent",
      now,
    });
    expect(six.summary.found).toBe(6);
    expect(six.upgradesSkills).toBe(false);
  });

  it("blocks upgrades when 70% overall passes on generic checks alone with zero project criteria", async () => {
    const eda = (await loadKnowledge()).projects.get("ml-churn-eda");
    if (!eda) throw new Error("eda project missing");
    const genericOnly = snapshot({
      name: "generic-only",
      ownerLogin: "student",
      readme: "# App\n## Setup\nnpm i\n## Usage\nnode index.js",
      paths: [
        { path: "tests/a.test.js", size: 200 },
        { path: ".github/workflows/ci.yml", size: 200 },
      ],
      samples: [
        { path: "tests/a.test.js", text: "test('ok', () => expect(1).toBe(1));" },
        { path: ".github/workflows/ci.yml", text: "run: npm test" },
      ],
      commitDates: ["2026-12-01T10:00:00Z", "2026-12-02T10:00:00Z", "2026-12-03T10:00:00Z"],
    });
    const result = evaluateProof({
      project: eda,
      snapshot: genericOnly,
      username: "student",
      demo: "reachable",
      now,
    });
    expect(result.summary.found).toBe(5);
    expect(result.criteria).toHaveLength(7);
    expect(result.upgradesSkills).toBe(false);
    expect(result.upgradedSkillIds).toEqual([]);
  });
});

describe("generic criteria", () => {
  const status = (
    s: ReturnType<typeof snapshot>,
    demo: "reachable" | "unreachable" | "absent" = "absent",
  ) => Object.fromEntries(genericCriteria(s, demo).map((c) => [c.id, c.status]));

  it("grades commit spread by distinct UTC days (timezones fold correctly)", () => {
    const at = (...dates: string[]) =>
      status(snapshot({ name: "s", commitDates: dates }))["proof.commit-spread"];
    expect(at("2026-12-01T10:00:00Z")).toBe("missing");
    expect(at("2026-12-01T23:30:00Z", "2026-12-02T04:00:00+05:30")).toBe("missing");
    expect(at("2026-12-01T10:00:00Z", "2026-12-02T10:00:00Z")).toBe("partial");
    expect(at("2026-12-01T10:00:00Z", "2026-12-02T10:00:00Z", "2026-12-03T10:00:00Z")).toBe(
      "found",
    );
  });

  it("ignores empty test files and grades README sections and the demo", () => {
    const s = snapshot({
      name: "s",
      readme: "## Installation",
      paths: [{ path: "tests/a.test.ts", size: 0 }],
    });
    expect(status(s)).toMatchObject({
      "proof.tests-present": "missing",
      "proof.readme-sections": "partial",
      "proof.deployed": "missing",
    });
    expect(status(snapshot({ name: "s" }), "unreachable")["proof.deployed"]).toBe("partial");
    expect(status(snapshot({ name: "s" }))["proof.readme-sections"]).toBe("missing");
  });

  it("grades sampled test or CI files without assertions or checks as partial", () => {
    const hollow = snapshot({
      name: "hollow",
      paths: [
        { path: "tests/a.test.ts", size: 120 },
        { path: ".github/workflows/ci.yml", size: 80 },
      ],
      samples: [
        { path: "tests/a.test.ts", text: "// placeholder test file" },
        {
          path: ".github/workflows/ci.yml",
          text: "name: empty\non: push\njobs:\n  noop:\n    steps: []",
        },
      ],
    });
    expect(status(hollow)).toMatchObject({
      "proof.tests-present": "partial",
      "proof.ci": "partial",
    });
  });

  it("matches dependency, path and README matchers", () => {
    const deps = indexDependencies(strong);
    expect(matchMatcher({ dep: "IOREDIS" }, strong, deps)).toBe("package.json");
    expect(matchMatcher({ path: "**/*limiter*" }, strong, deps)).toBe(
      "src/token-bucket-limiter.ts",
    );
    expect(matchMatcher({ readmeTerm: "retry-after" }, strong, deps)).toBe("README.md");
    expect(matchMatcher({ readmeTerm: "x" }, snapshot({ name: "n" }), deps)).toBeNull();
    expect(matchMatcher({ path: "nope" }, strong, deps)).toBeNull();
    expect(matchMatcher({ dep: "nope" }, strong, deps)).toBeNull();
    expect(
      matchMatcher(
        { path: "**/*limiter*" },
        snapshot({ name: "n", paths: [{ path: "node_modules/x/limiter.js", size: 50 }] }),
        deps,
      ),
    ).toBeNull();
  });
});

describe("proof evidence and receipts", () => {
  it("turns an upgrading result into proof-checked evidence with citations", () => {
    const result = evaluateProof({
      project: limiter,
      snapshot: strong,
      username: "student",
      demo: "reachable",
      now,
    });
    const evidence = proofEvidence(result);
    expect(evidence.every((e) => e.level === "proof-checked" && e.source === "proof-check")).toBe(
      true,
    );
    expect(evidence.find((e) => e.skillId === "redis")?.path).toBe("package.json");
  });

  it("round-trips a receipt and rejects tampering, junk and oversize links", () => {
    const result = evaluateProof({
      project: limiter,
      snapshot: strong,
      username: "student",
      demo: "reachable",
      now,
    });
    const receipt = toReceipt(result, "student", "backend-developer");
    const encoded = encodeReceipt(receipt);
    expect(decodeReceipt(encoded)).toEqual(receipt);
    const tampered = encodeURIComponent(JSON.stringify({ ...receipt, verified: true }));
    expect(decodeReceipt(tampered)).toBeNull();
    expect(decodeReceipt("%E0%A4%A")).toBeNull();
    expect(decodeReceipt("not json")).toBeNull();
    expect(decodeReceipt("")).toBeNull();
    expect(decodeReceipt("a".repeat(5000))).toBeNull();
  });

  it("refuses to encode an oversized receipt", () => {
    const result = evaluateProof({
      project: limiter,
      snapshot: strong,
      username: "student",
      demo: "reachable",
      now,
    });
    const big = {
      ...toReceipt(result, "student", "backend-developer"),
      criteria: Array.from({ length: 20 }, (_, i) => ({
        id: `c${i}`,
        label: "x".repeat(200),
        status: "found" as const,
      })),
    };
    expect(() => encodeReceipt(big)).toThrow(RangeError);
  });
});
