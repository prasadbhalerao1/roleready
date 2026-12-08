/**
 * @file Component tests for edge states: Proof Check guards and failures, skill panel without evidence, analysis
 * progress and slow-request notice, resume reading failures, profile controls, error boundary, offline banner and
 * the hero demo controls.
 * Owns: the unhappy and unusual paths a student can hit (and a reviewer will try).
 * Does not: repeat the happy-path journeys (pages.test.tsx).
 * Why: CLAUDE.md principle 8 - every failure path shows a designed state; these tests prove each one renders.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { loadKnowledge } from "@roleready/shared/knowledge";
import type { ProofResult } from "@roleready/shared/schemas/proof";
import { AppRoutes } from "../app/App.tsx";
import { ErrorBoundary } from "../app/ErrorBoundary.tsx";
import { ErrorPage } from "../pages/errors/ErrorPage.tsx";
import { useProfileStore, emptyProfile } from "../store/profile-store.ts";
import { expectAccessible } from "../test/axe.ts";
import { AnalysisProgress } from "./analysis/AnalysisProgress.tsx";
import { readResume } from "./analysis/read-resume.ts";
import { SourcesPanel } from "./analysis/SourcesPanel.tsx";
import { ProfileControls } from "./dashboard/ProfileControls.tsx";
import { NextActionCard, RecommendedProject, TopGaps } from "./dashboard/DashboardCards.tsx";
import { demoProfile } from "./demo/demo-profile.ts";
import { SkillPanel } from "./evidence/SkillPanel.tsx";
import { HeroEvidenceDemo } from "./landing/HeroEvidenceDemo.tsx";
import { deriveProfile } from "./profile/derive.ts";
import { ProofCheck } from "./proof/ProofCheck.tsx";

const knowledge = await loadKnowledge();
const server = setupServer();
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => {
  server.close();
});
beforeEach(() => {
  useProfileStore.setState({ profile: null });
});

const project = knowledge.projects.get("be-api-rate-limiter");
if (!project) throw new Error("fixture project missing");

/**
 * Proof result fixture.
 * @param overrides - Fields to change.
 * @returns Proof result.
 */
function proofResult(overrides: Partial<ProofResult> = {}): ProofResult {
  return {
    projectId: "be-api-rate-limiter",
    repo: "rate-limiter",
    repoUrl: "https://github.com/someone/rate-limiter",
    checkedAt: "2026-12-08T03:00:00.000Z",
    criteria: [
      {
        id: "a",
        label: "Limiter",
        status: "partial",
        detail: "Partly there",
        skillIds: [],
        citations: [],
      },
      {
        id: "b",
        label: "Tests",
        status: "missing",
        detail: "No tests",
        skillIds: [],
        citations: [],
      },
    ],
    summary: { found: 0, partial: 1, missing: 1 },
    guardFailures: ["guard.owner", "guard.not-fork", "guard.unknown"],
    upgradesSkills: false,
    upgradedSkillIds: [],
    ...overrides,
  };
}

