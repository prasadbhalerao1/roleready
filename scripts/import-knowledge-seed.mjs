/**
 * @file One-off importer: curated seed (research/knowledge-seed/roleready_seed.json) → shared/knowledge/*.json.
 * Owns: the mechanical mapping of seed fields to the knowledge schemas (renames, enum normalisation, joins).
 * Does not: write hand-authored content (tasks, role-specific "why", phases, milestones, proof criteria); those
 * were completed by hand after the first import and live only in shared/knowledge.
 * Why: committed for traceability of where the curriculum came from. Re-running overwrites the hand-completed
 * files, so it refuses unless `--force` is passed.
 *
 * Usage: node scripts/import-knowledge-seed.mjs --force
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const SEED = "research/knowledge-seed/roleready_seed.json";
const OUT = "shared/knowledge";

const CATEGORY = {
  foundations: "foundations",
  programming: "programming",
  software_engineering: "foundations",
  web: "web",
  backend: "backend",
  python_backend: "backend",
  data: "data",
  quality: "quality",
  security: "security",
  devops: "devops",
  architecture: "architecture",
  ai_engineering: "ai-engineering",
  machine_learning: "machine-learning",
  mlops: "mlops",
};
const RESOURCE_TYPE = {
  course: "course",
  microcourse: "course",
  documentation: "documentation",
  documentation_course: "documentation",
  documentation_tutorial: "tutorial",
  interactive_tutorial: "interactive",
  youtube_video: "video",
  youtube_playlist: "playlist",
};

if (existsSync(`${OUT}/skills.json`) && !process.argv.includes("--force")) {
  console.error(
    "shared/knowledge already exists and contains hand-completed content. Pass --force to overwrite.",
  );
  process.exit(1);
}

const seed = JSON.parse(readFileSync(SEED, "utf8"));
const write = (file, value) =>
  writeFileSync(`${OUT}/${file}`, `${JSON.stringify(value, null, 2)}\n`);
mkdirSync(`${OUT}/roles`, { recursive: true });
mkdirSync(`${OUT}/projects`, { recursive: true });

const resourceSkills = new Map(seed.resource_skill_map.map((m) => [m.resource, m.skills]));
const slugOfResource = (slug) => slug.replace(/^res-/, "");

write(
  "skills.json",
  seed.skills.map((s) => ({
    slug: s.slug,
    name: s.name,
    description: s.description,
    category: CATEGORY[s.domain],
    aliases: s.aliases,
    prerequisites: seed.prerequisites
      .filter((p) => p.dependent === s.slug)
      .map((p) => ({ slug: p.prerequisite, strength: p.strength })),
    estimatedHours: [4, 12],
    detectable: true,
    tasks: [],
    resourceSlugs: seed.resource_skill_map
      .filter((m) => m.skills.includes(s.slug))
      .map((m) => slugOfResource(m.resource)),
  })),
);

write(
  "resources.json",
  seed.resources.map((r) => ({
    slug: slugOfResource(r.slug),
    title: r.title,
    provider: r.provider,
    type: RESOURCE_TYPE[r.type],
    url: r.url,
    costStatus: r.cost_status === "audit_or_paid" ? "audit-or-paid" : "free",
    level: "all",
    notes: r.notes,
    skillSlugs: resourceSkills.get(r.slug) ?? [],
    lastVerifiedAt: null,
  })),
);

write(
  "evidence-rules.json",
  seed.repository_evidence_rules.map((r) => ({
    key: r.rule_key,
    skill: r.skill,
    label: r.display_name,
    evidenceType: r.evidence_type === "dependency_or_code" ? "implementation" : r.evidence_type,
    strength: r.strength,
    weight: r.weight,
    pathPatterns: r.path_patterns,
    contentPatterns: r.content_patterns,
    caveat: r.caveat,
  })),
);

for (const role of seed.roles) {
  write(`roles/${role.slug}.json`, {
    slug: role.slug,
    name: role.name,
    summary: role.summary,
    languages: [],
    phases: [],
    requirements: role.skills.map((s) => ({
      skillSlug: s.skill_slug,
      tier: s.tier,
      importance: s.importance,
      targetLevel: s.target_level === "foundational" ? "awareness" : s.target_level,
      why: s.rationale,
    })),
  });
}

for (const p of seed.projects) {
  write(`projects/${p.slug}.json`, {
    slug: p.slug,
    title: p.title,
    roleSlugs: [p.role],
    type: p.type,
    difficulty: p.difficulty,
    hours: p.estimated_hours,
    problem: p.problem_statement,
    outcome: p.outcome,
    scope: p.scope,
    techSummary: p.technology_summary,
    skills: p.skills.map((s) => ({ slug: s.skill, coverage: s.coverage })),
    milestones: p.milestones.map((m) => ({
      seq: m.sequence,
      title: m.title,
      description: m.description,
      tasks: [],
      acceptanceCriteria: m.acceptance_criteria.map((a) => ({
        criterion: a.criterion,
        verification: a.verification_method.replace("_", "-"),
      })),
    })),
    stretchGoals: [],
    proofCriteria: [],
    ...(p.dataset_url ? { datasetUrl: p.dataset_url } : {}),
  });
}

write("catalog.json", {
  datasetVersion: seed.metadata.dataset_version,
  generatedAt: seed.metadata.generated_at,
  roles: seed.roles.map((r) => ({ slug: r.slug, name: r.name, summary: r.summary })),
});
console.log(
  "Imported seed into shared/knowledge. Complete the hand-authored fields before committing.",
);
