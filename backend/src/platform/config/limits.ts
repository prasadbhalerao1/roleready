/**
 * @file Server-side limits and time budgets, each with its reason.
 * Owns: body sizes, upstream timeouts, cache sizes and TTLs.
 * Does not: hold limits the browser also enforces (those live in `@roleready/shared` constants/limits.ts).
 * Why: no magic numbers in handlers; reviewers can audit every budget in one file.
 */

/** Default request body cap: every JSON body we accept is far smaller (SECURITY.md). */
export const BODY_LIMIT_BYTES = 16 * 1024;
/** Job-description route cap: 12,000 characters of UTF-8 text plus JSON overhead. */
export const JD_BODY_LIMIT_BYTES = 32 * 1024;
/** Per-call GitHub timeout (IMPLEMENTATION §3.1). */
export const GITHUB_TIMEOUT_MS = 8_000;
/** Jitter base before the single retry on a GitHub 5xx or network error. */
export const GITHUB_RETRY_DELAY_MS = 300;
/** Repository lists kept per warm instance (one per looked-up username, 5-minute TTL). */
export const LIST_CACHE_SIZE = 500;
/** Snapshots kept per warm instance; key `owner/name@pushedAt` (EFFICIENCY.md). */
export const SNAPSHOT_CACHE_SIZE = 300;
/** Snapshot lifetime; a new push changes the key anyway. */
export const SNAPSHOT_CACHE_TTL_MS = 60 * 60 * 1000;
/** Repository lists change more often than snapshots. */
export const REPO_LIST_CACHE_TTL_MS = 5 * 60 * 1000;
/** HEAD check of a student's demo URL (IMPLEMENTATION §4). */
export const DEMO_CHECK_TIMEOUT_MS = 5_000;
/** Redirects followed (each re-validated) during the demo check. */
export const DEMO_MAX_REDIRECTS = 2;
/** DNS lookup budget for the SSRF check; a resolver slower than this counts as unsafe (fail closed). */
export const DNS_LOOKUP_TIMEOUT_MS = 2_000;
/** Total budget for one Gemini call including key/model fallbacks (AI_ORCHESTRATION step 4). */
export const AI_DEADLINE_MS = 20_000;
/**
 * Per-attempt Gemini timeout. Measured 2026-12-08: most briefing calls finish in 1.5-3.5 s, the occasional one in
 * over 10 s; cutting a slow attempt at 8 s and retrying (within the 20 s deadline) beats waiting on it.
 */
export const AI_ATTEMPT_TIMEOUT_MS = 8_000;
/** JD extraction cache lifetime (AI_ORCHESTRATION step 2). */
export const JD_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
