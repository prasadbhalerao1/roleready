/**
 * @file Parses the GitHub username typed on the landing forms.
 * Owns: trimming, dropping a leading "@", format validation and the two error messages.
 * Does not: check that the account exists (the API does) or navigate.
 * Why: the hero composer and the start form must accept and reject exactly the same input.
 */
import { GITHUB_LOGIN_PATTERN } from "@roleready/shared/constants/limits";

/** A valid login, or the message to show next to the field. */
export type ParsedLogin = { ok: true; login: string } | { ok: false; error: string };

/**
 * Normalises and validates a typed GitHub username.
 * @param input - Raw field text, possibly with spaces or a leading at-sign.
 * @returns The login, or an error message for the student.
 * @example parseGithubLogin(" octocat ") // { ok: true, login: "octocat" }
 */
export function parseGithubLogin(input: string): ParsedLogin {
  const login = input.trim().replace(/^@/, "");
  if (GITHUB_LOGIN_PATTERN.test(login)) return { ok: true, login };
  return {
    ok: false,
    error: login
      ? "GitHub usernames use letters, numbers and single hyphens."
      : "Enter your GitHub username.",
  };
}
