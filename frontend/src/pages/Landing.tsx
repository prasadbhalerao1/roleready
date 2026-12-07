/**
 * @file Landing page: "watch your code turn into evidence" (DESIGN.md §Landing).
 * Owns: page composition - hero with the start form and live demo, sources, ladder, proof demo, honesty, closing CTA.
 * Does not: fetch data; the demo profile loads lazily only when its button is pressed.
 * States: default; demo loading (button busy); demo failure (inline alert).
 * A11y: one h1, section headings in order, decorative layers aria-hidden, every animation has a final static state.
 */
import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight } from "lucide-react";
import { Button } from "../components/ui/Button.tsx";
import { Alert } from "../components/ui/Feedback.tsx";
import { EvidenceLadder } from "../features/landing/EvidenceLadder.tsx";
import { HeroEvidenceDemo } from "../features/landing/HeroEvidenceDemo.tsx";
import { HonestyStrip, ProofDemo, SourcesSection } from "../features/landing/LandingSections.tsx";
import { StartForm } from "../features/landing/StartForm.tsx";
import { useProfileStore } from "../store/profile-store.ts";
import { ROUTES } from "../app/routes.ts";

/** "Explore a demo profile" button: loads the bundled demo analysis into the store and opens the dashboard. */
function DemoButton() {
  const [, navigate] = useLocation();
  const load = useProfileStore((s) => s.load);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const open = async () => {
    setState("loading");
    try {
      const { demoProfile } = await import("../features/demo/demo-profile.ts");
      load(demoProfile());
      navigate(ROUTES.dashboard);
    } catch {
      setState("error");
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <Button
        variant="ghost"
        className="-ml-3 self-start"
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

/**
 * Section wrapper with an eyebrow and heading.
 * @param props - Section props.
 * @param props.eyebrow - Small label above the heading.
 * @param props.title - Heading text.
 * @param props.children - Content.
 */
function Section({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-8 border-t border-border pt-12 sm:pt-16">
      <div className="max-w-2xl">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-2 font-display text-[clamp(1.6rem,2.5vw+1rem,2.4rem)] leading-tight font-semibold tracking-tight text-ink">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

/** Landing page. */
export default function Landing() {
  return (
    <div className="flex flex-col gap-16 sm:gap-24">
      <section className="hero grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col gap-6">
          <p className="eyebrow">Placement prep for engineering students</p>
          <h1 className="font-display text-[clamp(2.4rem,5vw+1rem,4.25rem)] leading-[1.02] font-semibold tracking-[-0.02em] text-ink">
            Know where you <span className="hero-underline">stand.</span>
          </h1>
          <p className="max-w-xl text-lg text-ink-muted">
            Pick a role and enter your GitHub username. RoleReady reads your public code, shows
            which skills it actually demonstrates with a link to every file, and tells you what to
            build next.
          </p>
          <StartForm idPrefix="hero" />
          <DemoButton />
        </div>
        <HeroEvidenceDemo />
      </section>

      <Section eyebrow="How it works" title="Three sources, three different jobs.">
        <SourcesSection />
      </Section>

      <Section
        eyebrow="The evidence ladder"
        title="Not all signals are equal. We tell you which one you have."
      >
        <EvidenceLadder />
      </Section>

      <Section
        eyebrow="Proof Check"
        title="Build the recommended project. We check the repo, criterion by criterion."
      >
        <div className="grid gap-8 md:grid-cols-2 md:items-center">
          <p className="max-w-md text-lg text-ink-muted">
            Each project comes with milestones and acceptance criteria. When you push your repo,
            Proof Check reads it and reports which criteria it found, with the file for each. Pass
            the threshold and the skills it covers move up to{" "}
            <strong className="text-ink">Proof-checked</strong>, with a receipt link you can share.
          </p>
          <ProofDemo />
        </div>
      </Section>

      <HonestyStrip />

      <section className="flex flex-col gap-6 rounded-[var(--radius-card)] border border-border bg-surface p-6 sm:p-10">
        <h2 className="font-display text-[clamp(1.6rem,2.5vw+1rem,2.4rem)] leading-tight font-semibold tracking-tight text-ink">
          See what your code already proves.
        </h2>
        <StartForm idPrefix="closing" />
      </section>
    </div>
  );
}
