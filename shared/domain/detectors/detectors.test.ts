/**
 * @file Tests for the rule engine and its helpers, using the real knowledge-base rules.
 * Owns: glob semantics, manifest parsing, sampling budget, content matching, ladder mapping and citations.
 * Does not: test GitHub fetching (backend adapter tests do).
 * Why: the engine is the evidence a student sees; each finding must be right and cite a real file.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { loadKnowledge } from "../../knowledge/index.ts";
import type { EvidenceRule, Skill } from "../../schemas/knowledge.ts";
import {
  emptyRepo,
  emptyTests,
  expressPgApi,
  malformedManifest,
  mernRealtime,
  monorepo,
  pythonRag,
  reactSite,
  snapshot,
} from "../../../tests/fixtures/snapshots.ts";
import { distinctCommitDays, languageShares } from "./activity.ts";
import { findContent } from "./content-match.ts";
import { evaluateRepository } from "./engine.ts";
import { globToRegExp, matchesAny } from "./globs.ts";
import { indexDependencies } from "./manifests.ts";
import { readmeClaims } from "./readme.ts";
import { isSampleable, selectSampleFiles } from "./sampling.ts";

let rules: readonly EvidenceRule[];
let skills: Skill[];
beforeAll(async () => {
  const k = await loadKnowledge();
  rules = k.rules;
  skills = [...k.skills.values()];
});

const levels = (repo: Parameters<typeof evaluateRepository>[0]) => {
  const out: Record<string, string> = {};
  const rank = [
    "not-observed",
    "claimed",
    "dependency",
    "implementation",
    "tested",
    "proof-checked",
  ];
  for (const e of evaluateRepository(repo, rules).evidence) {
    if (rank.indexOf(e.level) > rank.indexOf(out[e.skillId] ?? "not-observed"))
      out[e.skillId] = e.level;
  }
  return out;
};

describe("globs", () => {
  it.each([
    ["**/*.py", "app/train.py", true],
    ["*.py", "deep/nested/x.py", true],
    ["src/**", "src/a/b.ts", true],
    ["src/**", "lib/src/a.ts", false],
    ["Dockerfile", "backend/Dockerfile", true],
    ["*.test.*", "tests/a.test.js", true],
    [".github/workflows/*.yml", ".github/workflows/ci.yml", true],
    ["file?.js", "file1.js", true],
    ["file?.js", "file12.js", false],
  ])("%s vs %s → %s", (glob, path, expected) => {
    expect(globToRegExp(glob).test(path)).toBe(expected);
  });

  it("caches compiled patterns and checks lists", () => {
    expect(globToRegExp("**/*.ts")).toBe(globToRegExp("**/*.ts"));
    expect(matchesAny("a/b.ts", ["*.py", "*.ts"])).toBe(true);
    expect(matchesAny("a/b.go", ["*.py"])).toBe(false);
  });
});

describe("manifests", () => {
  it("indexes npm, pip, pyproject and nested manifests by path", () => {
    const { byName } = indexDependencies(monorepo);
    expect(byName.get("bullmq")).toBe("backend/package.json");
    expect(byName.get("scikit-learn")).toBe("ml/pyproject.toml");
    expect(byName.get("xgboost")).toBe("ml/pyproject.toml");
    expect(byName.has("python")).toBe(false);
    expect(indexDependencies(pythonRag).byName.get("pydantic")).toBe("requirements.txt");
  });

  it("parses Maven and Go manifests", () => {
    const { byName } = indexDependencies({
      manifests: [
        {
          path: "pom.xml",
          kind: "maven",
          text: "<dependency><artifactId>spring-boot-starter-web</artifactId></dependency>",
        },
        {
          path: "go.mod",
          kind: "go",
          text: "module x\nrequire (\n\tgithub.com/redis/go-redis/v9 v9.0.0\n)\nrequire github.com/gin-gonic/gin v1.9.0",
        },
      ],
    });
    expect(byName.has("spring-boot-starter-web")).toBe(true);
    expect(byName.has("gin")).toBe(true);
    expect(byName.has("github.com/redis/go-redis/v9")).toBe(true);
  });

  it("notes malformed JSON instead of throwing, and tolerates non-object JSON", () => {
    expect(indexDependencies(malformedManifest).notes).toEqual([
      "package.json could not be parsed, so its dependencies were skipped.",
    ]);
    expect(
      indexDependencies({ manifests: [{ path: "package.json", kind: "npm", text: "[1]" }] }).byName
        .size,
    ).toBe(0);
    expect(
      indexDependencies({ manifests: [{ path: "package.json", kind: "npm", text: "null" }] }).byName
        .size,
    ).toBe(0);
  });
});

