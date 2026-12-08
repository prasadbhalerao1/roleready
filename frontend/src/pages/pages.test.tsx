/**
 * @file Page-level tests: every route renders its designed states, key workflows work end to end against a mocked
 * API, and each page passes axe.
 * Owns: the user journeys (landing → analyse → dashboard → skill → roadmap → project → Proof Check → receipt).
 * Does not: hit the real API (MSW) or test the engine's maths (shared tests do).
 * Why: these are the flows a student and a reviewer actually use; they must work with the keyboard and screen readers.
 */
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { encodeReceipt } from "@roleready/shared/domain/receipt/codec";
import type { Profile } from "@roleready/shared/schemas/profile";
import { AppRoutes } from "../app/App.tsx";
import { isChunkLoadError } from "../app/ErrorBoundary.tsx";
import { demoProfile } from "../features/demo/demo-profile.ts";
import { useProfileStore } from "../store/profile-store.ts";
import { useSettingsStore } from "../store/settings-store.ts";
import { expectAccessible } from "../test/axe.ts";

const server = setupServer(
  http.post("*/api/ai/briefing", () =>
    HttpResponse.json(
      { error: { code: "INTERNAL", message: "x", requestId: "r" } },
      { status: 500 },
    ),
  ),
);
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});
beforeEach(() => {
  useProfileStore.setState({ profile: null });
  useSettingsStore.setState({ byok: null });
});

/**
 * Renders the app at a path with an optional stored profile.
 * @param path - Starting path (may include a query).
 * @param profile - Profile to preload.
 * @returns Memory history and render result.
 */
function renderAt(path: string, profile?: Profile) {
  if (profile) useProfileStore.setState({ profile });
  const [pathname = "/", search = ""] = path.split("?");
  const location = memoryLocation({ path: pathname, searchPath: search, record: true });
  const view = render(
    <Router hook={location.hook} searchHook={location.searchHook}>
      <AppRoutes />
    </Router>,
  );
  return { ...view, history: location.history };
}

