/**
 * @file Primitive contracts reused by every API schema: identifiers, URLs and the error body.
 * Owns: anchored validation for GitHub logins, repository names, slugs and https URLs.
 * Does not: call GitHub to check that a login exists.
 * Why: hostile or malformed identifiers must be rejected at the boundary with the same rules on client and server.
 */
import { z } from "zod";
import { EVIDENCE_LEVELS } from "../constants/evidence.ts";
import { GITHUB_LOGIN_MAX, REPO_NAME_MAX } from "../constants/limits.ts";

/** GitHub login: alphanumerics and single inner hyphens, 1–39 chars, no leading/trailing hyphen. */
export const GITHUB_LOGIN_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
/** Repository name characters GitHub allows. */
const REPO_NAME_PATTERN = /^[\w.-]+$/;
/** Lower-case kebab-case identifier used for roles, skills, projects and rules. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Matches a userinfo section in the authority part of a URL. */
const USERINFO_PATTERN = /^[a-z]+:\/\/[^/?#]*@/i;

/** A GitHub username (trimmed). */
export const GithubLoginSchema = z
  .string()
  .trim()
  .max(GITHUB_LOGIN_MAX)
  .regex(GITHUB_LOGIN_PATTERN, "Enter a valid GitHub username");

/** A repository name; "." and ".." are rejected because they would be path segments. */
export const RepoNameSchema = z
  .string()
  .min(1)
  .max(REPO_NAME_MAX)
  .regex(REPO_NAME_PATTERN, "Invalid repository name")
  .refine((name) => name !== "." && name !== "..", "Invalid repository name");

/** Catalogue identifier (role, skill, project, rule). */
export const SlugSchema = z.string().min(1).max(64).regex(SLUG_PATTERN, "Invalid identifier");

/** Absolute https URL (no credentials) — the only scheme the server will ever request. */
export const HttpsUrlSchema = z
  .url({ protocol: /^https$/, hostname: z.regexes.domain })
  .max(500)
  // Userinfo (`user:pass@host`) can disguise the real host, so any `@` before the path is rejected.
  .refine((value) => !USERINFO_PATTERN.test(value), "URLs with credentials are not allowed");

/** Evidence level enum (see constants/evidence.ts). */
export const EvidenceLevelSchema = z.enum(EVIDENCE_LEVELS);

/** ISO-8601 timestamp string. */
export const IsoDateSchema = z.iso.datetime({ offset: true });

/** Error body returned by every failing API route. */
export const ErrorBodySchema = z.strictObject({
  error: z.strictObject({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
    retryAfterSeconds: z.number().int().nonnegative().optional(),
  }),
});

/** Inferred type of {@link ErrorBodySchema}. */
export type ErrorBody = z.infer<typeof ErrorBodySchema>;