describe("sampling", () => {
  it("skips empty, oversize, binary and vendored files", () => {
    expect(isSampleable({ path: "src/a.ts", size: 10 })).toBe(true);
    expect(isSampleable({ path: "src/a.ts", size: 0 })).toBe(false);
    expect(isSampleable({ path: "src/a.ts", size: 30_001 })).toBe(false);
    expect(isSampleable({ path: "model.pkl", size: 10 })).toBe(false);
    expect(isSampleable({ path: "node_modules/x/index.js", size: 10 })).toBe(false);
  });

  it("stays within the budget on a huge tree and spreads picks across rules", () => {
    const huge = Array.from({ length: 5_000 }, (_, i) => ({ path: `src/file${i}.ts`, size: 100 }));
    const picked = selectSampleFiles([...huge, { path: "Dockerfile", size: 50 }], rules);
    expect(picked.length).toBeLessThanOrEqual(12);
    expect(picked).toContain("Dockerfile");
  });

  it("reads files whose path names a rule token before generic files (D-066)", () => {
    // Shape of a real Express repo where the JWT and bcrypt code sat after 30 alphabetically earlier files.
    const generic = Array.from({ length: 30 }, (_, i) => ({
      path: `backend/src/a${i}.js`,
      size: 100,
    }));
    const tree = [
      ...generic,
      { path: "backend/src/core/security/jwt.js", size: 300 },
      { path: "backend/src/core/security/bcrypt.js", size: 300 },
    ];
    const picked = selectSampleFiles(tree, rules);
    expect(picked).toContain("backend/src/core/security/jwt.js");
    expect(picked).toContain("backend/src/core/security/bcrypt.js");
  });

  it("does not spend implementation samples on test files or prose", () => {
    const authOnly = rules.filter((r) => r.key === "auth-code");
    const tree = [
      { path: "src/auth.test.ts", size: 100 },
      { path: "src/AUTH.md", size: 100 },
      { path: "src/auth.ts", size: 100 },
    ];
    expect(selectSampleFiles(tree, authOnly)).toEqual(["src/auth.ts"]);
  });

  it("returns nothing for an empty tree and respects a custom limit", () => {
    expect(selectSampleFiles([], rules)).toEqual([]);
    expect(selectSampleFiles(expressPgApi.paths, rules, 2)).toHaveLength(2);
  });
});

describe("content matching", () => {
  it("returns the 1-based line of the first token inside allowed paths", () => {
    const samples = [
      { path: "docs/x.md", text: "app.use(" },
      { path: "src/a.ts", text: "line1\napp.use(x)" },
    ];
    expect(findContent(samples, ["src/**"], ["app.use("])).toEqual({
      path: "src/a.ts",
      line: 2,
      token: "app.use(",
    });
    expect(findContent(samples, ["src/**"], ["nope"])).toBeNull();
  });

  it("skips tokens on comment lines and finds the first one on a code line (D-066)", () => {
    const commented = [
      "// jwt.sign the session later",
      "# jwt.sign later",
      " * jwt.sign in a doc block",
      "-- jwt.sign in SQL",
      '    "# jwt.sign in a notebook comment\\n",',
    ].join("\n");
    expect(
      findContent([{ path: "src/a.ts", text: commented }], ["src/**"], ["jwt.sign"]),
    ).toBeNull();
    const real = `${commented}\nconst token = jwt.sign(payload, key);`;
    expect(findContent([{ path: "src/a.ts", text: real }], ["src/**"], ["jwt.sign"])).toEqual({
      path: "src/a.ts",
      line: 6,
      token: "jwt.sign",
    });
  });

  it("keeps shebangs, Rust attributes and C includes as code", () => {
    const text = "#!/usr/bin/env python\n#[derive(Debug)]\n#include <redis.h>";
    expect(findContent([{ path: "a.py", text }], ["*.py"], ["python"])?.line).toBe(1);
    expect(findContent([{ path: "a.rs", text }], ["*.rs"], ["derive("])?.line).toBe(2);
    expect(findContent([{ path: "a.c", text }], ["*.c"], ["redis.h"])?.line).toBe(3);
  });
});