describe("landing", () => {
  it("validates the username and opens the analysis for a valid one", async () => {
    const { container, history } = renderAt("/");
    expect(
      screen.getByRole("heading", { level: 1, name: /know where you stand/i }),
    ).toBeInTheDocument();
    const [submit] = screen.getAllByRole("button", { name: "Analyse my GitHub" });
    if (!submit) throw new Error("no submit");
    await userEvent.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your GitHub username.");
    await userEvent.type(
      screen.getAllByLabelText("GitHub username")[0] ?? document.body,
      "bad--name",
    );
    await userEvent.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent("single hyphens");
    await userEvent.clear(screen.getAllByLabelText("GitHub username")[0] ?? document.body);
    await userEvent.type(
      screen.getAllByLabelText("GitHub username")[0] ?? document.body,
      "@octocat",
    );
    await userEvent.click(submit);
    expect(history.at(-1)).toBe("/analyze?user=octocat&role=backend-developer");
    await expectAccessible(container);
  });

  it("loads the demo profile into the dashboard", async () => {
    renderAt("/");
    await userEvent.click(screen.getByRole("button", { name: /explore a demo profile/i }));
    expect(
      await screen.findByRole("heading", { level: 1, name: /code proves/i }, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(useProfileStore.getState().profile?.githubUsername).toBe("prasadbhalerao1");
  });
});

describe("dashboard", () => {
  it("shows an empty state with next steps when there is no profile", async () => {
    renderAt("/dashboard");
    expect(await screen.findByRole("heading", { name: "Nothing here yet." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Analyse my GitHub" })).toHaveAttribute(
      "href",
      "/analyze",
    );
  });

  it("renders evidence, opens a skill with citations and falls back to a labelled template briefing", async () => {
    const { container } = renderAt("/dashboard", demoProfile());
    expect(await screen.findByRole("heading", { name: "Evidence map" })).toBeInTheDocument();
    expect(await screen.findByText("Template summary")).toBeInTheDocument();
    const skills = screen.getByRole("list", { name: "Skills with evidence" });
    const [first] = within(skills).getAllByRole("button");
    if (!first) throw new Error("no skills");
    first.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(within(skills).getAllByRole("button")[1]).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByText("Evidence")).toBeInTheDocument();
    expect(within(drawer).getAllByText(/does not prove/i).length).toBeGreaterThan(0);
    await userEvent.click(within(drawer).getByRole("button", { name: "Mark as learning" }));
    expect(within(drawer).getByRole("button", { name: "Learning this" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await userEvent.click(screen.getByRole("button", { name: "View as table" }));
    expect(screen.getByRole("table")).toBeInTheDocument();
    await expectAccessible(container);
  });
});

describe("roadmap and projects", () => {
  it("switches roadmap views with the keyboard", async () => {
    const { container } = renderAt("/roadmap", demoProfile());
    const phases = await screen.findByRole("tab", { name: "Phases" });
    phases.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Weekly plan" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText(/hours a week/)).toBeInTheDocument();
    await expectAccessible(container);
  });

  it("lists ranked projects and unlocks milestones in order", async () => {
    const { container } = renderAt("/projects", demoProfile());
    expect(await screen.findByText("Recommended")).toBeInTheDocument();
    await expectAccessible(container);
    const projectId = useProfileStore.getState().profile ? "be-api-rate-limiter" : "";
    renderAt(`/projects/${projectId}`, demoProfile());
    const first = await screen.findByRole("checkbox", { name: /milestone 1/i });
    const second = screen.getByRole("checkbox", { name: /milestone 2/i });
    expect(second).toBeDisabled();
    await userEvent.click(first);
    expect(second).toBeEnabled();
  });

  it("shows the not-found page for an unknown project", async () => {
    renderAt("/projects/nope", demoProfile());
    expect(await screen.findByRole("heading", { name: /does not exist/i })).toBeInTheDocument();
  });
});

describe("proof check and receipt", () => {
  it("starts a fresh Proof Check form when the route switches to another project", async () => {
    useProfileStore.setState({ profile: demoProfile() });
    const location = memoryLocation({ path: "/projects/be-api-rate-limiter" });
    render(
      <Router hook={location.hook}>
        <AppRoutes />
      </Router>,
    );
    const first = await screen.findByLabelText("Project repository");
    await userEvent.clear(first);
    await userEvent.type(first, "https://github.com/someone/rate-limiter");
    act(() => {
      location.navigate("/projects/be-url-shortener");
    });
    await screen.findByRole("heading", { level: 1, name: /shortener/i });
    expect(screen.getByLabelText("Project repository")).not.toHaveValue(
      "https://github.com/someone/rate-limiter",
    );
  });

  it("validates the repo URL, runs the check and records the result", async () => {
    server.use(
      http.post("*/api/github/proof", () =>
        HttpResponse.json({
          projectId: "be-api-rate-limiter",
          repo: "rate-limiter",
          repoUrl: "https://github.com/prasadbhalerao1/rate-limiter",
          checkedAt: "2026-12-08T03:00:00.000Z",
          criteria: [
            {
              id: "c1",
              label: "Token bucket implemented",
              status: "found",
              detail: "Found in src/limiter.ts",
              skillIds: ["redis"],
              citations: [{ path: "src/limiter.ts" }],
            },
          ],
          summary: { found: 1, partial: 0, missing: 0 },
          guardFailures: [],
          upgradesSkills: true,
          upgradedSkillIds: ["redis"],
        }),
      ),
    );
    renderAt("/projects/be-api-rate-limiter", demoProfile());
    const input = await screen.findByLabelText("Project repository");
    await userEvent.clear(input);
    await userEvent.type(input, "not a url");
    await userEvent.click(screen.getByRole("button", { name: "Run Proof Check" }));
    expect(screen.getByText(/use a link like/i)).toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.type(input, "https://github.com/prasadbhalerao1/rate-limiter");
    await userEvent.click(screen.getByRole("button", { name: "Run Proof Check" }));
    expect(await screen.findByText(/1 of 1 signals found/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /rate-limiter \/ src\/limiter.ts/ })).toHaveAttribute(
      "href",
      "https://github.com/prasadbhalerao1/rate-limiter/blob/HEAD/src/limiter.ts",
    );
    expect(useProfileStore.getState().profile?.projects["be-api-rate-limiter"]?.status).toBe(
      "proof-checked",
    );
  });

  it("renders a valid receipt and rejects a tampered one", async () => {
    const fragment = encodeReceipt({
      v: 1,
      user: "octocat",
      role: "backend-developer",
      project: "be-api-rate-limiter",
      repo: "rate-limiter",
      at: "2026-12-08T03:00:00.000Z",
      criteria: [{ id: "c1", label: "Limiter", status: "found" }],
      upgraded: ["redis"],
    });
    window.location.hash = `#r=${fragment}`;
    const { container, unmount } = renderAt("/receipt");
    expect(await screen.findByText(/1 of 1 signals found/)).toBeInTheDocument();
    expect(screen.getByText(/not a certification/i)).toBeInTheDocument();
    await expectAccessible(container);
    unmount();
    window.location.hash = "#r=%7Bbroken";
    renderAt("/receipt");
    expect(await screen.findByText(/incomplete or was changed/i)).toBeInTheDocument();
    window.location.hash = "";
  });
});

describe("settings, analysis and errors", () => {
  it("validates and saves bring-your-own-key settings for the tab only", async () => {
    const { container } = renderAt("/settings");
    await userEvent.click(await screen.findByRole("button", { name: "Save for this tab" }));
    expect(screen.getByText("Google Gemini needs an API key.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("API key"), "test-key");
    await userEvent.click(screen.getByRole("button", { name: "Save for this tab" }));
    expect(useSettingsStore.getState().byok).toMatchObject({
      provider: "gemini",
      apiKey: "test-key",
    });
    await userEvent.selectOptions(screen.getByLabelText("Provider"), "ollama");
    expect(screen.getByText(/works only when Sarathi itself runs locally/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Use default AI" }));
    expect(useSettingsStore.getState().byok).toBeNull();
    await expectAccessible(container);
  });

  it("runs the analysis flow from repo list to dashboard", async () => {
    const result = demoProfile().analysis;
    server.use(
      http.post("*/api/github/repos", () =>
        HttpResponse.json({
          username: "prasadbhalerao1",
          repos: [
            {
              name: "waypoint2",
              pushedAt: "2026-11-01T00:00:00.000Z",
              language: "TypeScript",
              archived: false,
              description: "Trip planner",
            },
          ],
          suggested: ["waypoint2"],
        }),
      ),
      http.post(
        "*/api/github/analyze",
        () =>
          new HttpResponse(
            [
              { type: "progress", stage: "reading", done: 1, total: 1 },
              { type: "result", data: result },
            ]
              .map((l) => JSON.stringify(l))
              .join("\n"),
          ),
      ),
    );
    const { history } = renderAt("/analyze?user=prasadbhalerao1&role=backend-developer");
    expect(await screen.findByRole("checkbox", { name: /waypoint2/ })).toBeChecked();
    await userEvent.click(
      screen.getByRole("button", { name: /analyse 1 repo for backend developer/i }),
    );
    await waitFor(() => {
      expect(history.at(-1)).toBe("/dashboard");
    });
    expect(useProfileStore.getState().profile?.analysis?.username).toBe("prasadbhalerao1");
  });

  it("explains a missing GitHub user without a dead end", async () => {
    server.use(
      http.post("*/api/github/repos", () =>
        HttpResponse.json(
          {
            error: {
              code: "GITHUB_USER_NOT_FOUND",
              message: "No public GitHub account with that username was found.",
              requestId: "r",
            },
          },
          { status: 404 },
        ),
      ),
    );
    renderAt("/analyze?user=ghost-user&role=backend-developer");
    expect(await screen.findByText(/no public github account/i)).toBeInTheDocument();
    expect(screen.getAllByLabelText("GitHub username").length).toBeGreaterThan(0);
  });

  it("shows the not-found page for unknown routes and detects stale chunks", async () => {
    const { container } = renderAt("/nowhere");
    expect(screen.getByRole("heading", { name: /does not exist/i })).toBeInTheDocument();
    await expectAccessible(container);
    expect(isChunkLoadError(new Error("Failed to fetch dynamically imported module: /x.js"))).toBe(
      true,
    );
    expect(isChunkLoadError(new Error("boom"))).toBe(false);
  });
});
