/**
 * @file EvidenceChip: the signature citation - `repo / path · rule` in mono, linking to the file on GitHub.
 * Owns: citation formatting and the safe GitHub link.
 * Does not: decide whether evidence is valid or build URLs from untrusted hosts (github.com only).
 * Props: `repo`, `path`, `ruleId`, optional `line` and `owner` (enables the link).
 * States: static; link variant shows a focus ring.
 * A11y: the link text is the full citation; it opens on github.com (rel noopener).
 */
import { cx } from "../../lib/cx.ts";

/** Citation props. */
export interface EvidenceChipProps {
  repo?: string | undefined;
  path?: string | undefined;
  ruleId: string;
  line?: number | undefined;
  owner?: string | undefined;
  className?: string;
}

/**
 * GitHub URL for a cited file (only for owner/repo/path values that look like real identifiers).
 * @param owner - Repository owner.
 * @param repo - Repository name.
 * @param path - File path.
 * @param line - Optional line number.
 * @returns https URL or undefined.
 */
export function githubFileUrl(
  owner: string | undefined,
  repo: string | undefined,
  path: string | undefined,
  line?: number,
): string | undefined {
  if (!owner || !repo || !path || !/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo))
    return undefined;
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `https://github.com/${owner}/${repo}/blob/HEAD/${encodedPath}${line ? `#L${String(line)}` : ""}`;
}

/**
 * Evidence citation chip.
 * @param props - Citation.
 */
export function EvidenceChip({ repo, path, ruleId, line, owner, className }: EvidenceChipProps) {
  const where = [repo, path ? `${path}${line ? `:${String(line)}` : ""}` : undefined]
    .filter(Boolean)
    .join(" / ");
  const text = `${where}${where ? " · " : ""}${ruleId}`;
  const href = githubFileUrl(owner, repo, path, line);
  const classes = cx(
    "inline-flex max-w-full items-center rounded-md bg-surface-2 px-2 py-0.5 font-mono text-[0.78rem] leading-relaxed text-ink",
    "break-all",
    className,
  );
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cx(classes, "no-underline hover:underline")}
    >
      {text}
    </a>
  ) : (
    <code className={classes}>{text}</code>
  );
}
