/**
 * @file Hashing helpers.
 * Owns: SHA-256 hex digests and constant-time string comparison.
 * Does not: generate secrets (session-token.ts does).
 * Why: cache keys, session storage and IP keys must never contain the raw value.
 */
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * SHA-256 of a string as lowercase hex.
 * @param value - Input text.
 * @returns 64-character hex digest.
 * @example sha256("abc").length // 64
 */
export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/**
 * Compares two strings in constant time (for equal lengths).
 * @param a - First value.
 * @param b - Second value.
 * @returns True when equal.
 */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}
