/**
 * @file Page state tests: the less common states of Analyze, Dashboard, Roadmap, Receipt, Settings and the briefing.
 * Owns: empty accounts, rate limits with retry, cancelled analyses, profiles without analysis, AI-written briefings
 * with citations, receipts for unknown projects, saved provider settings and the repo picker cap.
 * Does not: repeat the main journeys (pages.test.tsx) or component failure states (features.test.tsx).
 * Why: each of these is a real situation for a student with few repos, a busy API or an old link.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, delay } from "msw";
import { setupServer } from "msw/node";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeReceipt } from "@roleready/shared/domain/receipt/codec";
import { loadKnowledge } from "@roleready/shared/knowledge";
import type { Profile } from "@roleready/shared/schemas/profile";
import { AppRoutes } from "../app/App.tsx";
import { age, RepoPicker } from "../features/analysis/RepoPicker.tsx";
import { demoProfile } from "../features/demo/demo-profile.ts";
import { emptyProfile, useProfileStore } from "../store/profile-store.ts";
import { useSettingsStore } from "../store/settings-store.ts";
import { useTheme } from "../styles/theme.ts";

// Warm the knowledge base once, as the app does on first use, so page suspensions resolve immediately.
await loadKnowledge();
const server = setupServer();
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
 * Renders the app at a path.
 * @param path - Path with optional query.
 * @param profile - Optional stored profile.
 * @returns Render result and history.
 */
function renderAt(path: string, profile?: Profile) {
  if (profile) useProfileStore.setState({ profile });
  const [pathname = "/", search = ""] = path.split("?");
  const location = memoryLocation({ path: pathname, searchPath: search, record: true });
  return {
    ...render(
      <Router hook={location.hook} searchHook={location.searchHook}>
        <AppRoutes />
      </Router>,
    ),
    history: location.history,
  };
}

const repo = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  pushedAt: "2025-01-01T00:00:00.000Z",
  archived: false,
  description: null,
  ...extra,
});

