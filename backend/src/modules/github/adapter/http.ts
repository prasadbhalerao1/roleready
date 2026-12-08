/**
 * @file HTTP transport for the GitHub API: auth header, timeout, one retry and error mapping.
 * Owns: the retry policy (5xx/network only, jittered), rate-limit detection and AppError mapping.
 * Does not: build queries or interpret payloads; never logs response bodies.
 * Why: IMPLEMENTATION §3.1 - every GitHub call is bounded in time, retried at most once, and fails with a
 * code the UI can explain (including when the rate limit resets).
 */
import { AppError } from "../../../platform/lib/app-error.js";
import { GITHUB_RETRY_DELAY_MS, GITHUB_TIMEOUT_MS } from "../../../platform/config/limits.js";

/** GitHub REST/GraphQL origin. */
export const GITHUB_API = "https://api.github.com";

/** Transport options. */
export interface GithubHttpOptions {
  token: string | undefined;
  /** What a 404 means for this call (user vs repository). */
  notFound?: "GITHUB_USER_NOT_FOUND" | "GITHUB_REPO_NOT_FOUND";
}

/**
 * Seconds until GitHub's rate limit resets, from its headers.
 * @param headers - Response headers.
 * @param nowMs - Current time in ms.
 * @returns Seconds (at least 1) or undefined when unknown.
 */
export function retryAfterFrom(headers: Headers, nowMs: number): number | undefined {
  const retryAfter = Number(headers.get("retry-after"));
  if (retryAfter > 0) return retryAfter;
  const reset = Number(headers.get("x-ratelimit-reset"));
  return reset > 0 ? Math.max(1, Math.ceil(reset - nowMs / 1000)) : undefined;
}

/**
 * Converts a non-OK response into an AppError.
 * @param response - Failed response.
 * @param notFound - Code to use for 404.
 * @returns The mapped error.
 */
function mapFailure(response: Response, notFound: GithubHttpOptions["notFound"]): AppError {
  if (response.status === 404) return new AppError(notFound ?? "GITHUB_USER_NOT_FOUND");
  // Every 403 is treated as a rate limit: GitHub's secondary (abuse) limits answer 403 without
  // `x-ratelimit-remaining: 0`, and public-read calls have no other 403 cause we could explain better.
  if (response.status === 429 || response.status === 403) {
    const retryAfterSeconds = retryAfterFrom(response.headers, Date.now());
    return new AppError(
      "GITHUB_RATE_LIMITED",
      retryAfterSeconds === undefined ? {} : { retryAfterSeconds },
    );
  }
  return new AppError("GITHUB_UNAVAILABLE");
}

/**
 * Request headers for GitHub: JSON accept, API version, user agent and the token when present.
 * @param extra - Caller headers.
 * @param token - Server token.
 * @returns Headers.
 */
function buildHeaders(extra: RequestInit["headers"], token: string | undefined): Headers {
  const headers = new Headers(extra);
  if (!headers.has("accept")) headers.set("accept", "application/vnd.github+json");
  headers.set("user-agent", "Sarathi");
  headers.set("x-github-api-version", "2022-11-28");
  if (token) headers.set("authorization", `Bearer ${token}`);
  return headers;
}

/**
 * Performs one request with a timeout; retries once on 5xx or network failure, never on 4xx.
 * @param url - Absolute GitHub URL.
 * @param init - Method, body and extra headers.
 * @param options - Token and 404 meaning.
 * @returns The successful response.
 * @throws {AppError} Mapped GitHub failure.
 */
export async function githubFetch(
  url: string,
  init: RequestInit,
  options: GithubHttpOptions,
): Promise<Response> {
  const headers = buildHeaders(init.headers, options.token);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...init,
        headers,
        signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
      });
      if (response.ok) return response;
      if (response.status < 500 || attempt === 1) throw mapFailure(response, options.notFound);
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (attempt === 1) throw new AppError("GITHUB_UNAVAILABLE");
    }
    await new Promise((resolve) =>
      setTimeout(resolve, GITHUB_RETRY_DELAY_MS + Math.random() * GITHUB_RETRY_DELAY_MS),
    );
  }
  throw new AppError("GITHUB_UNAVAILABLE");
}
