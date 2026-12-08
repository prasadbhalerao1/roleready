/**
 * @file Landing page: "watch your code turn into evidence" (DESIGN.md §Landing).
 * Owns: page composition - hero with the start form and live demo, sources, ladder, proof demo, honesty, closing CTA.
 * Does not: fetch data; the demo profile loads lazily only when its button is pressed.
 * States: default; demo loading (button busy); demo failure (inline alert).
 * A11y: one h1, section headings in order, decorative layers aria-hidden, every animation has a final static state.
 */
import { EvidenceLadder } from "../features/landing/EvidenceLadder.tsx";
import { HeroComposer } from "../features/landing/HeroComposer.tsx";
import { ProductShot } from "../features/landing/ProductShot.tsx";
import { HonestyStrip, ProofDemo, SourcesSection } from "../features/landing/LandingSections.tsx";
import { StartForm } from "../features/landing/StartForm.tsx";
import { DemoButton } from "../features/demo/DemoButton.tsx";
import { ROUTES } from "../app/routes.ts";
import { catalog } from "@roleready/shared/knowledge/catalog.ts";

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
        <h2 className="mt-2 text-[clamp(1.6rem,2.5vw+1rem,2.4rem)] leading-tight font-semibold tracking-tight text-ink">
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
      <section className="hero hero-stagger flex flex-col items-center gap-6 pt-6 text-center sm:pt-14">
        <p className="eyebrow">Placement prep for engineering students</p>
        <h1 className="max-w-4xl text-[clamp(2.6rem,6vw+0.5rem,5rem)] leading-[0.98] font-semibold tracking-[-0.045em] text-ink">
          Know where you <span className="serif-accent">stand.</span>
        </h1>
        <p className="lede max-w-xl text-center">
          Your GitHub shows what you can actually build. RoleReady turns it into cited evidence, a
          roadmap for your target role, and the next project to prove it.
        </p>
        <HeroComposer />
        <ul className="hero-facts" aria-label="At a glance">
          <li>{catalog.roles.length} roles</li>
          <li>{catalog.projects.length} industry-style projects</li>
          <li>No sign-up</li>
          <li>Resume stays on your device</li>
        </ul>
        <DemoButton redirectTo={ROUTES.dashboard} />
      </section>

      <ProductShot />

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
        <h2 className="text-[clamp(1.6rem,2.5vw+1rem,2.4rem)] leading-tight font-semibold tracking-tight text-ink">
          See what your code already proves.
        </h2>
        <StartForm idPrefix="closing" />
      </section>
    </div>
  );
}
