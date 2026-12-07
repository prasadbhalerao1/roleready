/**
 * @file Tests for Dialog, Drawer and Tabs: focus trap, Escape, focus return, arrow-key tabs and axe.
 * Owns: overlay keyboard contracts users rely on.
 * Does not: test Radix internals beyond the behaviour our screens promise.
 * Why: detail panels and settings live in overlays; a broken focus return strands keyboard users.
 */
import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectAccessible } from "../../test/axe.ts";
import { Button } from "./Button.tsx";
import { Dialog, Drawer, Tabs } from "./Overlay.tsx";

/**
 * Harness that opens an overlay from a trigger button.
 * @param props - Which overlay to render.
 * @param props.kind - Dialog or Drawer.
 * @param props.description - Optional description.
 */
function Harness({ kind, description }: { kind: "dialog" | "drawer"; description?: string }) {
  const [open, setOpen] = useState(false);
  const Overlay = kind === "dialog" ? Dialog : Drawer;
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Open
      </Button>
      <Overlay
        open={open}
        onOpenChange={setOpen}
        title="Skill detail"
        {...(description ? { description } : {})}
      >
        <Button>Inside</Button>
      </Overlay>
    </>
  );
}

describe.each(["dialog", "drawer"] as const)("%s", (kind) => {
  it("traps focus, closes on Escape and returns focus to the trigger", async () => {
    render(<Harness kind={kind} description="Why this skill matters" />);
    const trigger = screen.getByRole("button", { name: "Open" });
    await userEvent.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Skill detail" });
    expect(dialog).toHaveAccessibleDescription("Why this skill matters");
    expect(dialog).toContainElement(
      document.activeElement instanceof HTMLElement ? document.activeElement : null,
    );
    await userEvent.tab();
    await userEvent.tab();
    expect(dialog).toContainElement(
      document.activeElement instanceof HTMLElement ? document.activeElement : null,
    );
    await expectAccessible(document.body);
    await userEvent.keyboard("{Escape}");
    // Radix restores focus on the tick after unmount.
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(trigger).toHaveFocus();
    });
  });

  it("closes from the labelled close button", async () => {
    render(<Harness kind={kind} />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.click(await screen.findByRole("button", { name: "Close" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});

describe("Tabs", () => {
  /** Controlled tabs harness. */
  function TabsHarness() {
    const [value, setValue] = useState("map");
    return (
      <Tabs
        label="Views"
        value={value}
        onValueChange={setValue}
        items={[
          { value: "map", label: "Map", content: <p>Map view</p> },
          { value: "list", label: "List", content: <p>List view</p> },
        ]}
      />
    );
  }

  it("moves between tabs with arrow keys and shows the matching panel", async () => {
    const { container } = render(<TabsHarness />);
    expect(screen.getByRole("tablist", { name: "Views" })).toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByRole("tab", { name: "Map" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "List" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("List view");
    await expectAccessible(container);
  });
});