describe("analyze states", () => {
  it("handles an account with no public repos", async () => {
    server.use(
      http.post("*/api/github/repos", () =>
        HttpResponse.json({ username: "empty", repos: [], suggested: [] }),
      ),
    );
    renderAt("/analyze?user=empty&role=backend-developer");
    expect(
      await screen.findByText(/has no public repositories yet/, {}, { timeout: 4000 }),
    ).toBeInTheDocument();
  });

  it("asks for a username when none is given and falls back to the default role", async () => {
    renderAt("/analyze?role=unknown-role");
    expect(await screen.findByRole("heading", { name: "Analyse your GitHub" })).toBeInTheDocument();
  });

  it("retries after a rate limit and can cancel a running analysis", async () => {
    let calls = 0;
    server.use(
      http.post("*/api/github/repos", () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(
              {
                error: {
                  code: "RATE_LIMITED",
                  message: "Too many requests.",
                  requestId: "r",
                  retryAfterSeconds: 120,
                },
              },
              { status: 429 },
            )
          : HttpResponse.json({ username: "octocat", repos: [repo("api")], suggested: ["api"] });
      }),
      http.post("*/api/github/analyze", async () => {
        await delay("infinite");
        return HttpResponse.text("");
      }),
    );
    renderAt("/analyze?user=octocat&role=backend-developer");
    expect(await screen.findByText(/about 2 min/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await userEvent.click(await screen.findByRole("button", { name: /analyse 1 repo/i }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(await screen.findByRole("button", { name: /analyse 1 repo/i })).toBeInTheDocument();
  });

  it("shows repo facts, the selection cap and relative ages", async () => {
    const repos = Array.from({ length: 11 }, (_, i) =>
      repo(
        `r${String(i)}`,
        i === 0 ? { language: "Go", archived: true, description: "Old service" } : {},
      ),
    );
    const selected = repos.slice(0, 10).map((r) => r.name);
    const onToggle = vi.fn();
    render(
      <RepoPicker
        repos={{ username: "x", repos, suggested: selected }}
        selected={selected}
        onToggle={onToggle}
      />,
    );
    expect(screen.getByRole("checkbox", { name: /r10/ })).toBeDisabled();
    expect(screen.getByText(/up to 10 repos at once/)).toBeInTheDocument();
    expect(screen.getByText(/Go · pushed .* · archived/)).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("checkbox")[1] ?? document.body);
    expect(onToggle).toHaveBeenCalledWith("r1");
    const now = Date.parse("2026-12-08T00:00:00Z");
    expect(age("2026-12-08T00:00:00Z", now)).toBe("today");
    expect(age("2026-12-07T00:00:00Z", now)).toBe("1 day ago");
    expect(age("2026-10-08T00:00:00Z", now)).toBe("2 months ago");
    expect(age("2026-11-08T00:00:00Z", now)).toBe("30 days ago");
    expect(age("2024-12-08T00:00:00Z", now)).toBe("2 yr ago");
  });
});

describe("dashboard and briefing states", () => {
  it("prompts for an analysis when the profile has none", async () => {
    server.use(
      http.post("*/api/ai/briefing", () =>
        HttpResponse.json({ paragraphs: ["Start here."], citations: [], mode: "template" }),
      ),
    );
    renderAt("/dashboard", emptyProfile("backend-developer"));
    expect(await screen.findByText("No code evidence yet")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Your evidence profile" }),
    ).toBeInTheDocument();
  });

  it("labels an AI briefing and opens the cited skill", async () => {
    const profile = demoProfile();
    const analysis = profile.analysis;
    if (!analysis) throw new Error("analysis");
    const cited = analysis.evidence.find((e) => e.level === "implementation");
    if (!cited) throw new Error("evidence");
    server.use(
      http.post("*/api/ai/briefing", () =>
        HttpResponse.json({
          paragraphs: [`Your code shows it [E:${cited.id}] and more [E:unknown-id].`],
          citations: [cited.id],
          mode: "ai",
        }),
      ),
    );
    renderAt("/dashboard", { ...profile, analysis: { ...analysis, partial: true } });
    expect(await screen.findByText(/Written by AI from the facts below/)).toBeInTheDocument();
    expect(screen.getByText(/Partial analysis/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Evidence 1: open/ }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});

describe("roadmap, receipt and settings states", () => {
  it("shows locked skills and the weekly plan for a fresh profile", async () => {
    server.use(
      http.post("*/api/ai/briefing", () =>
        HttpResponse.json({ paragraphs: ["x"], citations: [], mode: "template" }),
      ),
    );
    renderAt("/roadmap", { ...emptyProfile("ai-engineer"), weeklyHours: 1 });
    expect(await screen.findByText("You are here")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Phases" }));
    expect((await screen.findAllByText(/^After /)).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole("tab", { name: "Weekly plan" }));
    expect(screen.getByText(/Week 1$/)).toBeInTheDocument();
  });

  it("renders a receipt for a project and role this version does not know", async () => {
    window.location.hash = `#r=${encodeReceipt({ v: 1, user: "octocat", role: "old-role", project: "old-project", repo: "x", at: "2026-12-08T03:00:00.000Z", criteria: [{ id: "a", label: "A", status: "missing" }], upgraded: [] })}`;
    renderAt("/receipt");
    expect(await screen.findByRole("heading", { name: "old-project" })).toBeInTheDocument();
    expect(screen.getByText(/did not reach the threshold/)).toBeInTheDocument();
    window.location.hash = "";
  });

  it("restores saved provider settings and rejects invalid model names", async () => {
    useSettingsStore.setState({
      byok: { provider: "openrouter", model: "openai/gpt-4o-mini", apiKey: "k" },
    });
    renderAt("/settings");
    expect(await screen.findByText(/Using your OpenRouter/)).toBeInTheDocument();
    const model = screen.getByLabelText("Model");
    await userEvent.clear(model);
    await userEvent.type(model, "bad model!");
    await userEvent.click(screen.getByRole("button", { name: "Save for this tab" }));
    expect(screen.getByText(/Model names use/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Provider"), "ollama");
    await userEvent.click(screen.getByRole("button", { name: "Save for this tab" }));
    await waitFor(() => {
      expect(useSettingsStore.getState().byok?.provider).toBe("ollama");
    });
  });

  it("cycles the theme preference", async () => {
    /** Exposes the theme hook through a button. */
    function Toggle() {
      const { preference, cycle } = useTheme();
      return <button onClick={cycle}>{preference}</button>;
    }
    render(<Toggle />);
    const button = screen.getByRole("button");
    const first = button.textContent;
    await userEvent.click(button);
    await userEvent.click(button);
    await userEvent.click(button);
    expect(button.textContent).toBe(first);
  });
});

describe("redesign states", () => {
  it("explains a saved profile whose role no longer exists and loads the demo in place", async () => {
    renderAt("/roadmap", emptyProfile("retired-role"));
    expect(await screen.findByRole("heading", { name: /no longer available/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /explore a demo profile/i }));
    expect(await screen.findByRole("heading", { name: /what to learn/i })).toBeInTheDocument();
  });

  it("cycles light, dark and system themes from the header", async () => {
    renderAt("/settings");
    const toggle = await screen.findByRole("button", { name: /change theme/i });
    await userEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe("dark");
    await userEvent.click(screen.getByRole("button", { name: /change theme/i }));
    expect(document.documentElement.dataset.theme).toBe("system");
    await userEvent.click(screen.getByRole("button", { name: /change theme/i }));
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});

describe("hand-off from the landing composer", () => {
  it("pre-fills the resume claims and JD on the Analyze page", async () => {
    const { useDraftStore } = await import("../store/draft-store.ts");
    useDraftStore.getState().set({
      resumeText: "Skills\nNode.js and Redis",
      jdText: "We need Node.js and PostgreSQL experience for this backend role.",
    });
    server.use(
      http.post("*/api/github/repos", () =>
        HttpResponse.json({ username: "octocat", repos: [repo("api")], suggested: ["api"] }),
      ),
    );
    renderAt("/analyze?user=octocat&role=backend-developer");
    expect(
      await screen.findByText(/Resume attached on the first screen/, {}, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Skills found in your resume" })).toHaveTextContent(
      "Redis",
    );
    expect(screen.getByLabelText("Job description (optional)")).toHaveValue(
      "We need Node.js and PostgreSQL experience for this backend role.",
    );
    await userEvent.click(screen.getByRole("button", { name: /view resume and matches/i }));
    expect(await screen.findByRole("dialog", { name: /your resume/i })).toBeInTheDocument();
  });

  it("remembers a closed roadmap legend and hides Next when everything is done", async () => {
    const { RoadmapLegend } = await import("../features/roadmap/RoadmapLegend.tsx");
    window.localStorage.setItem("roleready.roadmap-legend-dismissed", "1");
    render(<RoadmapLegend done={5} total={5} next={null} onOpen={vi.fn()} />);
    expect(screen.getByText("5 of 5 skills done")).toBeInTheDocument();
    expect(screen.queryByText("Shown in your code")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Next/ })).toBeNull();
    window.localStorage.removeItem("roleready.roadmap-legend-dismissed");
  });
});

describe("briefing retry", () => {
  it("offers Try AI again after a template fallback and shows the AI briefing on success", async () => {
    let calls = 0;
    server.use(
      http.post("*/api/ai/briefing", () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(
              { error: { code: "INTERNAL", message: "x", requestId: "r" } },
              { status: 500 },
            )
          : HttpResponse.json({
              paragraphs: ["Your code shows real backend work."],
              citations: [],
              mode: "ai",
            });
      }),
    );
    renderAt("/dashboard", demoProfile());
    await userEvent.click(
      await screen.findByRole("button", { name: "Try AI again" }, { timeout: 4000 }),
    );
    expect(await screen.findByText(/Written by AI from the facts below/)).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it("falls back to local keyword matching when /api/ai/jd fails during analysis", async () => {
    const resultData = {
      username: "octocat",
      roleId: "backend-developer",
      analyzedAt: "2026-12-08T03:00:00.000Z",
      repos: [],
      evidence: [],
      partial: false,
      notes: [],
    };
    server.use(
      http.post("*/api/github/repos", () =>
        HttpResponse.json({ username: "octocat", repos: [repo("api")], suggested: ["api"] }),
      ),
      http.post(
        "*/api/github/analyze",
        () =>
          new HttpResponse(`${JSON.stringify({ type: "result", data: resultData })}\n`, {
            headers: { "content-type": "application/x-ndjson" },
          }),
      ),
      http.post("*/api/ai/jd", () =>
        HttpResponse.json(
          { error: { code: "INTERNAL", message: "down", requestId: "r" } },
          { status: 500 },
        ),
      ),
      http.post("*/api/ai/briefing", () =>
        HttpResponse.json({ paragraphs: ["Summary."], citations: [], mode: "template" }),
      ),
    );
    renderAt("/analyze?user=octocat&role=backend-developer");
    const jdBox = await screen.findByLabelText("Job description (optional)");
    await userEvent.type(
      jdBox,
      "Must have strong Node.js, PostgreSQL and Redis skills for this backend role.",
    );
    await userEvent.click(screen.getByRole("button", { name: /analyse 1 repo/i }));
    await waitFor(() => {
      const jd = useProfileStore.getState().profile?.jd;
      expect(jd?.mode).toBe("keyword");
      expect(jd?.requirements.map((r) => r.skillId)).toEqual(
        expect.arrayContaining(["nodejs", "postgresql", "redis"]),
      );
    });
  });
});
