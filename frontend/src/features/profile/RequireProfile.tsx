/**
 * @file Gate for pages that need a profile: renders children with the derived view, or a designed empty state.
 * Owns: the "no profile yet" and "unknown role" states with their next actions.
 * Does not: create profiles (the Analyze page and the demo button do).
 * A11y: the empty state has an h1 so the page is never untitled for screen readers.
 */
import type { ReactNode } from "react";
import { Link } from "wouter";
import type { Profile } from "@roleready/shared/schemas/profile";
import type { Knowledge } from "@roleready/shared/knowledge";
import { buttonClass } from "../../components/ui/Button.tsx";
import { ROUTES } from "../../app/routes.ts";
import type { DerivedProfile } from "./derive.ts";
import { useProfileView } from "./use-profile-view.ts";

/** Everything a profile page receives. */
export interface ProfilePageProps {
  profile: Profile;
  view: DerivedProfile;
  knowledge: Knowledge;
}

/**
 * Renders `children` when a profile exists.
 * @param props - Page title and render function.
 * @param props.title - Page name used in the empty state.
 * @param props.children - Render function receiving the profile, view and knowledge.
 */
export function RequireProfile({
  title,
  children,
}: {
  title: string;
  children: (props: ProfilePageProps) => ReactNode;
}) {
  const { profile, view, knowledge } = useProfileView();
  if (profile && view) return <>{children({ profile, view, knowledge })}</>;
  return (
    <section className="mx-auto flex max-w-xl flex-col gap-5 py-10">
      <p className="eyebrow">{title}</p>
      <h1 className="font-display text-[clamp(2rem,3vw+1rem,3rem)] leading-tight font-semibold tracking-tight text-ink">
        Start with your GitHub, or try the demo.
      </h1>
      <p className="text-lg text-ink-muted">
        {profile
          ? "Your saved profile uses a role that is no longer available. Start a new analysis."
          : `Your ${title.toLowerCase()} is built from an analysis of your public repositories. Nothing is stored on a server.`}
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href={ROUTES.analyze} className={buttonClass()}>
          Analyse my GitHub
        </Link>
        <Link href={ROUTES.home} className={buttonClass("secondary")}>
          Explore the demo from the home page
        </Link>
      </div>
    </section>
  );
}
