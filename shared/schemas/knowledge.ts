/**
 * @file Schemas for the curated knowledge base in `shared/knowledge/` (roles, skills, resources, rules, projects).
 * Owns: the shape every knowledge JSON file must satisfy.
 * Does not: load files (knowledge/index.ts) or check cross-references (knowledge.test.ts does).
 * Why: D-035 - curriculum is content-as-code; schemas make a bad edit fail CI instead of breaking the UI.
 */
import { z } from "zod";
import { SlugSchema } from "./common.ts";

/** Broad skill area used for grouping and colour. */
export const SkillCategorySchema = z.enum([
  "foundations",
  "programming",
  "web",
  "backend",
  "data",
  "quality",
  "security",
  "devops",
  "architecture",
  "ai-engineering",
  "machine-learning",
  "mlops",
]);

/** A learnable skill. */
export const SkillSchema = z.strictObject({
  slug: SlugSchema,
  name: z.string().min(2).max(60),
  description: z.string().min(10).max(300),
  category: SkillCategorySchema,
  aliases: z.array(z.string().min(1).max(40)),
  prerequisites: z.array(
    z.strictObject({ slug: SlugSchema, strength: z.enum(["required", "recommended"]) }),
  ),
  estimatedHours: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  /** False when code cannot show the skill (e.g. probability theory); the UI says so instead of "not observed". */
  detectable: z.boolean(),
  tasks: z.array(z.string().min(10).max(200)).length(3),
  resourceSlugs: z.array(SlugSchema),
});

/** A free or audit-able learning resource. */
export const ResourceSchema = z.strictObject({
  slug: SlugSchema,
  title: z.string().max(120),
  provider: z.string().max(120),
  type: z.enum(["course", "documentation", "tutorial", "video", "playlist", "interactive"]),
  url: z.url({ protocol: /^https$/ }),
  costStatus: z.enum(["free", "audit-or-paid"]),
  level: z.enum(["beginner", "intermediate", "advanced", "all"]),
  notes: z.string().max(400),
  skillSlugs: z.array(SlugSchema).min(1),
  /** ISO date of the last successful link check, or null when never checked by scripts/verify-resources.mjs. */
  lastVerifiedAt: z.iso.date().nullable(),
});

/** A detector rule interpreted by shared/domain/detectors/engine.ts (IMPLEMENTATION §3.3). */
export const EvidenceRuleSchema = z
  .strictObject({
    key: SlugSchema,
    skill: SlugSchema,
    label: z.string().max(120),
    evidenceType: z.enum(["dependency", "implementation", "testing", "workflow", "artifact"]),
    strength: z.enum(["weak", "medium", "strong"]),
    weight: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    dependencies: z.array(z.string().min(1).max(80)).optional(),
    pathPatterns: z.array(z.string().min(1).max(120)).optional(),
    excludePathPatterns: z.array(z.string().min(1).max(120)).optional(),
    contentPatterns: z.array(z.string().min(2).max(120)).optional(),
    requires: z.array(SlugSchema).optional(),
    minCommitDays: z.number().int().positive().optional(),
    caveat: z.string().max(300),
  })
  .refine(
    (rule) => (rule.dependencies?.length ?? 0) + (rule.pathPatterns?.length ?? 0) > 0,
    "A rule needs dependencies or path patterns",
  );

/** One requirement of a role. */
export const RoleRequirementSchema = z.strictObject({
  skillSlug: SlugSchema,
  tier: z.enum(["core", "supporting", "advanced"]),
  importance: z.number().int().min(1).max(5),
  targetLevel: z.enum(["awareness", "working", "strong"]),
  why: z.string().min(20).max(260),
});

/** A target role with its ordered learning phases. */
export const RoleSchema = z.strictObject({
  slug: SlugSchema,
  name: z.string().max(60),
  summary: z.string().max(300),
  languages: z.array(z.string()),
  phases: z
    .array(
      z.strictObject({
        id: SlugSchema,
        title: z.string().max(60),
        summary: z.string().max(240),
        skillSlugs: z.array(SlugSchema).min(1),
      }),
    )
    .min(4)
    .max(6),
  requirements: z.array(RoleRequirementSchema).min(1),
});

/** How a project proof criterion recognises a signal. */
export const MatcherSchema = z.union([
  z.strictObject({ dep: z.string().min(1).max(80) }),
  z.strictObject({ path: z.string().min(1).max(120) }),
  z.strictObject({ readmeTerm: z.string().min(2).max(60) }),
]);

/** A milestone with acceptance criteria kept separate from tasks. */
export const MilestoneSchema = z.strictObject({
  seq: z.number().int().positive(),
  title: z.string().max(80),
  description: z.string().max(300),
  tasks: z.array(z.string().max(200)).min(2),
  acceptanceCriteria: z
    .array(
      z.strictObject({
        criterion: z.string().max(200),
        verification: z.enum(["automated-test", "manual-review", "metric", "demo"]),
      }),
    )
    .min(1),
});

/** A recommended project brief. */
export const ProjectSchema = z.strictObject({
  slug: SlugSchema,
  title: z.string().max(80),
  roleSlugs: z.array(SlugSchema).min(1),
  type: z.enum(["practice", "industry"]),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  hours: z.number().int().positive(),
  problem: z.string().max(400),
  outcome: z.string().max(300),
  scope: z.string().max(500),
  techSummary: z.string().max(200),
  skills: z.array(
    z.strictObject({ slug: SlugSchema, coverage: z.enum(["primary", "supporting"]) }),
  ),
  milestones: z.array(MilestoneSchema).min(3),
  stretchGoals: z.array(z.string().max(200)),
  proofCriteria: z
    .array(
      z.strictObject({
        id: SlugSchema,
        label: z.string().max(120),
        skillSlugs: z.array(SlugSchema),
        anyOf: z.array(MatcherSchema).min(1),
      }),
    )
    .min(2),
  datasetUrl: z.url({ protocol: /^https$/ }).optional(),
});

/** Dataset metadata and the role list (small enough for the first page load). */
export const CatalogSchema = z.strictObject({
  datasetVersion: z.string(),
  generatedAt: z.iso.date(),
  roles: z.array(z.strictObject({ slug: SlugSchema, name: z.string(), summary: z.string() })),
  /** Project file names; adding a project = adding its JSON file and listing it here. */
  projects: z.array(SlugSchema),
});

/** Inferred types. */
export type SkillCategory = z.infer<typeof SkillCategorySchema>;
export type Skill = z.infer<typeof SkillSchema>;
export type Resource = z.infer<typeof ResourceSchema>;
export type EvidenceRule = z.infer<typeof EvidenceRuleSchema>;
export type RoleRequirement = z.infer<typeof RoleRequirementSchema>;
export type Role = z.infer<typeof RoleSchema>;
export type Matcher = z.infer<typeof MatcherSchema>;
export type Milestone = z.infer<typeof MilestoneSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Catalog = z.infer<typeof CatalogSchema>;
