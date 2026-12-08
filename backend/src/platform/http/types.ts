/**
 * @file Hono environment typing shared by middleware and module routers.
 * Owns: per-request context variables (the request id; there are no accounts, D-065).
 * Does not: implement middleware.
 * Why: typed `c.get()` access keeps routes free of casts.
 */

/** Hono generic environment for this app. */
export interface AppEnv {
  Variables: {
    requestId: string;
  };
}
