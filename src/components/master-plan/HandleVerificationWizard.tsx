// src/components/master-plan/HandleVerificationWizard.tsx
"use client";

import React, { useEffect, useState } from "react";
import { apiErrorMessage } from "@/lib/api-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  assignedProblem,
  CompileErrorProblem,
  useSecondsLeft,
  type AssignedProblem,
} from "@/components/forms/compile-error-problem";
import { FormField } from "@/components/forms/form-field";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { SyncButton } from "@/components/data-display/sync-button";
import { cn } from "@/lib/utils";

export interface VerifiedHandle {
  handle: string;
  rating: number | null;
  maxRating: number | null;
  xpAwarded: number;
  /** Set when the handle is linked but its solves could not be read yet. */
  syncError: string | null;
}

interface HandleVerificationWizardProps {
  onVerified: (result: VerifiedHandle) => void;
  /** Without the four boxes that explain it, where the page around it already does. */
  compact?: boolean;
}

export function HandleVerificationWizard({ onVerified, compact }: HandleVerificationWizardProps) {
  const [handle, setHandle] = useState("");
  const [challenge, setChallenge] = useState<(AssignedProblem & { handle: string }) | null>(null);
  const secondsLeft = useSecondsLeft(challenge);
  const [phase, setPhase] = useState<"idle" | "generating" | "verifying">("idle");
  const [error, setError] = useState<string | null>(null);

  // Going to Codeforces and back can reload this page on a phone; the open problem is still theirs.
  useEffect(() => {
    let current = true;
    fetch("/api/handles/verify")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!current || !data?.challenge) return;
        setHandle((typed) => typed || data.challenge.handle);
        setChallenge((shown) => shown ?? { handle: data.challenge.handle, ...assignedProblem(data.challenge) });
      })
      .catch(() => undefined); // Without it the wizard simply starts from its first step.
    return () => {
      current = false;
    };
  }, []);

  const startChallenge = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!handle.trim()) return;
    setPhase("generating");
    setError(null);

    try {
      const res = await fetch("/api/handles/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", handle: handle.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setChallenge(null);
        setError(apiErrorMessage(data, "Failed to start verification challenge."));
      } else {
        setHandle(data.handle);
        setChallenge({ handle: data.handle, ...assignedProblem(data) });
      }
    } catch {
      setChallenge(null);
      setError("Could not reach the server to start verification. Please check your connection and try again.");
    }
    setPhase("idle");
  };

  const handleVerify = async () => {
    if (!challenge) return;
    setPhase("verifying");
    setError(null);

    try {
      const res = await fetch("/api/handles/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm", handle: challenge.handle }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPhase("idle");
        setError(
          apiErrorMessage(
            data,
            "Verification failed. Make sure you submitted a Compilation Error to the assigned problem."
          )
        );
        return;
      }

      onVerified({
        handle: data.profile.handle,
        rating: data.profile.rating,
        maxRating: data.profile.maxRating,
        xpAwarded: data.xpAwarded ?? 0,
        syncError: data.syncError ?? null,
      });
    } catch {
      setPhase("idle");
      setError("Verification could not reach the server. Please try again in a moment.");
    }
  };

  return (
    <div className="space-y-4 font-sans">
      <div
        className={cn(
          "space-y-4",
          !compact && "rounded border border-gray-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
        )}
      >
        {/* 4 Steps Visual Guide */}
        {!compact && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
              <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 1</span>
              <div className="font-semibold text-gray-800 dark:text-gray-200">Enter Handle</div>
              <p className="text-[10px] text-gray-500 dark:text-zinc-400">Provide your official CF username</p>
            </div>

            <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
              <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 2</span>
              <div className="font-semibold text-gray-800 dark:text-gray-200">Get Assigned Problem</div>
              <p className="text-[10px] text-gray-500 dark:text-zinc-400">Receive a random problem &amp; 15-minute window</p>
            </div>

            <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
              <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 3</span>
              <div className="font-semibold text-gray-800 dark:text-gray-200">Submit Compile Error</div>
              <p className="text-[10px] text-gray-500 dark:text-zinc-400">Submit the invalid snippet to trigger CE</p>
            </div>

            <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
              <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 4</span>
              <div className="font-semibold text-gray-800 dark:text-gray-200">Verify Submission</div>
              <p className="text-[10px] text-gray-500 dark:text-zinc-400">We check CF API &amp; sync your solves</p>
            </div>
          </div>
        )}

        {/* Input & Challenge Generation */}
        <div className={cn("space-y-3", !compact && "pt-2")}>
          <FormField
            label="Your Codeforces Handle:"
            htmlFor="wizard-cf-handle"
            labelClassName="text-[11px] font-bold"
          >
            <form onSubmit={startChallenge} className="flex gap-2">
              <Input
                id="wizard-cf-handle"
                type="text"
                placeholder="e.g. tourist, mohamed_aswan"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={phase === "generating" || phase === "verifying"}
                className="flex-1 font-mono text-xs"
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={!handle.trim() || phase === "generating" || phase === "verifying"}
                className="text-xs font-bold"
              >
                {phase === "generating" ? "Checking..." : challenge ? "New Problem" : "Start Verification"}
              </Button>
            </form>
          </FormField>

          {/* Error Feedback */}
          {error && <AlertBanner variant="error">{error}</AlertBanner>}

          {/* Assigned Problem Box */}
          {challenge && (
            <div className="p-3.5 bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 rounded space-y-3 text-xs">
              <CompileErrorProblem
                label="Assigned Verification Problem:"
                assigned={challenge}
                secondsLeft={secondsLeft}
              />

              <div className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed border-t border-sky-200/80 dark:border-sky-900/60 pt-2 space-y-1">
                <div><strong>Instructions:</strong></div>
                <ol className="list-decimal list-inside space-y-0.5 pl-1">
                  <li>
                    Sign in to Codeforces as <strong className="font-mono">{challenge.handle}</strong> and
                    click <em>Open Submit Page</em>
                  </li>
                  <li>
                    Confirm problem <strong>{challenge.problem.code}</strong> is selected, paste the snippet
                    above (choose C++ or Java), and click <strong>Submit</strong>
                  </li>
                  <li>
                    Wait a few seconds for Codeforces to judge it as <strong>Compilation error</strong>
                  </li>
                  <li>
                    Return here and click <strong>Verify Submission</strong> below
                  </li>
                </ol>
              </div>

              {/* Action Button */}
              <div className="pt-2">
                <SyncButton
                  onClick={handleVerify}
                  busy={phase === "verifying"}
                  disabled={secondsLeft === 0}
                  label="Verify Submission"
                  busyLabel="Checking Codeforces submissions..."
                  className="sm:w-auto px-6"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
