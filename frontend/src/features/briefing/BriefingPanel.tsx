/**
 * @file Briefing panel: a short written summary of the computed profile, always labelled with how it was written.
 * Owns: requesting the briefing (once per profile change), the skeleton, the local template fallback, and rendering
 * [E:id] citations as buttons that open the cited skill.
 * Does not: block the dashboard (it renders independently) or let text decide anything (facts are computed first).
 * States: loading (skeleton), ai (labelled), template (labelled, with reason), error → template.
 * A11y: region with heading; citation buttons say which skill they open; mode label is text, not colour.
 */
import { useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Knowledge } from "@roleready/shared/knowledge";
import type { BriefingRequest, BriefingResponse } from "@roleready/shared/schemas/ai";
import { Button } from "../../components/ui/Button.tsx";
import { Skeleton } from "../../components/ui/Feedback.tsx";
import { api } from "../../lib/api-client.ts";
import { useSettingsStore } from "../../store/settings-store.ts";
import type { DerivedProfile } from "../profile/derive.ts";
import { briefingRequest, localBriefing } from "./briefing-input.ts";

/** Panel props. */
export interface BriefingPanelProps {
  view: DerivedProfile;
  knowledge: Knowledge;
  weeklyHours: number;
  onOpenSkill: (skillId: string) => void;
}

/**
 * Paragraph with [E:id] markers turned into numbered citation buttons.
 * @param props - Paragraph props.
 * @param props.text - Paragraph with markers.
 * @param props.citationIndex - Evidence id → display number.
 * @param props.skillOf - Evidence id → skill id and name.
 * @param props.onOpenSkill - Opens a skill.
 */
function CitedParagraph({
  text,
  citationIndex,
  skillOf,
  onOpenSkill,
}: {
  text: string;
  citationIndex: Map<string, number>;
  skillOf: (id: string) => { id: string; name: string } | undefined;
  onOpenSkill: (skillId: string) => void;
}) {
  // Grouped markers ([E:a, E:b]) become one button each; ids may contain spaces (file paths).
  const parts = text
    .replace(/\[E:([^\]]+)\]/g, (_m, group: string) =>
      group
        .split(",")
        .map((id) => `[E:${id.trim().replace(/^E:/, "")}]`)
        .join(" "),
    )
    .split(/\[E:([^\]]+)\]/g);
  return (
    <p className="text-ink">
      {parts.map((part, i) => {
        if (i % 2 === 0) return <span key={i}>{part}</span>;
        const skill = skillOf(part);
        if (!skill) return null;
        return (
          <button
            key={i}
            type="button"
            onClick={() => {
              onOpenSkill(skill.id);
            }}
            className="cite-mark"
            aria-label={`Evidence ${String(citationIndex.get(part) ?? 0)}: open ${skill.name}`}
          >
            {citationIndex.get(part) ?? "?"}
          </button>
        );
      })}
    </p>
  );
}

/**
 * Requests the briefing for a set of facts; falls back to the local template (labelled) when the API fails.
 * @param request - Facts sent to the API.
 * @param fallback - Template briefing for the same facts.
 * @returns The current result (null while loading) and a retry function.
 */
function useBriefing(
  request: BriefingRequest,
  fallback: { paragraphs: string[]; citations: string[] },
) {
  const byok = useSettingsStore((s) => s.byok);
  // The result remembers which request it answers, so a stale reply never shows after the profile changes.
  const [answer, setAnswer] = useState<{ request: BriefingRequest; data: BriefingResponse } | null>(
    null,
  );
  // Bumped by "Try AI again"; part of the effect dependencies so a retry re-requests the briefing.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api
      .briefing(request, { signal: controller.signal, byok: byok ?? undefined })
      .then((data) => {
        setAnswer({ request, data });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAnswer({
            request,
            data: {
              ...fallback,
              mode: "template",
              note: "The AI service could not be reached, so this summary was written from a template.",
            },
          });
      });
    return () => {
      controller.abort();
    };
  }, [request, fallback, byok, attempt]);
  const retry = () => {
    setAnswer(null);
    setAttempt((n) => n + 1);
  };
  return { result: answer?.request === request ? answer.data : null, retry };
}

/**
 * Written briefing.
 * @param props - Panel props.
 */
export function BriefingPanel({ view, knowledge, weeklyHours, onOpenSkill }: BriefingPanelProps) {
  const request = useMemo(
    () => briefingRequest(view, weeklyHours, knowledge.skills),
    [view, weeklyHours, knowledge.skills],
  );
  const fallback = useMemo(
    () => localBriefing(request, view, knowledge),
    [request, view, knowledge],
  );
  const { result, retry } = useBriefing(request, fallback);

  const skillOf = (evidenceId: string) => {
    for (const item of view.roadmap)
      if (view.evidence.get(item.skillId)?.items.some((e) => e.id === evidenceId))
        return { id: item.skillId, name: item.name };
    return undefined;
  };
  const citationIndex = new Map((result?.citations ?? []).map((id, i) => [id, i + 1]));

  return (
    <section aria-labelledby="briefing-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="briefing-title" className="text-lg font-semibold text-ink">
          Your briefing
        </h2>
        {result ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-xs text-ink-muted">
            {result.mode === "ai" ? (
              <Sparkles aria-hidden className="size-3.5 text-accent" />
            ) : null}
            {result.mode === "ai"
              ? "Written by AI from the facts below, checked against them"
              : "Template summary"}
          </span>
        ) : null}
      </div>
      {result ? (
        <div className="flex animate-[rr-fade_160ms_ease-out] flex-col gap-3">
          {result.paragraphs.map((text) => (
            <CitedParagraph
              key={text}
              text={text}
              citationIndex={citationIndex}
              skillOf={skillOf}
              onOpenSkill={onOpenSkill}
            />
          ))}
          {result.note ? <p className="text-sm text-ink-muted">{result.note}</p> : null}
          {result.mode === "template" ? (
            <Button variant="ghost" size="sm" className="-ml-3 self-start" onClick={retry}>
              Try AI again
            </Button>
          ) : null}
        </div>
      ) : (
        <div aria-busy="true" className="flex flex-col gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
          <span className="sr-only" role="status">
            Writing your briefing…
          </span>
        </div>
      )}
    </section>
  );
}