describe("implementation versus tests and docs (D-066)", () => {
  const authOnlyInTestsAndDocs = snapshot({
    name: "claims-only",
    paths: [
      { path: "src/auth.test.ts", size: 300 },
      { path: "src/NOTES.md", size: 300 },
      { path: "tests/test_login.py", size: 300 },
    ],
    samples: [
      {
        path: "src/auth.test.ts",
        text: "it('hashes', () => expect(bcrypt.hashSync('x')).toBeTruthy());",
      },
      { path: "src/NOTES.md", text: "Plan: use bcrypt and jwt.sign for sessions" },
      { path: "tests/test_login.py", text: "def test_login():\n    assert bcrypt" },
    ],
  });

  it("does not report an implementation from test files or prose", () => {
    const l = levels(authOnlyInTestsAndDocs);
    expect(l.authentication).toBeUndefined();
    expect(l.testing).toBe("implementation");
  });

  it("still reports the implementation once real source code uses it", () => {
    const withSource = {
      ...authOnlyInTestsAndDocs,
      paths: [...authOnlyInTestsAndDocs.paths, { path: "src/auth.ts", size: 400 }],
      samples: [
        ...authOnlyInTestsAndDocs.samples,
        { path: "src/auth.ts", text: "export const hash = (p: string) => bcrypt.hash(p, 12);" },
      ],
    };
    const found = evaluateRepository(withSource, rules).evidence.find(
      (e) => e.skillId === "authentication",
    );
    expect(found?.path).toBe("src/auth.ts");
    expect(found?.level).toBe("implementation");
  });
});

describe("evaluateRepository", () => {
  it("cites file and rule for every finding", () => {
    for (const e of evaluateRepository(expressPgApi, rules).evidence) {
      expect(e.ruleId).toBeTruthy();
      expect(e.path).toBeTruthy();
      expect(e.repo).toBe("notes-api");
      expect(e.id).toBe(`${e.ruleId}:notes-api:${e.path}`);
    }
  });

  it("grades an express+pg+jest API along the ladder", () => {
    const l = levels(expressPgApi);
    expect(l.express).toBe("tested");
    expect(l["rest-api-design"]).toBe("tested");
    expect(l.postgresql).toBe("dependency");
    expect(l.testing).toBe("implementation");
    expect(l["ci-cd"]).toBe("implementation");
    expect(l.authentication).toBe("implementation");
    expect(l["database-modelling"]).toBe("implementation");
    expect(l.redis).toBeUndefined();
    expect(
      evaluateRepository(expressPgApi, rules).evidence.filter(
        (e) => e.skillId === "express" && e.level === "dependency",
      ),
    ).toHaveLength(1);
  });

  it("does not treat a dependency alone as implementation (D-037)", () => {
    expect(levels(reactSite)["javascript-typescript"]).toBe("implementation");
    expect(levels(mernRealtime)["job-queues"]).toBe("dependency");
  });

  it("detects Python RAG signals and marks tests on implemented skills as tested", () => {
    const l = levels(pythonRag);
    expect(l.fastapi).toBe("tested");
    expect(l["retrieval-rag"]).toBe("implementation");
    expect(l["document-ingestion"]).toBe("implementation");
    expect(l.docker).toBe("implementation");
    expect(l["llm-api-integration"]).toBe("dependency");
    expect(l["model-serving"]).toBeUndefined();
  });

  it("rejects config files, agent folders and noisy keyword false positives; 1-day history is only basic git", () => {
    const configOnly = snapshot({
      name: "python-with-config",
      paths: [
        { path: "eslint.config.js", size: 400 },
        { path: ".agents/skills/demo/App.tsx", size: 800 },
        { path: ".gitignore", size: 20 },
        { path: "app/main.py", size: 600 },
      ],
      samples: [
        {
          path: "app/main.py",
          text: "from fastapi import FastAPI\napp = FastAPI()\n@app.post('/users')\ndef create():\n  context = {'ok': True}",
        },
      ],
      commitDates: ["2026-12-01T10:00:00Z"],
    });
    const l = levels(configOnly);
    expect(l["javascript-typescript"]).toBeUndefined();
    // A pushed repository is basic git use; the multi-day rule (git-history) still needs 2 days.
    expect(
      evaluateRepository(configOnly, rules).evidence.some((e) => e.ruleId === "git-history"),
    ).toBe(false);
    expect(l["model-serving"]).toBeUndefined();
    expect(l["retrieval-rag"]).toBeUndefined();

    const noisyJs = snapshot({
      name: "noisy-booking",
      paths: [{ path: "src/booking.js", size: 500 }],
      samples: [
        { path: "src/booking.js", text: "const session = stripe.checkout.sessions.create();" },
      ],
    });
    expect(levels(noisyJs).authentication).toBeUndefined();
  });

  it("ignores empty test files", () => {
    expect(levels(emptyTests).testing).toBe("dependency");
  });

  it("attributes monorepo findings to nested manifests and files", () => {
    const evidence = evaluateRepository(monorepo, rules).evidence;
    expect(evidence.find((e) => e.ruleId === "dep-queue")?.path).toBe("backend/package.json");
    expect(levels(monorepo)["job-queues"]).toBe("implementation");
    expect(levels(monorepo).redis).toBe("implementation");
  });

  it("finds MongoDB and WebSocket implementations", () => {
    const l = levels(mernRealtime);
    expect(l.mongodb).toBe("implementation");
    expect(l.websockets).toBe("implementation");
  });

  it("returns nothing for an empty repository and notes malformed manifests", () => {
    expect(evaluateRepository(emptyRepo, rules)).toEqual({ evidence: [], notes: [] });
    expect(evaluateRepository(malformedManifest, rules).notes).toHaveLength(1);
  });

  it("drops a rule whose required rule did not match", () => {
    const chained: EvidenceRule[] = [
      {
        key: "base",
        skill: "redis",
        label: "Base",
        evidenceType: "dependency",
        strength: "weak",
        weight: 1,
        dependencies: ["nothing-here"],
        caveat: "",
      },
      {
        key: "child",
        skill: "redis",
        label: "Child",
        evidenceType: "implementation",
        strength: "weak",
        weight: 1,
        pathPatterns: ["**/*.js"],
        requires: ["base"],
        caveat: "",
      },
    ];
    expect(evaluateRepository(expressPgApi, chained).evidence).toEqual([]);
  });
});

