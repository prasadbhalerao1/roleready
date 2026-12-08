/**
 * @file Tests for the landing composer, product shot, project cards and the resume viewer.
 * Owns: role chips, username validation, optional resume/JD hand-off to Analyze, card states, structured resume view.
 * Does not: test file reading internals (features.test.tsx) or the analysis flow (pages.test.tsx).
 * Why: the composer is the first thing every student uses; it must validate clearly and carry their sources forward.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { describe, expect, it } from "vitest";
import { loadKnowledge } from "@roleready/shared/knowledge";
import { useDraftStore } from "../../store/draft-store.ts";
import { expectAccessible } from "../../test/axe.ts";
import { ProjectCard } from "../projects/ProjectCard.tsx";
import { ResumeView } from "../resume/ResumeView.tsx";
import { structureResume } from "../resume/structure-resume.ts";
import { HeroComposer } from "./HeroComposer.tsx";
import { ProductShot } from "./ProductShot.tsx";

const knowledge = await loadKnowledge();

describe("HeroComposer", () => {
  it("validates, picks a role, carries the JD forward and opens the analysis", async () => {
    const location = memoryLocation({ path: "/", record: true });
    const { container } = render(
      <Router hook={location.hook}>
        <HeroComposer />
      </Router>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Analyse my GitHub" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your GitHub username.");
    await userEvent.click(screen.getByRole("radio", { name: "AI Engineer" }));
    await userEvent.click(screen.getByRole("button", { name: "+ Job description" }));
    await userEvent.type(screen.getByLabelText("Job description"), "Python and LangChain");
    await userEvent.upload(
      screen.getByLabelText(/Attach resume/),
      new File(["plain"], "cv.pdf", { type: "application/pdf" }),
    );
    expect(await screen.findByText(/not a PDF or an image/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("GitHub username"), "octocat");
    await userEvent.click(screen.getByRole("button", { name: "Analyse my GitHub" }));
    expect(location.history.at(-1)).toBe("/analyze?user=octocat&role=ai-engineer");
    expect(useDraftStore.getState().take()).toEqual({
      resumeText: "",
      jdText: "Python and LangChain",
    });
    expect(useDraftStore.getState().take()).toEqual({ resumeText: "", jdText: "" });
    await expectAccessible(container);
  });

  it("renders the product shot accessibly", async () => {
    const { container } = render(<ProductShot />);
    expect(screen.getByText(/Example of the RoleReady dashboard/)).toBeInTheDocument();
    await expectAccessible(container);
  });
});

describe("ProjectCard", () => {
  const project = knowledge.projects.get("be-api-rate-limiter");
  if (!project) throw new Error("fixture");

  it.each([
    [{ status: "proof-checked" as const, milestonesDone: [1] }, false, "Proof-checked"],
    [{ status: "in-progress" as const, milestonesDone: [1] }, false, "In progress"],
    [undefined, true, "Recommended"],
  ])("shows the right state badge (%#)", (progress, recommended, label) => {
    render(
      <ProjectCard
        project={project}
        knowledge={knowledge}
        progress={progress}
        recommended={recommended}
        because="Because it covers Redis."
      />,
    );
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/projects/be-api-rate-limiter");
  });

  it("omits the badge and reason when there is nothing to say", () => {
    render(
      <ProjectCard
        project={project}
        knowledge={knowledge}
        progress={undefined}
        recommended={false}
        because={undefined}
      />,
    );
    expect(screen.queryByText("Recommended")).toBeNull();
  });
});

describe("ResumeView", () => {
  it("highlights matched lines and lists claims with their quotes", async () => {
    const resume = structureResume("Skills\nNode.js and Redis\nHobbies\nChess", [
      ...knowledge.skills.values(),
    ]);
    const { container } = render(<ResumeView resume={resume} />);
    expect(screen.getByText(/Skills recorded as claims/)).toBeInTheDocument();
    expect(screen.getAllByText(/Node.js and Redis/).length).toBeGreaterThan(0);
    await expectAccessible(container);
    const empty = structureResume("Just a name", [...knowledge.skills.values()]);
    render(<ResumeView resume={empty} />);
    expect(screen.getByText("No standard headings found.")).toBeInTheDocument();
  });
});

describe("edge states", () => {
  it("map without a next skill shows no markers; composer rejects bad usernames", async () => {
    const { RoadmapMap } = await import("../roadmap/RoadmapMap.tsx");
    const { deriveProfile } = await import("../profile/derive.ts");
    const { emptyProfile } = await import("../../store/profile-store.ts");
    const view = deriveProfile(emptyProfile("ml-specialist"), knowledge);
    if (!view) throw new Error("view");
    const done = view.phases.map((p) => ({
      ...p,
      items: p.items.map((i) => ({ ...i, status: "done" as const })),
    }));
    render(<RoadmapMap phases={done} nextId={undefined} onOpen={() => undefined} />);
    expect(screen.queryByText("You are here")).toBeNull();
    expect(screen.queryByText("Start here")).toBeNull();
    const location = memoryLocation({ path: "/" });
    render(
      <Router hook={location.hook}>
        <HeroComposer />
      </Router>,
    );
    await userEvent.type(screen.getByLabelText("GitHub username"), "bad--name");
    await userEvent.click(screen.getByRole("button", { name: "Analyse my GitHub" }));
    expect(screen.getByRole("alert")).toHaveTextContent("single hyphens");
    await userEvent.type(screen.getByLabelText("GitHub username"), "x");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("resume input reports text without known skills", async () => {
    const { ResumeInput } = await import("../resume/ResumeInput.tsx");
    render(
      <ResumeInput knowledge={knowledge} resumeSkills={[]} onResumeSkills={() => undefined} />,
    );
    await userEvent.type(
      screen.getByLabelText("Or paste your resume text"),
      "Enjoys painting and travel",
    );
    await userEvent.tab();
    expect(screen.getByRole("status")).toHaveTextContent("No known skills found");
  });
});

describe("StartForm (closing section and Analyze page)", () => {
  it("validates, clears the error on typing and opens the analysis for the chosen role", async () => {
    const { StartForm } = await import("./StartForm.tsx");
    const location = memoryLocation({ path: "/", record: true });
    render(
      <Router hook={location.hook}>
        <StartForm idPrefix="t" />
      </Router>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Analyse my GitHub" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your GitHub username.");
    await userEvent.type(screen.getByLabelText("GitHub username"), "bad--name");
    expect(screen.queryByRole("alert")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Analyse my GitHub" }));
    expect(screen.getByRole("alert")).toHaveTextContent("single hyphens");
    await userEvent.clear(screen.getByLabelText("GitHub username"));
    await userEvent.type(screen.getByLabelText("GitHub username"), "octocat");
    await userEvent.selectOptions(screen.getByLabelText("Target role"), "ml-specialist");
    await userEvent.click(screen.getByRole("button", { name: "Analyse my GitHub" }));
    expect(location.history.at(-1)).toBe("/analyze?user=octocat&role=ml-specialist");
  });
});
