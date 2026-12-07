/**
 * @file Health check contract shared by the API and its clients.
 * Owns: the shape of `GET /api/health`.
 * Does not: read configuration or perform I/O.
 * Why: the deploy smoke test and the frontend both parse this response, so one schema keeps them in step.
 */
import { z } from "zod";

/** Response of `GET /api/health`: liveness plus which optional integrations are configured. */
export const HealthResponseSchema = z.strictObject({
  status: z.literal("ok"),
  version: z.string(),
  github: z.boolean(),
  ai: z.boolean(),
  db: z.boolean(),
  tracing: z.boolean(),
});

/** Inferred type of {@link HealthResponseSchema}. */
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
