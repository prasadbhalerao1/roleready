/**
 * @file Input and payload limits shared by the API and the SPA.
 * Owns: every numeric cap used by schemas, the GitHub adapter and the UI.
 * Does not: enforce anything itself; schemas and adapters import these values.
 * Why: the browser must validate with exactly the limits the server enforces, so they live in one place.
 */

/** GitHub logins are 1-39 characters (GitHub's own limit). */
export const GITHUB_LOGIN_MAX = 39;
/**
 * GitHub login: alphanumerics and single inner hyphens, 1-39 chars, no leading/trailing hyphen.
 * Why here and not in schemas: the landing validates logins without loading zod.
 */
export const GITHUB_LOGIN_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
/** GitHub repository names are at most 100 characters. */
export const REPO_NAME_MAX = 100;
/** Analysis covers at most 10 repositories: one GraphQL batch stays small and fast (EFFICIENCY.md). */
export const MAX_REPOS_PER_ANALYSIS = 10;
/** Shorter text cannot contain a meaningful job description. */
export const JD_MIN_CHARS = 40;
/** Long enough for any real job post, small enough to bound model cost (PROMPTS.md P1). */
export const JD_MAX_CHARS = 12_000;
/** README text kept per repository; longer files rarely add signals and cost memory. */
export const README_MAX_BYTES = 20_000;
/** Manifest text kept per file (package.json, requirements.txt, …). */
export const MANIFEST_MAX_BYTES = 50_000;
/** File-tree entries kept per repository; very large trees are truncated and flagged. */
export const TREE_MAX_ENTRIES = 5_000;
/** Sampled source files per repository for content rules (IMPLEMENTATION §3.3). */
export const SAMPLED_FILES_PER_REPO = 12;
/** Bytes per sampled source file. */
export const SAMPLED_FILE_MAX_BYTES = 30_000;
/** Nested manifests fetched per repository (monorepo support, depth ≤ 3). */
export const NESTED_MANIFESTS_PER_REPO = 4;
/** Briefing input caps (PROMPTS.md P2). */
export const BRIEFING_MAX_STRENGTHS = 8;
export const BRIEFING_MAX_GAPS = 5;
/**
 * Character cap per briefing paragraph. Prose is capped at 90 words by grounding (citations excluded); the rest of
 * this allowance is for [E:id] citation markers, whose evidence ids can each be up to 300 characters.
 */
export const BRIEFING_PARAGRAPH_MAX_CHARS = 2_000;
/** Encoded Proof Receipt size cap; keeps share links short and bounds decoding work. */
export const RECEIPT_MAX_CHARS = 4_096;
/** Free-text notes on a roadmap skill. */
export const SKILL_NOTE_MAX_CHARS = 2_000;
/** Resume PDF upload cap (bytes). */
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;
