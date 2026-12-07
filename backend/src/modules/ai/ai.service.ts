/**
 * @file AI use cases: job-description extraction (keyword + AI, merged) and the briefing (AI or template).
 * Owns: building server-side prompt inputs from the knowledge base, merging, and labelling the mode.
 * Does not: trust anything the client sends beyond validated ids/levels; never forwards personal text to the
 * briefing prompt.
 * Why: AI_ORCHESTRATION.md - the deterministic result is always computed; AI can only add grounded detail.
 */
import { templateBriefing, type BriefingFacts } from "@roleready/shared/domain/briefing/template";
import { matchJobDescription } from "@roleready/shared/domain/skills/match-jd";
import { loadKnowledge } from "@roleready/shared/knowledge";
import type {
  BriefingRequest,
  BriefingResponse,
  JdRequest,
  JdRequirement,
  JdResponse,
} from "@roleready/shared/schemas/ai";
import { AppError } from "../../platform/lib/app-error.js";
import type { AiOrchestrator, FallbackReason } from "./orchestrator.js";
import { briefingV1 } from "./prompts/briefing.v1.js";
import { jdExtractV1 } from "./prompts/jd-extract.v1.js";

/** Most unmapped terms shown. */
const UNMAPPED_MAX = 15;

/**
 * Student-facing note for a fallback.
 * @param reason - Why AI was not used.
 * @returns Short explanation.
 */
function fallbackNote(reason: FallbackReason): string {
  if (reason === "disabled") return "AI is not configured, so deterministic matching was used.";
  if (reason === "quota" || reason === "budget")
    return "AI is busy right now, so deterministic matching was used.";
  return "AI output did not pass our checks, so deterministic matching was used.";
}

/** AI-assisted features with deterministic fallbacks. */
export class AiService {
  /**
   * @param orchestrator - Guarded AI pipeline (per provider configuration).
   */
  constructor(private readonly orchestrator: AiOrchestrator) {}

  /**
   * Extracts requirements from a job description.
   * @param request - Role and JD text (validated).
   * @returns Requirements (keyword wins ties; AI adds skills keyword matching missed) and unmapped terms.
   */
  async extractJd(request: JdRequest): Promise<JdResponse> {
    const k = await loadKnowledge();
    const role = k.roles.get(request.roleId);
    if (!role) throw new AppError("UNKNOWN_ROLE");
    const roleSlugs = new Set(role.requirements.map((r) => r.skillSlug));
    const roleSkills = [...k.skills.values()].filter((s) => roleSlugs.has(s.slug));
    const others = [...k.skills.values()].filter((s) => !roleSlugs.has(s.slug));
    const keyword = matchJobDescription(request.text, roleSkills, others);
    const ai = await this.orchestrator.run(jdExtractV1, {
      roleId: role.slug,
      roleName: role.name,
      allowedSkills: roleSkills.map((s) => ({ id: s.slug, name: s.name, aliases: s.aliases })),
      jdText: request.text,
    });
    const ignored = keyword.ignoredSentences
      ? ` Ignored ${keyword.ignoredSentences} sentence(s) that read like instructions to an AI.`
      : "";
    if (!ai.ok) {
      const note = `${fallbackNote(ai.reason)}${ignored}`;
      return {
        requirements: keyword.requirements,
        unmapped: keyword.unmapped,
        mode: "keyword",
        note,
      };
    }
    const known = new Set(keyword.requirements.map((r) => r.skillId));
    const added: JdRequirement[] = ai.data.requirements
      .filter((r) => !known.has(r.skillId))
      .map((r) => ({ ...r, origin: "ai" }));
    const unmapped = [...new Set([...keyword.unmapped, ...ai.data.unmapped])].slice(
      0,
      UNMAPPED_MAX,
    );
    const requirements = [...keyword.requirements, ...added];
    return ignored
      ? { requirements, unmapped, mode: "ai", note: ignored.trim() }
      : { requirements, unmapped, mode: "ai" };
  }

  /**
   * Writes the briefing from computed facts.
   * @param request - Skill ids, levels, evidence ids and bands computed in the browser.
   * @returns AI paragraphs when grounded, otherwise the template; always labelled.
   */
  async briefing(request: BriefingRequest): Promise<BriefingResponse> {
    const k = await loadKnowledge();
    const role = k.roles.get(request.roleId);
    if (!role) throw new AppError("UNKNOWN_ROLE");
    const name = (slug: string) => k.skills.get(slug)?.name ?? slug;
    const project = request.recommendedProjectId
      ? k.projects.get(request.recommendedProjectId)
      : undefined;
    const facts: BriefingFacts = {
      roleName: role.name,
      weeklyHours: request.weeklyHours,
      strengths: request.strengths.map((s) => ({
        evidenceId: s.evidenceId,
        skillName: name(s.skillId),
        level: s.level,
      })),
      topGaps: request.topGaps.map((g) => ({
        skillName: name(g.skillId),
        band: g.band,
        reasons: g.reasons,
      })),
      nextSkill: request.nextSkillId ? name(request.nextSkillId) : null,
      recommendedProject: project
        ? {
            title: project.title,
            covers: project.skills.filter((s) => s.coverage === "primary").map((s) => name(s.slug)),
          }
        : null,
    };
    const { roleName, weeklyHours, ...rest } = facts;
    const ai = await this.orchestrator.run(briefingV1, { roleName, weeklyHours, facts: rest });
    if (ai.ok) {
      const ids = new Set(facts.strengths.map((s) => s.evidenceId));
      const citations = [
        ...new Set(
          ai.data.paragraphs.flatMap((p) =>
            [...p.matchAll(/\[E:([^\]\s]+)\]/g)].flatMap((m) => m.slice(1, 2)),
          ),
        ),
      ].filter((id) => ids.has(id));
      return { paragraphs: ai.data.paragraphs, citations, mode: "ai" };
    }
    return {
      ...templateBriefing(facts),
      mode: "template",
      note: fallbackNote(ai.reason).replace("matching", "text"),
    };
  }
}
