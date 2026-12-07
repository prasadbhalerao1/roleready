/**
 * @file Hono environment typing shared by middleware and module routers.
 * Owns: per-request context variables (request id, signed-in user).
 * Does not: implement middleware.
 * Why: typed `c.get()` access keeps routes free of casts.
 */

/** The signed-in user resolved from the session cookie. */
export interface SessionUser {
  id: string;
  login: string;
  name: string | null;
  avatarUrl: string | null;
}

/** Hono generic environment for this app. */
export interface AppEnv {
  Variables: {
    requestId: string;
    user: SessionUser | undefined;
  };
}
