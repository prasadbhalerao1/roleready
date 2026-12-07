/**
 * @file Pure data for the Evidence Map: which repos prove which role skills, at what level, and which skills are gaps.
 * Owns: grouping merged evidence into repo → skill links (strongest level per pair) and ordering both columns.
 * Does not: render or decide levels (levels come from the merged evidence).
 * Why: separating the data from the SVG lets the table view and the map show identical facts, tested once.
 */
import { levelRank, type EvidenceLevel } from "@roleready/shared/constants/evidence";
import type { RoadmapItem } from "@roleready/shared/domain/roadmap/build-roadmap";
import type { SkillEvidence } from "@roleready/shared/domain/evidence/merge";

/** One repo → skill connection. */
interface MapLink {
  repo: string;
  skillId: string;
  level: EvidenceLevel;
}

/** Everything the map and its table need. */
export interface MapData {
  repos: string[];
  skills: { id: string; name: string; level: EvidenceLevel }[];
  gaps: { id: string; name: string }[];
  links: MapLink[];
}

/**
 * Builds the map model.
 * @param roadmap - Role skills with names and merged levels.
 * @param evidence - Merged evidence per skill.
 * @param repoOrder - Analysed repos in display order.
 * @returns Map data; skills without repo-backed evidence are gaps.
 * @example buildMapData(view.roadmap, view.evidence, analysis.repos.map((r) => r.name))
 */
export function buildMapData(
  roadmap: readonly RoadmapItem[],
  evidence: ReadonlyMap<string, SkillEvidence>,
  repoOrder: readonly string[],
): MapData {
  const best = new Map<string, MapLink>();
  for (const item of roadmap) {
    for (const found of evidence.get(item.skillId)?.items ?? []) {
      if (!found.repo) continue;
      const key = `${found.repo}\u0000${item.skillId}`;
      const current = best.get(key);
      if (!current || levelRank(found.level) > levelRank(current.level))
        best.set(key, { repo: found.repo, skillId: item.skillId, level: found.level });
    }
  }
  const links = [...best.values()];
  const linkedSkills = new Set(links.map((l) => l.skillId));
  const linkedRepos = new Set(links.map((l) => l.repo));
  const byStrength = [...roadmap].sort(
    (a, b) => levelRank(b.level) - levelRank(a.level) || a.order - b.order,
  );
  return {
    repos: [
      ...repoOrder.filter((r) => linkedRepos.has(r)),
      ...[...linkedRepos].filter((r) => !repoOrder.includes(r)),
    ],
    skills: byStrength
      .filter((i) => linkedSkills.has(i.skillId))
      .map((i) => ({ id: i.skillId, name: i.name, level: i.level })),
    gaps: roadmap
      .filter((i) => !linkedSkills.has(i.skillId))
      .sort((a, b) => a.order - b.order)
      .map((i) => ({ id: i.skillId, name: i.name })),
    links,
  };
}

/**
 * Sentence describing what an item is connected to (used by the live region).
 * @param data - Map data.
 * @param active - Active repo or skill.
 * @param active.kind - Whether a repo or a skill is active.
 * @param active.id - Repo name or skill slug.
 * @returns Readable sentence.
 */
export function describeActive(
  data: MapData,
  active: { kind: "repo" | "skill"; id: string },
): string {
  if (active.kind === "repo") {
    const names = data.links
      .filter((l) => l.repo === active.id)
      .map((l) => data.skills.find((s) => s.id === l.skillId)?.name ?? l.skillId);
    return `${active.id} provides evidence for ${String(names.length)} skill${names.length === 1 ? "" : "s"}: ${names.join(", ")}.`;
  }
  const repos = data.links.filter((l) => l.skillId === active.id).map((l) => l.repo);
  const name = data.skills.find((s) => s.id === active.id)?.name ?? active.id;
  return `${name} is supported by ${String(repos.length)} repo${repos.length === 1 ? "" : "s"}: ${repos.join(", ")}.`;
}
