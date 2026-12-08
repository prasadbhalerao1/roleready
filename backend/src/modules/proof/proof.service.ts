/**
 * @file Proof Check use case: snapshot the submitted repository, check the demo URL safely, evaluate criteria.
 * Owns: parsing the repository link, demo reachability and assembling inputs for the pure evaluator.
 * Does not: decide outcomes (shared/domain/proof does) or store history (the browser profile store does, D-065).
 * Why: a Proof Check must use exactly the same snapshot pipeline as analysis, so results are consistent.
 */
import { evaluateProof } from "@roleready/shared/domain/proof/evaluate";
import { loadKnowledge } from "@roleready/shared/knowledge";
import {
  GITHUB_REPO_URL_PATTERN,
  type ProofRequest,
  type ProofResult,
} from "@roleready/shared/schemas/proof";
import { AppError } from "../../platform/lib/app-error.js";
import { checkDemoUrl, type DemoReachability } from "../../platform/lib/safe-head.js";
import type { GithubService } from "../github/github.service.js";

/** Proof Check service. */
export class ProofService {
  /**
   * @param github - Shared GitHub service (same caches as analysis).
   * @param demoCheck - Demo reachability check (injectable for tests).
   * @param now - Clock.
   */
  constructor(
    private readonly github: GithubService,
    private readonly demoCheck: (url: string) => Promise<DemoReachability> = checkDemoUrl,
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * Runs a Proof Check.
   * @param request - Validated request (username, project, repository link, optional demo URL).
   * @returns The evaluated result (guard failures are reported inside it).
   * @throws {AppError} UNKNOWN_PROJECT, GITHUB_REPO_NOT_FOUND or mapped GitHub errors.
   */
  async check(request: ProofRequest): Promise<ProofResult> {
    const knowledge = await loadKnowledge();
    const project = knowledge.projects.get(request.projectId);
    if (!project) throw new AppError("UNKNOWN_PROJECT");
    const [, owner = "", repo = ""] = GITHUB_REPO_URL_PATTERN.exec(request.repoUrl) ?? [];
    const [{ snapshots }, demo] = await Promise.all([
      this.github.snapshotsFor(owner, [repo], { fresh: true }),
      request.demoUrl ? this.demoCheck(request.demoUrl) : Promise.resolve("absent" as const),
    ]);
    const snapshot = snapshots[0];
    if (!snapshot) throw new AppError("GITHUB_REPO_NOT_FOUND");
    return evaluateProof({
      project,
      snapshot,
      username: request.username,
      demo,
      now: new Date(this.now()).toISOString(),
      rules: knowledge.rules,
    });
  }
}
