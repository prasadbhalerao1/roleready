/**
 * @file Job-description extraction for an analysis run: the API first, local keyword matching as the fallback.
 * Owns: the minimum-length rule, cancellation handling and the deterministic in-browser fallback.
 * Does not: run the GitHub analysis or store results (use-analysis.ts does).
 * Why: JD requirements must survive an AI outage, so the same keyword matcher the server uses runs locally.
 */
import { JD_MIN_CHARS } from "@roleready/shared/constants/limits";
import type { JdResponse } from "@roleready/shared/schemas/ai";
import { api, isAbortError, type CallOptions } from "../../lib/api-client.ts";

/**
 * Deterministic keyword matching in the browser, used when the JD endpoint is unreachable.
 * The matcher and knowledge base are imported on demand so they stay out of the initial bundle.
 * @param roleId - Role slug.
 * @param text - Trimmed JD text.
 * @returns Keyword-mode JD response, or undefined for an unknown role.
 */
async function matchJdLocally(roleId: string, text: string): Promise<JdResponse | undefined> {
  const [{ matchJobDescription }, { loadKnowledge }] = await Promise.all([
    import("@roleready/shared/domain/skills/match-jd"),
    import("@roleready/shared/knowledge"),
  ]);
  const knowledge = await loadKnowledge();
  const role = knowledge.roles.get(roleId);
  if (!role) return undefined;
  const roleSlugs = new Set(role.requirements.map((r) => r.skillSlug));
  const skills = [...knowledge.skills.values()];
  const matched = matchJobDescription(
    text,
    skills.filter((s) => roleSlugs.has(s.slug)),
    skills.filter((s) => !roleSlugs.has(s.slug)),
  );
  return {
    requirements: matched.requirements,
    unmapped: matched.unmapped,
    mode: "keyword",
    note: "AI service was unavailable, so deterministic keyword matching ran locally.",
  };
}

/**
 * Starts JD extraction; on API failure falls back to local keyword matching so requirements are kept.
 * @param roleId - Role slug.
 * @param text - JD text.
 * @param options - Signal and BYOK settings.
 * @returns JD response, or undefined when the JD is shorter than the API accepts or the run was cancelled.
 */
export async function extractJd(
  roleId: string,
  text: string,
  options: CallOptions,
): Promise<JdResponse | undefined> {
  const trimmed = text.trim();
  // Shorter text is ignored rather than sent: the API would reject it with a 400.
  if (trimmed.length < JD_MIN_CHARS) return undefined;
  try {
    return await api.jd({ roleId, text: trimmed }, options);
  } catch (error) {
    if (isAbortError(error)) return undefined;
    return matchJdLocally(roleId, trimmed);
  }
}
