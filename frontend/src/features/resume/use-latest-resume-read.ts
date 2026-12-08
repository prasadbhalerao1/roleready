/**
 * @file Hook that reads resume files on the device and keeps only the newest request's result.
 * Owns: ordering of concurrent reads (a later pick, paste or removal supersedes an earlier read).
 * Does not: read files itself (read-resume.ts does) or hold the resume text.
 * Why: OCR on an image can take seconds while a PDF reads at once, so a slow earlier read could otherwise finish
 * last and overwrite what the student chose afterwards.
 */
import { useCallback, useRef } from "react";
import { readResume, type ResumeRead } from "../analysis/read-resume.ts";

/** Reader and canceller returned by {@link useLatestResumeRead}. */
export interface LatestResumeRead {
  /** Reads a file; resolves to undefined when a newer read or a cancel happened meanwhile. */
  read: (file: File) => Promise<ResumeRead | undefined>;
  /** Marks any read in flight as stale (call when the student pastes text or removes the file). */
  cancel: () => void;
}

/**
 * Reads resume files so that only the latest request is applied.
 * @returns `read` and `cancel`.
 */
export function useLatestResumeRead(): LatestResumeRead {
  const latest = useRef(0);
  const read = useCallback(async (file: File) => {
    latest.current += 1;
    const id = latest.current;
    const result = await readResume(file);
    return id === latest.current ? result : undefined;
  }, []);
  const cancel = useCallback(() => {
    latest.current += 1;
  }, []);
  return { read, cancel };
}
