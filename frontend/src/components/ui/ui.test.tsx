/**
 * @file Tests for the presentational primitives: Button, Field controls, StatusPill, EvidenceChip and feedback blocks.
 * Owns: behaviour, ARIA wiring and axe checks for each primitive.
 * Does not: test overlays (Overlay.test.tsx) or pages.
 * Why: every screen is assembled from these parts, so their accessibility is checked once, here, by construction.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../test/axe.ts";
import { Button } from "./Button.tsx";
import { EvidenceChip, githubFileUrl } from "./EvidenceChip.tsx";
import { Alert, Badge, Card, EmptyState, Skeleton, SkipLink, VisuallyHidden } from "./Feedback.tsx";
import { Field, Select, TextArea, TextInput } from "./Field.tsx";
import { StatusPill, statusLabel } from "./StatusPill.tsx";

describe("Button", () => {
  it("fires onClick from mouse and keyboard", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Analyse</Button>);
    const button = screen.getByRole("button", { name: "Analyse" });
    await userEvent.click(button);
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(2);
    expect(button).toHaveAttribute("type", "button");
  });

  it("is busy, disabled and relabelled while loading", async () => {
    const onClick = vi.fn();
    const { container } = render(
      <Button loading loadingLabel="Analysing…" onClick={onClick}>
        Analyse
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Analysing…" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    await expectAccessible(container);
  });

  it("renders every variant accessibly", async () => {
    const { container } = render(
      <>
        <Button>Primary</Button>
        <Button variant="secondary" size="sm">
          Secondary
        </Button>
        <Button variant="ghost">Ghost</Button>
      </>,
    );
    await expectAccessible(container);
  });
});

describe("Field", () => {
  it("links label, hint and error to the control", async () => {
    const { container } = render(
      <Field label="GitHub username" hint="Public profile only" error="User not found">
        {(control) => <TextInput {...control} defaultValue="octocat" />}
      </Field>,
    );
    const input = screen.getByLabelText("GitHub username");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Public profile only User not found");
    expect(screen.getByRole("alert")).toHaveTextContent("User not found");
    await expectAccessible(container);
  });

  it("omits aria-invalid and describedby when there is nothing to describe", () => {
    render(<Field label="Notes">{(control) => <TextArea {...control} />}</Field>);
    const area = screen.getByLabelText("Notes");
    expect(area).not.toHaveAttribute("aria-invalid");
    expect(area).not.toHaveAttribute("aria-describedby");
  });

  it("keeps the native select keyboard behaviour", async () => {
    const { container } = render(
      <Field label="Role">
        {(control) => (
          <Select {...control} defaultValue="backend">
            <option value="backend">Backend</option>
            <option value="ai">AI Engineer</option>
          </Select>
        )}
      </Field>,
    );
    await userEvent.selectOptions(screen.getByLabelText("Role"), "ai");
    expect(screen.getByLabelText("Role")).toHaveValue("ai");
    await expectAccessible(container);
  });
});

describe("StatusPill", () => {
  it("shows a visible label for every status, never colour alone", async () => {
    const statuses = [
      "proof-checked",
      "tested",
      "implementation",
      "dependency",
      "claimed",
      "not-observed",
      "locked",
      "next",
      "in-progress",
      "gap",
      "done",
    ] as const;
    const { container } = render(
      <>
        {statuses.map((status) => (
          <StatusPill key={status} status={status} size={status === "gap" ? "sm" : "md"} />
        ))}
      </>,
    );
    for (const status of statuses)
      expect(screen.getByText(statusLabel(status))).toBeInTheDocument();
    await expectAccessible(container);
  });
});

describe("EvidenceChip", () => {
  it("links to the cited file with an encoded path and line", () => {
    render(
      <EvidenceChip
        owner="octocat"
        repo="api"
        path="src/rate limit.ts"
        line={12}
        ruleId="redis.dep"
      />,
    );
    const link = screen.getByRole("link", { name: "api / src/rate limit.ts:12 · redis.dep" });
    expect(link).toHaveAttribute(
      "href",
      "https://github.com/octocat/api/blob/HEAD/src/rate%20limit.ts#L12",
    );
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("falls back to plain text when the citation has no safe link", () => {
    render(<EvidenceChip ruleId="resume.claim" />);
    expect(screen.getByText("resume.claim").tagName).toBe("CODE");
    expect(githubFileUrl("bad owner", "api", "a.ts")).toBeUndefined();
    expect(githubFileUrl("octocat", "api", undefined)).toBeUndefined();
  });
});

describe("Feedback primitives", () => {
  it("uses alert for danger and status for info", () => {
    render(
      <>
        <Alert tone="danger" title="GitHub is rate limiting" />
        <Alert title="Partial analysis">Two repos were skipped.</Alert>
      </>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("GitHub is rate limiting");
    expect(screen.getByRole("status")).toHaveTextContent("Two repos were skipped.");
  });

  it("renders the remaining primitives accessibly", async () => {
    const { container } = render(
      <main id="main">
        <SkipLink />
        <Badge tone="critical">Critical</Badge>
        <Card>
          <EmptyState
            title="No repos yet"
            description="Add a username to start."
            action={<Button>Use demo</Button>}
          />
        </Card>
        <Alert tone="success" title="Saved" action={<Button variant="ghost">Undo</Button>} />
        <Alert tone="warning" title="Slow response" />
        <Skeleton className="h-4" />
        <VisuallyHidden>Screen reader note</VisuallyHidden>
      </main>,
    );
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
    expect(container.querySelector("[aria-hidden='true'].h-4")).not.toBeNull();
    await expectAccessible(container);
  });
});
