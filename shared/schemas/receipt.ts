/**
 * @file Proof Receipt payload carried in the URL fragment (`/receipt#r=…`).
 * Owns: the compact, versioned receipt shape.
 * Does not: encode or decode (shared/domain/receipt/codec.ts does).
 * Why: fragments never reach a server, so a receipt is shareable without storing anything; a strict schema
 * means a tampered link fails to decode instead of rendering forged fields.
 */
import { z } from "zod";
import { GithubLoginSchema, IsoDateSchema, SlugSchema } from "./common.ts";
import { CriterionStatusSchema } from "./proof.ts";

/** Receipt v1. Field names are short because they travel in a URL. */
export const ReceiptSchema = z.strictObject({
  v: z.literal(1),
  user: GithubLoginSchema,
  role: SlugSchema,
  project: SlugSchema,
  repo: z.string().max(140),
  at: IsoDateSchema,
  criteria: z
    .array(
      z.strictObject({
        id: z.string().max(80),
        label: z.string().max(200),
        status: CriterionStatusSchema,
      }),
    )
    .min(1)
    .max(20),
  upgraded: z.array(SlugSchema).max(20),
});

/** Inferred type of {@link ReceiptSchema}. */
export type Receipt = z.infer<typeof ReceiptSchema>;
