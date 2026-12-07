/**
 * @file Table view of the Evidence Map: the same skills, levels and repositories as rows (default under 640 px).
 * Owns: the accessible table markup.
 * Does not: compute data (receives MapData).
 * A11y: caption, scoped headers, skill names are buttons that open the skill panel.
 */
import { statusLabel } from "../../components/ui/StatusPill.tsx";
import type { EvidenceMapProps } from "./EvidenceMap.tsx";

/**
 * Table equivalent of the map.
 * @param props - Map props.
 */
export function EvidenceTable({ data, onSelectSkill }: EvidenceMapProps) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border">
      <table className="w-full min-w-[28rem] text-left text-sm">
        <caption className="sr-only">
          Skills and the repositories that provide evidence for them
        </caption>
        <thead className="bg-surface-2 text-ink-muted">
          <tr>
            <th scope="col" className="px-4 py-2 font-semibold">
              Skill
            </th>
            <th scope="col" className="px-4 py-2 font-semibold">
              Strongest signal
            </th>
            <th scope="col" className="px-4 py-2 font-semibold">
              Repositories
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {[
            ...data.skills,
            ...data.gaps.map((g) => ({ ...g, level: "not-observed" as const })),
          ].map((skill) => (
            <tr key={skill.id}>
              <th scope="row" className="px-4 py-2 font-medium">
                <button
                  type="button"
                  className="text-left text-accent underline-offset-2 hover:underline"
                  onClick={() => {
                    onSelectSkill(skill.id);
                  }}
                >
                  {skill.name}
                </button>
              </th>
              <td className="px-4 py-2">{statusLabel(skill.level)}</td>
              <td className="px-4 py-2 font-mono text-xs break-all">
                {data.links
                  .filter((l) => l.skillId === skill.id)
                  .map((l) => l.repo)
                  .join(", ") || "None yet"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
