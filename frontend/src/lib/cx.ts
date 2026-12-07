/**
 * @file Joins conditional class names.
 * Owns: filtering falsy values and joining with spaces.
 * Does not: merge conflicting Tailwind classes (components avoid conflicts by construction).
 * Why: a ten-line helper instead of a dependency.
 */

/**
 * Joins truthy class names.
 * @param parts - Class names or falsy values.
 * @returns Space-separated class string.
 * @example cx("a", false && "b", "c") // "a c"
 */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