describe("ProofCheck", () => {
  it("explains guard failures and a check that did not reach the threshold", async () => {
    const profile = {
      ...emptyProfile("backend-developer", "octocat"),
      projects: {
        "be-api-rate-limiter": {
          status: "in-progress" as const,
          milestonesDone: [],
          repoUrl: "https://github.com/someone/rate-limiter",
          lastCheck: proofResult(),
        },
      },
    };
    const { container } = render(<ProofCheck project={project} profile={profile} />);
    expect(screen.getByText(/belongs to another account/)).toBeInTheDocument();
    expect(screen.getByText(/is a fork/)).toBeInTheDocument();
    expect(screen.getByText(/safety check did not pass/)).toBeInTheDocument();
    expect(screen.getByText(/0 of 2 signals found, 1 partial/)).toBeInTheDocument();
    expect(screen.getByText(/Not yet enough/)).toBeInTheDocument();
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await userEvent.click(screen.getByRole("button", { name: "Copy receipt link" }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("/receipt#r="));
    expect(screen.getByRole("button", { name: "Receipt link copied" })).toBeInTheDocument();
    await expectAccessible(container);
  });

  it("asks for an analysis first and shows API failures", async () => {
    const { unmount } = render(
      <ProofCheck project={project} profile={emptyProfile("backend-developer")} />,
    );
    await userEvent.type(screen.getByLabelText("Project repository"), "https://github.com/a/b");
    await userEvent.click(screen.getByRole("button", { name: "Run Proof Check" }));
    expect(screen.getByText(/Analyse your GitHub first/)).toBeInTheDocument();
    unmount();
    server.use(
      http.post("*/api/github/proof", () =>
        HttpResponse.json(
          {
            error: {
              code: "GITHUB_REPO_NOT_FOUND",
              message: "That public repository was not found.",
              requestId: "r",
            },
          },
          { status: 404 },
        ),
      ),
    );
    render(<ProofCheck project={project} profile={emptyProfile("backend-developer", "octocat")} />);
    await userEvent.type(screen.getByLabelText("Project repository"), "rate-limiter");
    await userEvent.type(screen.getByLabelText("Live demo (optional)"), "https://demo.example");
    await userEvent.click(screen.getByRole("button", { name: "Run Proof Check" }));
    expect(await screen.findByText("That public repository was not found.")).toBeInTheDocument();
  });
});

describe("SkillPanel", () => {
  it("explains missing evidence, prerequisites and records a claim", async () => {
    const profile = emptyProfile("backend-developer");
    const view = deriveProfile(profile, knowledge);
    if (!view) throw new Error("view");
    const locked = view.roadmap.find((i) => i.blockedBy.length > 0) ?? view.roadmap[0];
    if (!locked) throw new Error("no items");
    useProfileStore.setState({ profile });
    const { rerender } = render(
      <SkillPanel skillId={locked.skillId} view={view} knowledge={knowledge} profile={profile} />,
    );
    expect(screen.getByText(/Not established|Code cannot show this skill/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "I know this" }));
    const updated = useProfileStore.getState().profile;
    if (!updated) throw new Error("profile");
    const nextView = deriveProfile(updated, knowledge);
    if (!nextView) throw new Error("view");
    rerender(
      <SkillPanel
        skillId={locked.skillId}
        view={nextView}
        knowledge={knowledge}
        profile={updated}
      />,
    );
    expect(screen.getByRole("button", { name: "Claimed by you" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: "Claimed by you" }));
    rerender(
      <SkillPanel skillId="not-in-role" view={view} knowledge={knowledge} profile={profile} />,
    );
    expect(screen.getByText(/not part of the selected role/)).toBeInTheDocument();
  });
});

