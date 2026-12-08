/**
 * @file Hashing helper.
 * Owns: SHA-256 hex digests.
 * Does not: generate or store secrets.
 * Why: AI cache keys, trace metadata and rate-limit keys must never hold raw prompt text or client IP addresses.
 */
import { createHash } from "node:crypto";

/**
 * SHA-256 of a string as lowercase hex.
 * @param value - Input text.
 * @returns 64-character hex digest.
 * @example sha256("abc").length // 64
 */
export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
