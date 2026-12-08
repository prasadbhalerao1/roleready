/**
 * @file Typed client for the Sarathi API (same origin `/api`, proxied to the API project by Vercel/Vite).
 * Owns: JSON requests, response validation with the shared zod schemas, NDJSON progress streaming, error mapping
 * and the optional bring-your-own-key headers.
 * Does not: cache, retry automatically, or store keys (the caller passes BYOK settings per call).
 * Why: every byte from the network is untrusted, so responses are parsed by the same schemas the server uses.
 */
import type { z } from "zod";
import {
  BriefingResponseSchema,
  JdResponseSchema,
  type BriefingRequest,
  type JdRequest,
} from "@roleready/shared/schemas/ai";
import { BYOK_HEADERS, type Byok } from "@roleready/shared/schemas/byok";
import { ErrorBodySchema } from "@roleready/shared/schemas/common";
import {
  AnalysisEventSchema,
  ReposResponseSchema,
  type AnalysisEvent,
  type AnalysisResult,
  type AnalyzeRequest,
  type ReposRequest,
} from "@roleready/shared/schemas/github";
import { HealthResponseSchema } from "@roleready/shared/schemas/health";
import { ProofResultSchema, type ProofRequest } from "@roleready/shared/schemas/proof";

/** Error with a stable code the UI maps to a designed state. */
export class ApiError extends Error {
  /**
   * @param code - Server error code, or NETWORK / BAD_RESPONSE for client-side failures.
   * @param message - User-facing message (server messages are already written for people).
   * @param details - HTTP status, request id and retry hint.
   * @param details.status - HTTP status (0 when the request never completed).
   * @param details.requestId - Server request id for support.
   * @param details.retryAfterSeconds - Seconds until a rate limit resets.
   */
  constructor(
    readonly code: string,
    message: string,
    readonly details: {
      status: number;
      requestId?: string | undefined;
      retryAfterSeconds?: number | undefined;
    } = { status: 0 },
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Per-call options. */
export interface CallOptions {
  signal?: AbortSignal | undefined;
  byok?: Byok | undefined;
}

const NETWORK_MESSAGE = "We could not reach the server. Check your connection and try again.";
const BAD_RESPONSE_MESSAGE = "The server sent an unexpected reply. Please try again.";

/**
 * The error for a reply that is not in the agreed shape (wrong JSON, wrong schema, empty body).
 * @param status - HTTP status of the reply (0 when unknown).
 * @param message - User-facing message; defaults to the generic "unexpected reply".
 * @returns ApiError with code BAD_RESPONSE.
 */
function badResponse(status = 0, message = BAD_RESPONSE_MESSAGE): ApiError {
  return new ApiError("BAD_RESPONSE", message, { status });
}

/**
 * Whether a thrown value is the browser's abort signal (a cancelled request, not a failure).
 * @param error - Caught value.
 * @returns True for an AbortError.
 */
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * Builds request headers, adding BYOK headers only when the student configured their own provider.
 * @param byok - Optional provider settings.
 * @returns Header record.
 */
function headersFor(byok: Byok | undefined): Record<string, string> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
  };
  if (!byok) return headers;
  headers[BYOK_HEADERS.provider] = byok.provider;
  headers[BYOK_HEADERS.model] = byok.model;
  if (byok.apiKey) headers[BYOK_HEADERS.key] = byok.apiKey;
  return headers;
}

/**
 * Converts a failed response into an ApiError, falling back to a generic message when the body is not ours.
 * @param response - Non-OK response.
 * @returns ApiError to throw.
 */
async function toApiError(response: Response): Promise<ApiError> {
  const parsed = ErrorBodySchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) return badResponse(response.status);
  const { code, message, requestId, retryAfterSeconds } = parsed.data.error;
  return new ApiError(code, message, { status: response.status, requestId, retryAfterSeconds });
}

/**
 * Sends a request and returns the raw response, mapping network failures and aborts.
 * @param path - API path.
 * @param init - Fetch options.
 * @returns OK response.
 */
