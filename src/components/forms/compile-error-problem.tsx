// src/components/forms/compile-error-problem.tsx
// The Codeforces problem somebody submits a compilation error to, which is how the platform
// proves a handle is theirs: when they link it, and when they lost their password.
"use client";

import { useEffect, useState } from "react";
import { Clock, Code2, ExternalLink } from "lucide-react";
import { CopyButton } from "@/components/forms/copy-button";
import { Button } from "@/components/ui/button";

export interface AssignedProblem {
  problem: { code: string; name: string; url: string; submitUrl: string };
  sampleSnippet: string;
  /** By this device's own clock. */
  closesAt: number;
}

/**
 * What the server assigned, from the moment its answer arrived. It says how long the window stays
 * open, not only until when: a device whose clock is an hour off would call it expired at once.
 */
export function assignedProblem(answer: {
  problem: AssignedProblem["problem"];
  sampleSnippet: string;
  windowMinutes: number;
}): AssignedProblem {
  return {
    problem: answer.problem,
    sampleSnippet: answer.sampleSnippet,
    closesAt: Date.now() + answer.windowMinutes * 60_000,
  };
}

/** Seconds until the window closes, 0 once it has. */
export function useSecondsLeft(assigned: AssignedProblem | null): number {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!assigned) return;
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [assigned]);
  return assigned ? Math.max(0, Math.ceil((assigned.closesAt - Date.now()) / 1000)) : 0;
}

export function CompileErrorProblem({
  label,
  assigned,
  secondsLeft,
}: {
  label: string;
  assigned: AssignedProblem;
  secondsLeft: number;
}) {
  const { problem, sampleSnippet } = assigned;
  return (
    <>
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <span className="block font-mono text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
            {label}
          </span>
          <div className="font-mono text-base font-extrabold text-sky-700 dark:text-sky-300">
            {problem.code} — {problem.name}
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px]">
            <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            {secondsLeft === 0 ? (
              <span className="font-bold text-red-600 dark:text-red-400">
                Window expired — click &ldquo;New Problem&rdquo; above
              </span>
            ) : (
              <span className="text-gray-600 dark:text-gray-300">
                Time remaining:{" "}
                <strong>
                  {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild className="gap-1.5 font-bold">
            <a href={problem.url} target="_blank" rel="noopener noreferrer" className="cf-nav-tab">
              <span>View Problem</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </Button>
          <Button variant="primaryBlue" size="sm" asChild className="gap-1.5 font-bold">
            <a href={problem.submitUrl} target="_blank" rel="noopener noreferrer" className="cf-nav-tab">
              <span>Open Submit Page</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-gray-600 dark:text-gray-400">
            <Code2 className="h-3.5 w-3.5" />
            Submit in C++ / Java to trigger Compilation Error:
          </span>
          <CopyButton text={sampleSnippet} label="Copy Snippet" />
        </div>
        <pre className="select-all overflow-x-auto rounded border border-sky-200 bg-white p-2.5 font-mono text-[11px] text-gray-800 dark:border-sky-900 dark:bg-zinc-950 dark:text-gray-200">
          {sampleSnippet}
        </pre>
      </div>
    </>
  );
}