describe("rule edge cases", () => {
  const base = { label: "L", strength: "weak", weight: 1, caveat: "" } as const;

  it("upgrades a testing rule to tested when the same skill is implemented", () => {
    const custom: EvidenceRule[] = [
      {
        ...base,
        key: "impl",
        skill: "express",
        evidenceType: "implementation",
        pathPatterns: ["src/**"],
        contentPatterns: ["app.use("],
      },
      {
        ...base,
        key: "test",
        skill: "express",
        evidenceType: "testing",
        pathPatterns: ["tests/**"],
        contentPatterns: ["describe("],
      },
    ];
    const levels = evaluateRepository(expressPgApi, custom).evidence.map((e) => e.level);
    expect(levels).toEqual(["implementation", "tested"]);
  });

  it("tolerates rules missing optional lists", () => {
    const custom: EvidenceRule[] = [
      { ...base, key: "dep-none", skill: "redis", evidenceType: "dependency", pathPatterns: ["x"] },
      {
        ...base,
        key: "content-nopath",
        skill: "redis",
        evidenceType: "implementation",
        dependencies: ["x"],
        contentPatterns: ["app.use("],
      },
    ];
    expect(evaluateRepository(expressPgApi, custom).evidence).toEqual([]);
    expect(selectSampleFiles(expressPgApi.paths, custom)).toEqual([]);
  });

  it("keeps the first manifest that declares a dependency", () => {
    const { byName } = indexDependencies({
      manifests: [
        {
          path: "a/package.json",
          kind: "npm",
          text: JSON.stringify({ dependencies: { express: "1" } }),
        },
        {
          path: "b/package.json",
          kind: "npm",
          text: JSON.stringify({ dependencies: { express: "1" } }),
        },
      ],
    });
    expect(byName.get("express")).toBe("a/package.json");
  });
});

describe("readme and activity", () => {
  it("turns README mentions into claimed evidence only", () => {
    const claims = readmeClaims(expressPgApi.readme, "notes-api", skills);
    expect(claims.map((c) => c.skillId)).toEqual(
      expect.arrayContaining(["express", "postgresql", "redis"]),
    );
    expect(claims.every((c) => c.level === "claimed" && c.path === "README.md")).toBe(true);
    expect(readmeClaims(undefined, "x", skills)).toEqual([]);
  });

  it("counts distinct UTC commit days and ignores invalid dates", () => {
    expect(distinctCommitDays(["2026-01-01T23:30:00+05:30", "2026-01-01T10:00:00Z", "bad"])).toBe(
      1,
    );
    expect(distinctCommitDays(expressPgApi.commitDates)).toBe(3);
    expect(distinctCommitDays([])).toBe(0);
  });

  it("computes language shares", () => {
    expect(languageShares(reactSite.languages)).toEqual([
      { name: "TypeScript", percent: 86 },
      { name: "CSS", percent: 14 },
    ]);
    expect(languageShares([])).toEqual([]);
    expect(
      languageShares(snapshot({ name: "z", languages: [{ name: "Go", bytes: 0 }] }).languages),
    ).toEqual([]);
  });
});
