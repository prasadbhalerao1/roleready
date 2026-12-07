/**
 * @file Designed error pages: not found, crash, new version available, offline, rate limited.
 * Owns: plain-language cause, what still works, one primary action and a way home for every failure kind.
 * Does not: decide when an error happened (callers pass the kind).
 * States: one per kind; rate limited shows the reset time when the server sent one.
 * A11y: heading receives focus via the route-focus hook; actions are real buttons/links.
 */
import type { ReactNode } from "react";
import { Link } from "wouter";
import { Compass, RefreshCw, ServerCrash, Timer, WifiOff } from "lucide-react";
import { Button, buttonClass } from "../../components/ui/Button.tsx";
import { ROUTES } from "../../app/routes.ts";

/** Which failure to describe. */
type ErrorKind = "not-found" | "crash" | "update" | "offline" | "rate-limited";

const COPY: Record<ErrorKind, { code: string; title: string; body: string; Icon: typeof Compass }> =
  {
    "not-found": {
      code: "404",
      title: "This page does not exist.",
      body: "The link may be old or mistyped. Your profile and progress are safe.",
      Icon: Compass,
    },
    crash: {
      code: "500",
      title: "Something broke on this screen.",
      body: "Nothing you saved was lost. Try again, or go back to your dashboard.",
      Icon: ServerCrash,
    },
    update: {
      code: "New version",
      title: "RoleReady was just updated.",
      body: "Reload to get the latest version. Your data stays in this browser.",
      Icon: RefreshCw,
    },
    offline: {
      code: "Offline",
      title: "You appear to be offline.",
      body: "Pages you already opened still work. Analysis and Proof Check need a connection.",
      Icon: WifiOff,
    },
    "rate-limited": {
      code: "429",
      title: "Too many requests for a moment.",
      body: "GitHub and our API limit how often we can ask. Wait a little and try again.",
      Icon: Timer,
    },
  };

/** Error page props. */
export interface ErrorPageProps {
  kind: ErrorKind;
  onRetry?: () => void;
  retryAfterSeconds?: number | undefined;
  children?: ReactNode;
}

/**
 * Full error state with recovery actions.
 * @param props - Error page props.
 */
export function ErrorPage({ kind, onRetry, retryAfterSeconds, children }: ErrorPageProps) {
  const { code, title, body, Icon } = COPY[kind];
  return (
    <section
      aria-labelledby="error-title"
      className="mx-auto flex max-w-xl flex-col items-start gap-5 py-10 sm:py-16"
    >
      <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-ink-muted">
        <Icon aria-hidden className="size-3.5" />
        {code}
      </span>
      <h1
        id="error-title"
        className="font-display text-[clamp(2rem,4vw+1rem,3.2rem)] leading-[1.05] font-semibold tracking-tight text-ink"
      >
        {title}
      </h1>
      <p className="text-lg text-ink-muted">
        {body}
        {retryAfterSeconds
          ? ` Try again in about ${String(Math.max(1, Math.ceil(retryAfterSeconds / 60)))} min.`
          : ""}
      </p>
      {children}
      <div className="flex flex-wrap gap-3">
        {onRetry ? (
          <Button onClick={onRetry}>{kind === "update" ? "Reload" : "Try again"}</Button>
        ) : null}
        <Link href={ROUTES.home} className={buttonClass("secondary")}>
          Go home
        </Link>
        <Link href={ROUTES.dashboard} className={buttonClass("ghost")}>
          Open dashboard
        </Link>
      </div>
    </section>
  );
}