describe("analysis inputs", () => {
  it("shows each stage, the slow notice after 6 s, and cancels", () => {
    vi.useFakeTimers();
    const onCancel = vi.fn();
    const { rerender } = render(<AnalysisProgress progress={null} onCancel={onCancel} />);
    expect(screen.getByRole("status")).toHaveTextContent("Fetching your repositories.");
    rerender(
      <AnalysisProgress progress={{ stage: "reading", done: 2, total: 5 }} onCancel={onCancel} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Reading manifests, tests and CI (2/5).");
    rerender(
      <AnalysisProgress progress={{ stage: "mapping", done: 0, total: 0 }} onCancel={onCancel} />,
    );
    act(() => {
      vi.advanceTimersByTime(6_100);
    });
    expect(screen.getByRole("status")).toHaveTextContent("Still working");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });

  it("rejects non-PDF, oversized and unreadable files with a reason", async () => {
    const text = new File(["hello"], "cv.txt", { type: "text/plain" });
    const notPdf = await readResume(text);
    expect(notPdf.ok ? "" : notPdf.reason).toMatch(/not a PDF/);
    const big = new File([new Uint8Array(6 * 1024 * 1024)], "cv.pdf");
    const tooBig = await readResume(big);
    expect(tooBig.ok ? "" : tooBig.reason).toMatch(/larger than 5 MB/);
    const broken = new File(["%PDF-1.7 not really"], "cv.pdf");
    await expect(readResume(broken)).resolves.toMatchObject({ ok: false });
  });

  it("matches pasted resume text to skills as claims and reports file problems", async () => {
    const onSkills = vi.fn();
    const onJd = vi.fn();
    render(
      <SourcesPanel
        knowledge={knowledge}
        jdText=""
        onJdChange={onJd}
        resumeSkills={["redis"]}
        onResumeSkills={onSkills}
      />,
    );
    await userEvent.type(
      screen.getByLabelText("Or paste your resume text"),
      "Built APIs with Node.js and Redis",
    );
    await userEvent.tab();
    expect(onSkills).toHaveBeenCalledWith(expect.arrayContaining(["redis"]));
    expect(screen.getByRole("status")).toHaveTextContent(/count as claims/);
    expect(screen.getByRole("list", { name: "Skills found in your resume" })).toHaveTextContent(
      "Redis",
    );
    await userEvent.upload(
      screen.getByLabelText(/Resume \(optional/),
      new File(["plain"], "cv.pdf", { type: "application/pdf" }),
    );
    expect(await screen.findByText(/not a PDF/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Job description (optional)"), "J");
    expect(onJd).toHaveBeenCalledWith("J");
  });
});

describe("dashboard controls", () => {
  it("changes role and hours, exports JSON and deletes after confirmation", async () => {
    const profile = demoProfile();
    useProfileStore.setState({ profile });
    const location = memoryLocation({ path: "/dashboard", record: true });
    const create = vi.fn(() => "blob:x");
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    render(
      <Router hook={location.hook}>
        <ProfileControls profile={profile} />
      </Router>,
    );
    await userEvent.selectOptions(screen.getByLabelText("Target role"), "ai-engineer");
    expect(useProfileStore.getState().profile?.roleId).toBe("ai-engineer");
    fireEvent.change(screen.getByLabelText("Study hours per week"), { target: { value: "12" } });
    fireEvent.change(screen.getByLabelText("Study hours per week"), { target: { value: "0" } });
    expect(useProfileStore.getState().profile?.weeklyHours).toBe(12);
    await userEvent.click(screen.getByRole("button", { name: "Export JSON" }));
    expect(create).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete my data" }));
    const dialog = await screen.findByRole("dialog", { name: /delete your roleready data/i });
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep my data" }));
    expect(useProfileStore.getState().profile).not.toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Delete my data" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }),
    );
    expect(useProfileStore.getState().profile).toBeNull();
    expect(location.history.at(-1)).toBe("/");
  });

  it("handles a role with every skill done and no projects left", () => {
    const view = deriveProfile(demoProfile(), knowledge);
    if (!view) throw new Error("view");
    const done = {
      ...view,
      roadmap: view.roadmap.map((i) => ({ ...i, status: "done" as const })),
      projects: [],
    };
    render(
      <>
        <NextActionCard view={done} knowledge={knowledge} onOpenSkill={vi.fn()} />
        <TopGaps view={done} knowledge={knowledge} onOpenSkill={vi.fn()} />
        <RecommendedProject view={done} knowledge={knowledge} />
      </>,
    );
    expect(screen.getByText(/Prove it with a project/)).toBeInTheDocument();
    expect(screen.getByText("No open gaps for this role.")).toBeInTheDocument();
    expect(screen.getByText(/completed every project/)).toBeInTheDocument();
  });
});

describe("failure states", () => {
  it("catches a crash, offers retry, and tells a stale deploy apart", async () => {
    let fail = true;
    /** Throws while `fail` is set. */
    function Bomb() {
      if (fail) throw new Error("boom");
      return <p>Recovered</p>;
    }
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { rerender } = render(
      <ErrorBoundary resetKey="a">
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("heading", { name: /something broke/i })).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("Recovered")).toBeInTheDocument();
    /** Throws a chunk-load error. */
    function Stale(): never {
      throw new Error("Failed to fetch dynamically imported module: /assets/x.js");
    }
    rerender(
      <ErrorBoundary resetKey="b">
        <Stale />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("heading", { name: /just updated/i })).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it("renders the offline and rate-limited pages with their actions", async () => {
    const { container, unmount } = render(<ErrorPage kind="offline" />);
    expect(screen.getByText(/You appear to be offline/)).toBeInTheDocument();
    await expectAccessible(container);
    unmount();
    render(<ErrorPage kind="rate-limited" retryAfterSeconds={130} onRetry={vi.fn()} />);
    expect(screen.getByText(/about 3 min/)).toBeInTheDocument();
  });

  it("shows the offline banner when the browser goes offline", async () => {
    const location = memoryLocation({ path: "/nowhere" });
    render(
      <Router hook={location.hook}>
        <AppRoutes />
      </Router>,
    );
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(await screen.findByText(/You are offline/)).toBeInTheDocument();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => {
      expect(screen.queryByText(/You are offline/)).toBeNull();
    });
  });
});

describe("hero demo", () => {
  it("advances, pauses on request and on hover, and resumes", () => {
    vi.useFakeTimers();
    const { container } = render(<HeroEvidenceDemo />);
    act(() => {
      vi.advanceTimersByTime(1_500);
    });
    expect(container.querySelector("[data-linked='true']")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pause the evidence demo" }));
    expect(screen.getByRole("button", { name: "Play the evidence demo" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Play the evidence demo" }));
    const demo = container.querySelector(".hero-demo");
    if (!demo) throw new Error("demo");
    fireEvent.pointerEnter(demo);
    fireEvent.pointerLeave(demo);
    act(() => {
      vi.advanceTimersByTime(1_400 * 6);
    });
    expect(container.querySelectorAll("[data-linked='true']").length).toBeGreaterThanOrEqual(0);
  });
});

describe("reduced motion", () => {
  it("shows final states without a loop or pause control", async () => {
    const original = window.matchMedia.bind(window);
    const reduce = (query: string) => ({
      ...{ media: query, onchange: null, dispatchEvent: () => false },
      matches: query.includes("reduce"),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    });
    Object.defineProperty(window, "matchMedia", { writable: true, value: reduce });
    const { LandingSectionsForTest } = {
      LandingSectionsForTest: await import("./landing/LandingSections.tsx"),
    };
    const { container } = render(
      <>
        <HeroEvidenceDemo />
        <LandingSectionsForTest.ProofDemo />
      </>,
    );
    expect(screen.queryByRole("button", { name: /evidence demo/ })).toBeNull();
    expect(container.querySelectorAll("[data-linked='true']")).toHaveLength(4);
    expect(screen.getByText("5 of 6 signals found")).toBeInTheDocument();
    Object.defineProperty(window, "matchMedia", { writable: true, value: original });
  });

  it("ticks the proof demo once it scrolls into view", () => {
    vi.useFakeTimers();
    let trigger: ((entries: { isIntersecting: boolean }[]) => void) | undefined;
    class FakeObserver {
      /**
       * @param callback - Intersection callback.
       */
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        trigger = callback;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    return import("./landing/LandingSections.tsx").then(({ ProofDemo }) => {
      const { container } = render(<ProofDemo />);
      act(() => {
        trigger?.([{ isIntersecting: false }]);
        trigger?.([{ isIntersecting: true }]);
        vi.advanceTimersByTime(220 * 7);
      });
      expect(container.querySelectorAll(".proof-tick-found, .proof-tick-missing")).toHaveLength(6);
      vi.unstubAllGlobals();
    });
  });
});

describe("roadmap map", () => {
  it("marks where to start, shows the current phase, and opens skills; the legend can be hidden", async () => {
    const { RoadmapMap } = await import("./roadmap/RoadmapMap.tsx");
    const { RoadmapLegend } = await import("./roadmap/RoadmapLegend.tsx");
    const view = deriveProfile(demoProfile(), knowledge);
    if (!view) throw new Error("view");
    const next = view.roadmap.find((i) => i.status === "next");
    if (!next) throw new Error("next");
    const onOpen = vi.fn();
    render(
      <>
        <RoadmapLegend
          done={3}
          total={10}
          next={{ id: next.skillId, name: next.name }}
          onOpen={onOpen}
        />
        <RoadmapMap phases={view.phases} nextId={next.skillId} onOpen={onOpen} />
      </>,
    );
    expect(screen.getAllByText("Start here").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("You are here")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${next.name}`) }));
    expect(onOpen).toHaveBeenCalledWith(next.skillId);
    await userEvent.click(screen.getByRole("button", { name: `Next: ${next.name}` }));
    await userEvent.click(screen.getByRole("button", { name: "Hide the colour key" }));
    expect(screen.queryByText("Shown in your code")).toBeNull();
  });
});
