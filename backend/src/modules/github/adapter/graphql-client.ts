/**
 * @file Minimal GitHub GraphQL client.
 * Owns: posting a document with variables and turning GraphQL-level errors into AppErrors.
 * Does not: know any specific query.
 * Why: GraphQL reports "not found" and rate limits inside a 200 response; they must map to the same codes as REST.
 */
import { AppError } from "../../../platform/lib/app-error.js";
import { GITHUB_API, githubFetch } from "./http.js";
import { GraphqlEnvelope } from "./payloads.js";

/**
 * Executes a GraphQL query and returns `data` (unvalidated; callers parse it).
 * @param query - GraphQL document.
 * @param variables - Variables (all user-influenced values go here).
 * @param token - Server token (GraphQL requires authentication).
 * @returns The `data` member.
 * @throws {AppError} GITHUB_RATE_LIMITED, GITHUB_UNAVAILABLE, or GITHUB_REPO_NOT_FOUND when nothing came back.
 */
export async function graphqlRequest(
  query: string,
  variables: Record<string, string>,
  token: string,
): Promise<unknown> {
  const response = await githubFetch(
    `${GITHUB_API}/graphql`,
    {
      method: "POST",
      body: JSON.stringify({ query, variables }),
      headers: { "content-type": "application/json" },
    },
    { token },
  );
  const envelope = GraphqlEnvelope.safeParse(await response.json());
  if (!envelope.success) throw new AppError("GITHUB_UNAVAILABLE");
  const errors = envelope.data.errors ?? [];
  if (errors.some((e) => e.type === "RATE_LIMITED")) throw new AppError("GITHUB_RATE_LIMITED");
  // Partial data is normal for batches (one missing repository yields a NOT_FOUND error next to real data).
  if (envelope.data.data === undefined || envelope.data.data === null) {
    throw new AppError(
      errors.some((e) => e.type === "NOT_FOUND") ? "GITHUB_REPO_NOT_FOUND" : "GITHUB_UNAVAILABLE",
    );
  }
  return envelope.data.data;
}