async function send(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    // Absolute URL on our own origin (same request in the browser; lets Node-based tests intercept it too).
    response = await fetch(new URL(path, window.location.origin), {
      credentials: "same-origin",
      ...init,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError("NETWORK", NETWORK_MESSAGE);
  }
  if (!response.ok) throw await toApiError(response);
  return response;
}

/**
 * Reads a JSON body and validates it against the shared schema.
 * @param response - OK response.
 * @param schema - Response schema.
 * @returns Parsed body.
 * @throws {ApiError} BAD_RESPONSE when the body is not valid JSON or does not match the schema.
 */
async function readValidated<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw badResponse(response.status);
  return parsed.data;
}

/**
 * POSTs JSON and validates the reply.
 * @param path - API path.
 * @param body - Request body.
 * @param schema - Response schema.
 * @param options - Abort signal and BYOK settings.
 * @returns Parsed response.
 */
async function postJson<T>(
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  options: CallOptions = {},
): Promise<T> {
  const response = await send(path, {
    method: "POST",
    headers: headersFor(options.byok),
    body: JSON.stringify(body),
    signal: options.signal ?? null,
  });
  return readValidated(response, schema);
}

/**
 * Reads an NDJSON body line by line, yielding validated analysis events.
 * @param body - Response stream.
 * @yields {AnalysisEvent} One validated event per line.
 */
async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AnalysisEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += value ? decoder.decode(value, { stream: true }) : "";
    const lines = done ? [buffer] : buffer.split("\n");
    buffer = done ? "" : (lines.pop() ?? "");
    for (const line of lines.filter((l) => l.trim())) {
      let raw: unknown;
      try {
        raw = JSON.parse(line);
      } catch {
        throw badResponse();
      }
      const parsed = AnalysisEventSchema.safeParse(raw);
      if (parsed.success) yield parsed.data;
    }
    if (done) return;
  }
}

/** Progress callback for the analysis stream. */
type ProgressHandler = (event: Extract<AnalysisEvent, { type: "progress" }>) => void;

/**
 * Runs a streamed GitHub analysis.
 * @param request - Username, role and selected repositories.
 * @param onProgress - Called for each stage update.
 * @param options - Abort signal.
 * @returns The analysis result.
 */
async function analyze(
  request: AnalyzeRequest,
  onProgress: ProgressHandler,
  options: CallOptions = {},
): Promise<AnalysisResult> {
  const response = await send("/api/github/analyze", {
    method: "POST",
    // The route streams NDJSON only when asked; with Accept: application/json it replies with one JSON object.
    headers: { ...headersFor(undefined), accept: "application/x-ndjson" },
    body: JSON.stringify(request),
    signal: options.signal ?? null,
  });
  if (!response.body)
    throw badResponse(response.status, "The server sent an empty reply. Please try again.");
  for await (const event of readEvents(response.body)) {
    if (event.type === "progress") onProgress(event);
    else if (event.type === "error")
      throw new ApiError(event.code, event.message, { status: response.status });
    else return event.data;
  }
  throw badResponse(response.status, "The analysis ended without a result. Please try again.");
}

/** The API surface used by the app. */
export const api = {
  health: async (options: CallOptions = {}) => {
    const response = await send("/api/health", {
      headers: { accept: "application/json" },
      signal: options.signal ?? null,
    });
    return readValidated(response, HealthResponseSchema);
  },
  repos: (request: ReposRequest, options?: CallOptions) =>
    postJson("/api/github/repos", request, ReposResponseSchema, options),
  analyze,
  proof: (request: ProofRequest, options?: CallOptions) =>
    postJson("/api/github/proof", request, ProofResultSchema, options),
  jd: (request: JdRequest, options?: CallOptions) =>
    postJson("/api/ai/jd", request, JdResponseSchema, options),
  briefing: (request: BriefingRequest, options?: CallOptions) =>
    postJson("/api/ai/briefing", request, BriefingResponseSchema, options),
};

/**
 * Friendly sentence for any thrown value.
 * @param error - Caught value.
 * @returns Message safe to show.
 */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Please try again.";
}
