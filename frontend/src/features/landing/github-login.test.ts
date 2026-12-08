/**
 * @file Tests for parseGithubLogin.
 * Owns: accepted forms ("@" prefix, spaces) and both error messages.
 * Does not: test the forms that use it (landing and page tests do).
 * Why: both landing forms rely on this one rule.
 */
import { describe, expect, it } from "vitest";
import { parseGithubLogin } from "./github-login.ts";

describe("parseGithubLogin", () => {
  it("accepts a login with spaces or a leading @", () => {
    expect(parseGithubLogin("  @octo-cat ")).toEqual({ ok: true, login: "octo-cat" });
  });

  it.each([
    ["", "Enter your GitHub username."],
    ["bad--name", "GitHub usernames use letters, numbers and single hyphens."],
  ])("rejects %j", (input, error) => {
    expect(parseGithubLogin(input)).toEqual({ ok: false, error });
  });
});
