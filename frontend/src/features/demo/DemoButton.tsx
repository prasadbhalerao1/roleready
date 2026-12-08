/**
 * @file "Explore a demo profile" button: lazily loads the demo snapshot into the profile store.
 * Owns: the loading and failure states of that one action.
 * Does not: bundle the demo data or the profile store with the page; both load on click, which keeps zod out of
 * the landing bundle.
 * States: idle, loading (button busy), error (inline alert with the cause).
 * A11y: real button; the error is announced with role="alert".
 */
import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight } from "lucide-react";
import { Button } from "../../components/ui/Button.tsx";
import { Alert } from "../../components/ui/Feedback.tsx";

/** Button props. */
export interface DemoButtonProps {
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
  /** Where to go after loading; omit to stay on the current page (it re-renders with the demo). */
  redirectTo?: string;
}

/**
 * Loads the demo profile.
 * @param props - Button props.
 */
export function DemoButton({ variant = "ghost", className, redirectTo }: DemoButtonProps) {
  const [, navigate] = useLocation();
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const open = async () => {
    setState("loading");
    try {
      const [{ demoProfile }, { useProfileStore }] = await Promise.all([
        import("./demo-profile.ts"),
        import("../../store/profile-store.ts"),
      ]);
      useProfileStore.getState().load(demoProfile());
      if (redirectTo) navigate(redirectTo);
    } catch {
      setState("error");
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <Button
        variant={variant}
        className={className}
        loading={state === "loading"}
        loadingLabel="Loading demo…"
        onClick={() => void open()}
      >
        Explore a demo profile <ArrowRight aria-hidden className="size-4" />
      </Button>
      {state === "error" ? (
        <Alert
          tone="danger"
          title="The demo could not load. Check your connection and try again."
        />
      ) : null}
    </div>
  );
}
