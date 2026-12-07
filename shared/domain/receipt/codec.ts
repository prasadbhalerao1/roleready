/**
 * @file Encodes and decodes the shareable Proof Receipt carried in the URL fragment.
 * Owns: building a receipt from a Proof Check, URI-safe encoding, the size cap and strict decoding.
 * Does not: render the receipt or fetch anything; the fragment never reaches a server.
 * Why: a receipt must be shareable without storing data, and a tampered or oversized link must fail cleanly.
 */
import { RECEIPT_MAX_CHARS } from "../../constants/limits.ts";
import type { ProofResult } from "../../schemas/proof.ts";
import { ReceiptSchema, type Receipt } from "../../schemas/receipt.ts";

/**
 * Builds a receipt from a Proof Check result.
 * @param result - Proof Check result.
 * @param user - GitHub username.
 * @param role - Role slug.
 * @returns Receipt v1.
 */
export function toReceipt(result: ProofResult, user: string, role: string): Receipt {
  return {
    v: 1,
    user,
    role,
    project: result.projectId,
    repo: result.repo,
    at: result.checkedAt,
    criteria: result.criteria.map((c) => ({ id: c.id, label: c.label, status: c.status })),
    upgraded: result.upgradedSkillIds,
  };
}

/**
 * Encodes a receipt for the `#r=` fragment.
 * @param receipt - Receipt to encode.
 * @returns URI-encoded compact JSON.
 * @throws {RangeError} When the encoded receipt exceeds the size cap.
 * @example `/receipt#r=${encodeReceipt(receipt)}`
 */
export function encodeReceipt(receipt: Receipt): string {
  const encoded = encodeURIComponent(JSON.stringify(ReceiptSchema.parse(receipt)));
  if (encoded.length > RECEIPT_MAX_CHARS)
    throw new RangeError("Receipt is too large to share as a link");
  return encoded;
}

/**
 * Decodes and validates a fragment value; never throws.
 * @param value - The text after `#r=`.
 * @returns The receipt, or null when the link is oversized, malformed or tampered with.
 */
export function decodeReceipt(value: string): Receipt | null {
  if (value.length === 0 || value.length > RECEIPT_MAX_CHARS) return null;
  try {
    const parsed = ReceiptSchema.safeParse(JSON.parse(decodeURIComponent(value)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
