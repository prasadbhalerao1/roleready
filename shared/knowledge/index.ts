/**
 * @file Typed, validated access to the curated knowledge base.
 * Owns: loading every knowledge JSON file once, validating it with zod and indexing it by slug.
 * Does not: decide anything about a student (shared/domain does) or fetch over the network.
 * Why: D-035 — content is data; loading through schemas means a bad edit fails loudly in tests, and dynamic
 * imports let the SPA keep curriculum out of the first page load (one chunk per file).
 */
import { z } from "zod";
import catalogJson from "./catalog.json" with { type: "json" };
import {
  CatalogSchema,
  EvidenceRuleSchema,
  ProjectSchema,
  ResourceSchema,
  RoleSchema,
  SkillSchema,
  type Catalog,
  type EvidenceRule,
  type Project,
  type Resource,
  type Role,
  type Skill,
} from "../schemas/knowledge.ts";

/** The whole knowledge base, indexed for constant-time lookups. */
export interface Knowledge {
  catalog: Catalog;
  skills: ReadonlyMap<string, Skill>;
  resources: ReadonlyMap<string, Resource>;
  rules: readonly EvidenceRule[];
  roles: ReadonlyMap<string, Role>;
  projects: ReadonlyMap<string, Project>;
}

/** Role list and dataset version; small enough to ship in the first page load. */
export const catalog: Catalog = CatalogSchema.parse(catalogJson);

/**
 * Validates a JSON module's default export.
 * @param schema - Schema for the default export.
 * @param module - Value returned by a dynamic `import()`.
 * @returns The parsed default export.
 */
function parseModule<T>(schema: z.ZodType<T>, module: unknown): T {
  return z.object({ default: schema }).parse(module).default;
}

/**
 * Builds a slug-keyed map.
 * @param items - Items with a `slug`.
 * @returns Map from slug to item.
 */
function bySlug<T extends { slug: string }>(items: readonly T[]): ReadonlyMap<string, T> {
  return new Map(items.map((item) => [item.slug, item]));
}

/**
 * Loads and validates every knowledge file (no caching; see {@link loadKnowledge}).
 * @returns The indexed knowledge base.
 */
async function readKnowledge(): Promise<Knowledge> {
  const [skills, resources, rules, roles, projects] = await Promise.all([
    import("./skills.json", { with: { type: "json" } }).then((m) =>
      parseModule(z.array(SkillSchema), m),
    ),
    import("./resources.json", { with: { type: "json" } }).then((m) =>
      parseModule(z.array(ResourceSchema), m),
    ),
    import("./evidence-rules.json", { with: { type: "json" } }).then((m) =>
      parseModule(z.array(EvidenceRuleSchema), m),
    ),
    Promise.all(
      catalog.roles.map(async (role) =>
        parseModule(
          RoleSchema,
          await import(`./roles/${role.slug}.json`, { with: { type: "json" } }),
        ),
      ),
    ),
    Promise.all(
      catalog.projects.map(async (slug) =>
        parseModule(
          ProjectSchema,
          await import(`./projects/${slug}.json`, { with: { type: "json" } }),
        ),
      ),
    ),
  ]);
  return {
    catalog,
    skills: bySlug(skills),
    resources: bySlug(resources),
    rules,
    roles: bySlug(roles),
    projects: bySlug(projects),
  };
}

let cached: Promise<Knowledge> | undefined;

/**
 * Loads the knowledge base once per process (or page) and reuses it.
 * @returns The validated, indexed knowledge base.
 * @example const { roles } = await loadKnowledge(); roles.get("backend-developer")
 */
export function loadKnowledge(): Promise<Knowledge> {
  cached ??= readKnowledge();
  return cached;
}
