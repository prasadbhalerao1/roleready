/**
 * @file Tests for WaitNote: the elapsed counter and the slow / very slow messages.
 * Owns: threshold behaviour with fake timers and the Cancel-aware advice.
 * Does not: test the analysis stream (use-analysis and page tests do).
 * Why: long first analyses must never look frozen, and the advice must match the controls on screen.
 */
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SLOW_REQUEST_MS, VERY_SLOW_REQUEST_MS } from "../../styles/motion.ts";
import { WaitNote } from "./WaitNote.tsx";

describe("WaitNote", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts seconds and explains slow and very slow waits", () => {
    render(<WaitNote label="Reading manifests (4/8)" canCancel />);
    expect(screen.getByRole("status").textContent).toBe("Reading manifests (4/8).");
    act(() => {
      vi.advanceTimersByTime(SLOW_REQUEST_MS);
    });
    expect(screen.getByText(`${String(SLOW_REQUEST_MS / 1000)} s`)).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Still working");
    act(() => {
      vi.advanceTimersByTime(VERY_SLOW_REQUEST_MS - SLOW_REQUEST_MS);
    });
    expect(screen.getByRole("status").textContent).toContain("cancel and try again");
  });

  it("suggests reloading when there is no Cancel button", () => {
    render(<WaitNote label="Listing public repositories for @octocat" />);
    act(() => {
      vi.advanceTimersByTime(VERY_SLOW_REQUEST_MS);
    });
    expect(screen.getByRole("status").textContent).toContain("reload the page");
  });
});
