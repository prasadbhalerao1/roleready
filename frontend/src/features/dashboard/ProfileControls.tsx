/**
 * @file Profile controls: role switch, weekly hours, analysed repos with activity facts, JD summary, export and delete.
 * Owns: the small settings that change the derived view, plus data portability (export JSON) and deletion.
 * Does not: re-run GitHub analysis (links to /analyze for that).
 * States: with/without analysis, with/without JD; delete asks for confirmation in a dialog.
 * A11y: native select and number input with labels; the destructive action is confirmed in an accessible Dialog.
 */
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { catalog } from "@roleready/shared/knowledge";
import type { AnalysisResult } from "@roleready/shared/schemas/github";
import type { Profile } from "@roleready/shared/schemas/profile";
import { Button, buttonClass } from "../../components/ui/Button.tsx";
import { Dialog } from "../../components/ui/Overlay.tsx";
import { analyzeUrl } from "../landing/StartForm.tsx";
import { age } from "../analysis/RepoPicker.tsx";
import { useProfileStore } from "../../store/profile-store.ts";
import { ROUTES } from "../../app/routes.ts";

/**
 * Downloads the profile as JSON (the student's data, in a portable format).
 * @param profile - Profile to export.
 */
function exportProfile(profile: Profile) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(profile, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `roleready-${profile.githubUsername ?? "profile"}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Role and weekly hours inputs.
 * @param props - Profile.
 * @param props.profile - Current profile.
 */
function SetupFields({ profile }: { profile: Profile }) {
  const setRole = useProfileStore((s) => s.setRole);
  const setWeeklyHours = useProfileStore((s) => s.setWeeklyHours);
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
        Target role
        <select
          value={profile.roleId}
          onChange={(e) => {
            setRole(e.target.value);
          }}
          className="start-control select-control font-normal"
        >
          {catalog.roles.map((r) => (
            <option key={r.slug} value={r.slug}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
        Study hours per week
        <input
          type="number"
          min={1}
          max={60}
          value={profile.weeklyHours}
          onChange={(e) => {
            const hours = Math.round(Number(e.target.value));
            if (hours >= 1 && hours <= 60) setWeeklyHours(hours);
          }}
          className="start-control font-normal"
        />
      </label>
    </div>
  );
}

/**
 * Analysed repositories with the activity facts the analyser recorded.
 * @param props - Analysis.
 * @param props.analysis - Stored analysis.
 */
function RepoActivity({ analysis }: { analysis: AnalysisResult }) {
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold text-ink">
        Analysed repositories ({analysis.repos.length})
      </h3>
      <ul className="mt-2 flex flex-col gap-1.5 text-sm">
        {analysis.repos.map((r) => (
          <li key={r.name} className="flex flex-wrap justify-between gap-x-3">
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono break-all"
            >
              {r.name}
            </a>
            <span className="text-ink-muted">
              {r.totalCommits} {r.totalCommits === 1 ? "commit" : "commits"} on {r.distinctCommitDays}{" "}
              {r.distinctCommitDays === 1 ? "day" : "days"} · {r.evidenceCount}{" "}
              {r.evidenceCount === 1 ? "signal" : "signals"} ·{" "}
              {age(r.pushedAt)}
            </span>
          </li>
        ))}
      </ul>
      {analysis.notes.length ? (
        <ul className="mt-2 text-sm text-ink-muted">
          {analysis.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
      <p className="mt-2 text-xs text-ink-muted">
        Analysed {new Date(analysis.analyzedAt).toLocaleString()}
      </p>
    </div>
  );
}

/**
 * Re-analyse, export and delete actions.
 * @param props - Profile.
 * @param props.profile - Current profile.
 */
function DataActions({ profile }: { profile: Profile }) {
  const [, navigate] = useLocation();
  const reset = useProfileStore((s) => s.reset);
  const [confirming, setConfirming] = useState(false);
  const reanalyse = profile.githubUsername
    ? analyzeUrl(profile.githubUsername, profile.roleId)
    : ROUTES.analyze;
  return (
    <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
      <Link href={reanalyse} className={buttonClass("secondary", "sm")}>
        Re-analyse
      </Link>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          exportProfile(profile);
        }}
      >
        Export JSON
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="text-danger"
        onClick={() => {
          setConfirming(true);
        }}
      >
        Delete my data
      </Button>
      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete your RoleReady data?"
        description="This removes your profile, progress and Proof Check results from this browser. It cannot be undone."
      >
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setConfirming(false);
            }}
          >
            Keep my data
          </Button>
          <Button
            className="bg-danger text-white"
            onClick={() => {
              reset();
              setConfirming(false);
              navigate(ROUTES.home);
            }}
          >
            Delete
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

/**
 * Controls panel.
 * @param props - Current profile.
 * @param props.profile - Profile.
 */
export function ProfileControls({ profile }: { profile: Profile }) {
  return (
    <section aria-labelledby="controls-title" className="card-block">
      <h2 id="controls-title" className="card-title">
        Your setup
      </h2>
      <SetupFields profile={profile} />
      {profile.analysis ? <RepoActivity analysis={profile.analysis} /> : null}
      {profile.jd ? (
        <p className="mt-4 text-sm text-ink-muted">
          Job description: {profile.jd.requirements.length} requirements matched (
          {profile.jd.mode === "ai"
            ? "AI-assisted, every quote checked against the text"
            : "keyword match"}
          )
          {profile.jd.unmapped.length
            ? `; not in our skill list: ${profile.jd.unmapped.join(", ")}`
            : ""}
          .
        </p>
      ) : null}
      <DataActions profile={profile} />
    </section>
  );
}
