/**
 * @file Integrity suite for the curated knowledge base.
 * Owns: schema validity, unique slugs, resolvable references, an acyclic prerequisite graph, role closure,
 * phase order, project completeness and compilable rule patterns.
 * Does not: test decision logic (shared/domain tests do).
 * Why: D-035 - a content edit that breaks a reference or creates a cycle must fail CI, not the student's roadmap.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { catalog as unvalidatedCatalog } from "./catalog.ts";
import { loadKnowledge, type Knowledge } from "./index.ts";
import type { Project } from "../schemas/knowledge.ts";

let k: Knowledge;
beforeAll(async () => {
  k = await loadKnowledge();
});

/**
 * Depth-first search for a cycle in the skill prerequisite graph.
 * @param knowledge - Loaded knowledge base.
 * @returns The first cycle as a slug path, or null when the graph is acyclic.
 */
function findCycle(knowledge: Knowledge): string[] | null {
  const state = new Map<string, "visiting" | "done">();
  const visit = (slug: string, path: string[]): string[] | null => {
    if (state.get(slug) === "done") return null;
    if (state.get(slug) === "visiting") return [...path, slug];
    state.set(slug, "visiting");
    for (const pre of knowledge.skills.get(slug)?.prerequisites ?? []) {
      const cycle = visit(pre.slug, [...path, slug]);
      if (cycle) return cycle;
    }
    state.set(slug, "done");
    return null;
  };
  for (const slug of knowledge.skills.keys()) {
    const cycle = visit(slug, []);
    if (cycle) return cycle;
  }
  return null;
}

/**
 * Required prerequisite slugs of a skill.
 * @param slug - Skill slug.
 * @returns Slugs of prerequisites marked "required".
 */
function requiredPrerequisites(slug: string): string[] {
  return (k.skills.get(slug)?.prerequisites ?? [])
    .filter((p) => p.strength === "required")
    .map((p) => p.slug);
}

/**
 * Libraries each skill's dependency rules accept.
 * @param knowledge - Loaded knowledge base.
 * @returns Skill slug to accepted package names.
 */
function dependenciesBySkill(knowledge: Knowledge): Map<string, Set<string>> {
  const bySkill = new Map<string, Set<string>>();
  for (const rule of knowledge.rules.filter((r) => r.evidenceType === "dependency"))
    bySkill.set(
      rule.skill,
      new Set([...(bySkill.get(rule.skill) ?? []), ...(rule.dependencies ?? [])]),
    );
  return bySkill;
}

/**
 * A criterion's skill and libraries when it checks only libraries for exactly one skill.
 * @param criterion - Proof criterion.
 * @returns The skill and package names, or undefined for any other criterion.
 */
function libraryOnlyCheck(
  criterion: Project["proofCriteria"][number],
): { skill: string; deps: string[] } | undefined {
  const [skill, ...others] = criterion.skillSlugs;
  const deps = criterion.anyOf.flatMap((m) => ("dep" in m ? [m.dep] : []));
  if (skill === undefined || others.length > 0 || deps.length !== criterion.anyOf.length)
    return undefined;
  return { skill, deps };
}

