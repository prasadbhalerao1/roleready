/**
 * @file Extracts dependency names from package manifests (npm, pip, pyproject, Maven, Go).
 * Owns: tolerant parsing of manifest text into lower-case package names attributed to the manifest path.
 * Does not: resolve versions, read lock files or install anything.
 * Why: dependency evidence must cite the exact manifest (monorepos have several); malformed files must
 * produce a note, never an exception.
 */
import type { RepoSnapshot } from "../../schemas/github.ts";

/** package.json sections whose keys are dependency names. */
const NPM_SECTIONS = new Set([
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
]);

/** Parser per manifest kind; null means the file could not be read. */
const PARSERS = {
  npm: (text: string) => npmDependencies(text),
  pip: (text: string) => pipDependencies(text),
  pyproject: (text: string) => pyprojectDependencies(text),
  maven: (text: string) => mavenDependencies(text),
  go: (text: string) => goDependencies(text),
} as const;

/** Dependency name → path of the first manifest that lists it. */
export interface DependencyIndex {
  byName: ReadonlyMap<string, string>;
  notes: string[];
}

/**
 * Parses package.json dependency maps.
 * @param text - Manifest text.
 * @returns Package names, or null when the JSON is malformed.
 */
function npmDependencies(text: string): string[] | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null) return [];
    return Object.entries(parsed).flatMap(([key, section]: [string, unknown]) =>
      NPM_SECTIONS.has(key) && typeof section === "object" && section !== null
        ? Object.keys(section)
        : [],
    );
  } catch {
    return null;
  }
}

/**
 * Parses requirements.txt lines (`name[extra]==1.0 ; marker`).
 * @param text - Manifest text.
 * @returns Package names.
 */
function pipDependencies(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*/, "").trim())
    .filter((line) => line.length > 0 && !line.startsWith("-"))
    .flatMap((line) => line.split(/[<>=!~;\s[]/).slice(0, 1))
    .filter((name) => name.length > 0);
}

/**
 * Parses pyproject.toml: PEP 621 `dependencies = [...]` strings and Poetry dependency tables.
 * @param text - Manifest text.
 * @returns Package names.
 */
function pyprojectDependencies(text: string): string[] {
  const quoted = [
    ...text.matchAll(/^\s*"([A-Za-z0-9_.-]+)(?:\[[^\]]*\])?\s*[<>=!~;"\s]/gm),
  ].flatMap((m) => m.slice(1, 2));
  const poetry = [...text.matchAll(/^\s*([A-Za-z0-9_.-]+)\s*=\s*(?:"|\{)/gm)].flatMap((m) =>
    m.slice(1, 2),
  );
  const ignored = new Set([
    "python",
    "name",
    "version",
    "description",
    "readme",
    "license",
    "requires-python",
  ]);
  return [...quoted, ...poetry].filter(
    (name) => name.length > 0 && !ignored.has(name.toLowerCase()),
  );
}

/**
 * Parses Maven artifact ids.
 * @param text - pom.xml text.
 * @returns Artifact ids.
 */
function mavenDependencies(text: string): string[] {
  return [...text.matchAll(/<artifactId>\s*([^<\s]+)\s*<\/artifactId>/g)].flatMap((m) =>
    m.slice(1, 2),
  );
}

/**
 * Parses go.mod requirements; both the full module path and its last segment are indexed.
 * @param text - go.mod text.
 * @returns Module names.
 */
function goDependencies(text: string): string[] {
  return [
    ...text.matchAll(/^\s*(?:require\s+)?([a-z0-9.-]+\.[a-z]{2,}\/[^\s]+)\s+v[0-9]/gim),
  ].flatMap((m) => m.slice(1, 2).flatMap((path) => [path, path.slice(path.lastIndexOf("/") + 1)]));
}

/**
 * Builds the dependency index for one repository snapshot.
 * @param snapshot - Repository snapshot with root and nested manifests.
 * @returns Names mapped to the manifest path that declares them, plus notes for unreadable manifests.
 * @example indexDependencies(snapshot).byName.get("redis") // "backend/package.json"
 */
export function indexDependencies(snapshot: Pick<RepoSnapshot, "manifests">): DependencyIndex {
  const byName = new Map<string, string>();
  const notes: string[] = [];
  for (const manifest of snapshot.manifests) {
    const names = PARSERS[manifest.kind](manifest.text);
    if (names === null) {
      notes.push(`${manifest.path} could not be parsed, so its dependencies were skipped.`);
      continue;
    }
    for (const name of names) {
      const key = name.toLowerCase().replace(/_/g, "-");
      if (!byName.has(key)) byName.set(key, manifest.path);
    }
  }
  return { byName, notes };
}
