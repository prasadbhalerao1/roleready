/**
 * @file State machine for the Analyze page: load repos → pick → run (streamed stages) → save → dashboard.
 * Owns: API calls for repos, analysis and JD extraction, cancellation, and writing the result to the profile store.
 * Does not: render UI or read the resume file (read-resume.ts does).
 * Why: one hook keeps the page component declarative and makes every state (including errors) explicit and testable.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { JD_MIN_CHARS, MAX_REPOS_PER_ANALYSIS } from "@roleready/shared/constants/limits";
import type { JdResponse } from "@roleready/shared/schemas/ai";
import type { AnalysisStage, ReposResponse } from "@roleready/shared/schemas/github";
import {
  api,
  ApiError,
  errorMessage,
  isAbortError,
  type CallOptions,
} from "../../lib/api-client.ts";
import { useProfileStore } from "../../store/profile-store.ts";
import { useSettingsStore } from "../../store/settings-store.ts";
import type { Byok } from "@roleready/shared/schemas/byok";

/** Progress of one streamed stage. */
export interface StageProgress {
  stage: AnalysisStage;
  done: number;
  total: number;
}

/** Page state. */
export type AnalysisState =
  | { phase: "loading-repos" }
  | { phase: "pick"; repos: ReposResponse }
  | { phase: "running"; repos: ReposResponse; progress: StageProgress | null }
  | {
      phase: "error";
      code: string;
      message: string;
      retryAfterSeconds?: number | undefined;
      repos?: ReposResponse | undefined;
    };

/** Optional extra sources gathered on the page. */
export interface ExtraSources {
  resumeSkillIds: string[];
  jdText: string;
}

/**
 * Error state from any thrown value.
 * @param error - Caught value.
 * @param repos - Repos to keep showing, if any.
 * @returns Error state.
 */
function toErrorState(error: unknown, repos?: ReposResponse): AnalysisState {
  const api = error instanceof ApiError ? error : undefined;
  return {
    phase: "error",
    code: api?.code ?? "UNKNOWN",
    message: errorMessage(error),
    retryAfterSeconds: api?.details.retryAfterSeconds,
    repos,
  };
}

/**
 * Lists repos; state updates happen only in async callbacks.
 * @param input - Request and callbacks.
 * @param input.username - GitHub login.
 * @param input.roleId - Role slug.
 * @param input.signal - Abort signal.
 * @param input.onState - Receives the next state.
 * @param input.onSuggested - Receives the preselected repos.
 */
function fetchRepos(input: {
  username: string;
  roleId: string;
  signal: AbortSignal;
  onState: (s: AnalysisState) => void;
  onSuggested: (names: string[]) => void;
}) {
  api
    .repos({ username: input.username, roleId: input.roleId }, { signal: input.signal })
    .then((repos) => {
      input.onSuggested(repos.suggested.slice(0, MAX_REPOS_PER_ANALYSIS));
      input.onState({ phase: "pick", repos });
    })
    .catch((error: unknown) => {
      if (!input.signal.aborted) input.onState(toErrorState(error));
    });
}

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
async function extractJd(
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

/** Everything one analysis run needs. */
interface RunInput {
  username: string;
  roleId: string;
  repoNames: string[];
  repos: ReposResponse;
  extra: ExtraSources;
  byok: Byok | null;
  signal: AbortSignal;
  onState: (state: AnalysisState) => void;
  onDone: () => void;
}

/**
 * Runs the streamed analysis and JD extraction in parallel, then saves the profile.
 * @param input - Run input.
 * @returns Resolves when saved, cancelled or failed (failures become an error state, never a rejection).
 */
async function runAnalysis(input: RunInput): Promise<void> {
  const { username, roleId, repos, signal, onState } = input;
  onState({ phase: "running", repos, progress: null });
  const jdPromise = extractJd(roleId, input.extra.jdText, {
    signal,
    byok: input.byok ?? undefined,
  });
  try {
    const analysis = await api.analyze(
      { username, roleId, repoNames: input.repoNames },
      (e) => {
        onState({
          phase: "running",
          repos,
          progress: { stage: e.stage, done: e.done, total: e.total },
        });
      },
      { signal },
    );
    const store = useProfileStore.getState();
    store.start(roleId, username);
    store.setAnalysis(analysis);
    store.setSources({ resumeSkillIds: input.extra.resumeSkillIds, jd: await jdPromise });
    input.onDone();
  } catch (error) {
    onState(signal.aborted ? { phase: "pick", repos } : toErrorState(error, repos));
  }
}

/**
 * Adds or removes a repo, never exceeding the per-analysis cap.
 * @param current - Selected repo names.
 * @param name - Repo to toggle.
 * @returns New selection.
 */
export function toggleRepo(current: readonly string[], name: string): string[] {
  if (current.includes(name)) return current.filter((n) => n !== name);
  return current.length >= MAX_REPOS_PER_ANALYSIS ? [...current] : [...current, name];
}

/**
 * Drives the analysis flow for a username and role (the page remounts the hook per username/role).
 * @param username - GitHub login.
 * @param roleId - Role slug.
 * @param onDone - Called after the profile is saved.
 * @returns State, selection and actions.
 */
export function useAnalysis(username: string, roleId: string, onDone: () => void) {
  const [state, setState] = useState<AnalysisState>({ phase: "loading-repos" });
  const [selected, setSelected] = useState<string[]>([]);
  const abort = useRef<AbortController | null>(null);
  const byok = useSettingsStore((s) => s.byok);

  const load = useCallback(() => {
    abort.current?.abort();
    abort.current = new AbortController();
    fetchRepos({
      username,
      roleId,
      signal: abort.current.signal,
      onState: setState,
      onSuggested: setSelected,
    });
  }, [username, roleId]);

  useEffect(() => {
    load();
    return () => abort.current?.abort();
  }, [load]);

  const retry = useCallback(() => {
    setState({ phase: "loading-repos" });
    load();
  }, [load]);

  const toggle = useCallback((name: string) => {
    setSelected((current) => toggleRepo(current, name));
  }, []);

  const run = useCallback(
    (repos: ReposResponse, extra: ExtraSources) => {
      const controller = new AbortController();
      abort.current = controller;
      return runAnalysis({
        username,
        roleId,
        repoNames: selected,
        repos,
        extra,
        byok,
        signal: controller.signal,
        onState: setState,
        onDone,
      });
    },
    [byok, onDone, roleId, selected, username],
  );

  const cancel = useCallback(() => abort.current?.abort(), []);
  return { state, selected, toggle, run, cancel, retry };
}
