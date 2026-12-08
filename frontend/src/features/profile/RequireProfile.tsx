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
import { FileSearch, Route, ShieldCheck } from "lucide-react";
import { buttonClass } from "../../components/ui/Button.tsx";
import { DemoButton } from "../demo/DemoButton.tsx";
import { ROUTES } from "../../app/routes.ts";
import type { DerivedProfile } from "./derive.ts";
import { useProfileView } from "./use-profile-view.ts";

/** Everything a profile page receives. */
export interface ProfilePageProps {
  profile: Profile;
  view: DerivedProfile;
  knowledge: Knowledge;
}

const PREVIEW = [
  {
    Icon: FileSearch,
    label: "Cited evidence",
    text: "Every skill links to the file and rule that showed it.",
  },
  {
    Icon: Route,
    label: "Ordered roadmap",
    text: "Gaps ranked by role importance and prerequisites.",
  },
  {
    Icon: ShieldCheck,
    label: "Proof Check",
    text: "Build a project; we check the repo against its criteria.",
  },
] as const;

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
    <section className="mx-auto flex max-w-3xl flex-col gap-5 sm:pt-4">
      <p className="eyebrow">{title}</p>
      <h1 className="text-[clamp(1.75rem,2.2vw+1rem,2.5rem)] text-ink">
        {profile
          ? "This saved profile uses a role that is no longer available."
          : "Nothing here yet."}
      </h1>
      <p className="lede">
        Analyse a public GitHub account, or open the demo profile. Everything is computed in your
        browser and nothing is stored on a server.
      </p>
      <div className="flex flex-wrap items-start gap-3">
        <Link href={ROUTES.analyze} className={buttonClass()}>
          Analyse my GitHub
        </Link>
        <DemoButton variant="secondary" />
      </div>
      <ul className="bento mt-4 sm:grid-cols-3" aria-label="What you get">
        {PREVIEW.map(({ Icon, label, text }) => (
          <li key={label} className="bento-tile gap-2 p-5">
            <span className="icon-tile">
              <Icon aria-hidden className="size-[18px]" />
            </span>
            <span className="font-semibold text-ink">{label}</span>
            <span className="text-sm text-ink-muted">{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