describe("knowledge base", () => {
  it("loads the expected volume of curated content", () => {
    expect(k.roles.size).toBe(3);
    expect(k.skills.size).toBeGreaterThanOrEqual(58);
    expect(k.projects.size).toBe(16);
    expect(k.rules.length).toBeGreaterThanOrEqual(80);
    expect(k.resources.size).toBeGreaterThanOrEqual(31);
  });

  it("has unique rule keys", () => {
    const keys = k.rules.map((rule) => rule.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("resolves every skill prerequisite and resource reference", () => {
    for (const skill of k.skills.values()) {
      for (const pre of skill.prerequisites)
        expect(k.skills.has(pre.slug), `${skill.slug} → ${pre.slug}`).toBe(true);
      for (const res of skill.resourceSlugs)
        expect(k.resources.has(res), `${skill.slug} → ${res}`).toBe(true);
    }
    for (const resource of k.resources.values()) {
      for (const slug of resource.skillSlugs)
        expect(k.skills.has(slug), `${resource.slug} → ${slug}`).toBe(true);
    }
  });

  it("has an acyclic prerequisite graph", () => {
    expect(findCycle(k)).toBeNull();
  });

  it("lists every catalogued role and project file", () => {
    expect([...k.roles.keys()].sort()).toEqual(k.catalog.roles.map((r) => r.slug).sort());
    expect([...k.projects.keys()].sort()).toEqual([...k.catalog.projects].sort());
  });

  it("serves the landing the same catalog the validated loader parses", () => {
    expect(unvalidatedCatalog).toEqual(k.catalog);
  });
});

describe("roles", () => {
  it("require only existing skills, once each", () => {
    for (const role of k.roles.values()) {
      const slugs = role.requirements.map((r) => r.skillSlug);
      expect(new Set(slugs).size, role.slug).toBe(slugs.length);
      for (const slug of slugs) expect(k.skills.has(slug), `${role.slug} → ${slug}`).toBe(true);
    }
  });

  it("contain every required prerequisite of their own skills (role closure)", () => {
    for (const role of k.roles.values()) {
      const required = new Set(role.requirements.map((r) => r.skillSlug));
      for (const slug of required) {
        for (const pre of requiredPrerequisites(slug)) {
          expect(required.has(pre), `${role.slug}: ${slug} needs ${pre}`).toBe(true);
        }
      }
    }
  });

  it("place each required skill in exactly one phase, after its prerequisites", () => {
    for (const role of k.roles.values()) {
      const phaseOf = new Map<string, number>();
      role.phases.forEach((phase, index) => {
        for (const slug of phase.skillSlugs) {
          expect(phaseOf.has(slug), `${role.slug}: ${slug} in two phases`).toBe(false);
          phaseOf.set(slug, index);
        }
      });
      expect([...phaseOf.keys()].sort()).toEqual(role.requirements.map((r) => r.skillSlug).sort());
      for (const [slug, index] of phaseOf) {
        for (const pre of requiredPrerequisites(slug)) {
          expect(phaseOf.get(pre) ?? -1, `${role.slug}: ${slug} after ${pre}`).toBeLessThanOrEqual(
            index,
          );
        }
      }
    }
  });

  it("explain every requirement with a role-specific sentence", () => {
    for (const role of k.roles.values()) {
      for (const req of role.requirements) expect(req.why).not.toMatch(/is used in this role/i);
    }
  });
});

describe("projects", () => {
  it("accept every library the evidence rules accept for a library-only criterion's skill", () => {
    // A criterion that listed fewer libraries than the rule for the same skill failed real repos (kafkajs for queues,
    // @google/genai for LLM calls), so the rules are the single source of truth for accepted libraries.
    const ruleDeps = dependenciesBySkill(k);
    for (const project of k.projects.values())
      for (const criterion of project.proofCriteria) {
        const check = libraryOnlyCheck(criterion);
        if (!check) continue;
        const missing = [...(ruleDeps.get(check.skill) ?? [])].filter(
          (d) => !check.deps.includes(d),
        );
        expect(missing, `${project.slug}/${criterion.id}`).toEqual([]);
      }
  });

  it("reference existing roles and skills", () => {
    for (const project of k.projects.values()) {
      for (const role of project.roleSlugs)
        expect(k.roles.has(role), `${project.slug} → ${role}`).toBe(true);
      const skills = [
        ...project.skills.map((s) => s.slug),
        ...project.proofCriteria.flatMap((c) => c.skillSlugs),
      ];
      for (const slug of skills) expect(k.skills.has(slug), `${project.slug} → ${slug}`).toBe(true);
    }
  });

  it("give industry projects six milestones, four proof criteria and stretch goals", () => {
    for (const project of k.projects.values()) {
      if (project.type !== "industry") continue;
      expect(project.milestones, project.slug).toHaveLength(6);
      expect(project.proofCriteria.length, project.slug).toBeGreaterThanOrEqual(4);
      expect(project.stretchGoals.length, project.slug).toBeGreaterThanOrEqual(2);
    }
  });

  it("number milestones 1..n and give every milestone acceptance criteria", () => {
    for (const project of k.projects.values()) {
      expect(project.milestones.map((m) => m.seq)).toEqual(project.milestones.map((_, i) => i + 1));
      for (const milestone of project.milestones)
        expect(milestone.acceptanceCriteria.length).toBeGreaterThan(0);
    }
  });

  it("give each role at least one industry project", () => {
    for (const role of k.roles.keys()) {
      const industry = [...k.projects.values()].filter(
        (p) => p.type === "industry" && p.roleSlugs.includes(role),
      );
      expect(industry.length, role).toBeGreaterThan(0);
    }
  });
});

describe("evidence rules", () => {
  it("target existing skills and existing required rules", () => {
    const keys = new Set(k.rules.map((rule) => rule.key));
    for (const rule of k.rules) {
      expect(k.skills.has(rule.skill), `${rule.key} → ${rule.skill}`).toBe(true);
      for (const req of rule.requires ?? [])
        expect(keys.has(req), `${rule.key} requires ${req}`).toBe(true);
    }
  });

  it("cover every detectable skill with at least one rule", () => {
    const covered = new Set(k.rules.map((rule) => rule.skill));
    const uncovered = [...k.skills.values()]
      .filter((s) => s.detectable && !covered.has(s.slug))
      .map((s) => s.slug);
    expect(uncovered).toEqual([]);
  });

  it("only use dependency lists on dependency rules", () => {
    for (const rule of k.rules) {
      if (rule.evidenceType === "dependency")
        expect(rule.dependencies?.length, rule.key).toBeGreaterThan(0);
    }
  });
});
