// src/components/master-plan/HandleVerificationWizard.tsx
"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  Clock,
  Code2,
} from "lucide-react";
import { getRankTier } from "@/lib/codeforces-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { SyncButton } from "@/components/data-display/sync-button";

interface HandleVerificationWizardProps {
  onVerificationComplete?: (
    handle: string,
    avatarUrl: string,
    rating: number | null,
    rank: string | null,
    syncedNewSubmissions: number
  ) => void;
}

interface AssignedChallenge {
  handle: string;
  problem: {
    contestId: number;
    index: string;
    name: string;
    code: string;
    url: string;
    submitUrl: string;
  };
  sampleSnippet: string;
  expiresAt: string;
  windowMinutes: number;
}

function formatCountdown(remainingSec: number): string {
  const clamped = Math.max(0, remainingSec);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function HandleVerificationWizard({
  onVerificationComplete,
}: HandleVerificationWizardProps) {
  const [handle, setHandle] = useState("");
  const [challenge, setChallenge] = useState<AssignedChallenge | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [verificationStatus, setVerificationStatus] = useState<
    "idle" | "generating" | "verifying" | "success" | "error"
  >("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [verifiedProfile, setVerifiedProfile] = useState<{
    handle: string;
    avatar: string;
    rating: number | null;
    rank: string | null;
    xpAwarded: number;
  } | null>(null);

  useEffect(() => {
    if (!challenge) {
      setRemainingSec(0);
      return;
    }
    const update = () => {
      const diff = Math.floor((Date.parse(challenge.expiresAt) - Date.now()) / 1000);
      setRemainingSec(Math.max(0, diff));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [challenge]);

  const isExpired = Boolean(challenge && remainingSec <= 0);

  const startChallenge = async () => {
    if (!handle.trim()) return;
    setVerificationStatus("generating");
    setStatusMessage("Checking handle on Codeforces and assigning a verification problem...");

    try {
      const res = await fetch("/api/handles/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", handle: handle.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setChallenge(null);
        setVerificationStatus("error");
        setStatusMessage(data.error || "Failed to start verification challenge.");
        return;
      }

      setHandle(data.handle ?? handle.trim());
      setChallenge({
        handle: data.handle,
        problem: data.problem,
        sampleSnippet: data.sampleSnippet,
        expiresAt: data.expiresAt,
        windowMinutes: data.windowMinutes ?? 5,
      });
      setVerificationStatus("idle");
      setStatusMessage("");
    } catch {
      setChallenge(null);
      setVerificationStatus("error");
      setStatusMessage(
        "Could not reach the server to start verification. Please check your connection and try again."
      );
    }
  };

  const copySnippet = async () => {
    if (!challenge?.sampleSnippet) return;
    try {
      await navigator.clipboard.writeText(challenge.sampleSnippet);
      setCopyFailed(false);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {
      // Clipboard API is unavailable on insecure origins / private-mode Firefox.
      setCopyFailed(true);
    }
  };

  const handleVerify = async () => {
    if (!challenge) return;

    setVerificationStatus("verifying");
    setStatusMessage("Checking your recent Codeforces submissions via user.status...");

    try {
      const res = await fetch("/api/handles/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          handle: challenge.handle,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setVerificationStatus("error");
        setStatusMessage(
          data.error ||
            "Verification failed. Make sure you submitted a Compilation Error to the assigned problem."
        );
        return;
      }

      setVerificationStatus("success");
      setSyncWarning(data.syncError ?? null);
      const profile = {
        handle: data.profile.handle,
        avatar: data.profile.avatar,
        rating: data.profile.rating,
        rank: data.profile.rank,
        xpAwarded: data.xpAwarded ?? 0,
      };
      setVerifiedProfile(profile);
      onVerificationComplete?.(
        profile.handle,
        profile.avatar,
        profile.rating,
        profile.rank,
        data.syncedNewSubmissions ?? 0
      );
    } catch {
      setVerificationStatus("error");
      setStatusMessage("Verification could not reach the server. Please try again in a moment.");
    }
  };

  return (
    <div className="space-y-4 font-sans">
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 space-y-4">
        {/* 4 Steps Visual Guide */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 1</span>
            <div className="font-semibold text-gray-800 dark:text-gray-200">Enter Handle</div>
            <p className="text-[10px] text-gray-500">Provide your official CF username</p>
          </div>

          <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 2</span>
            <div className="font-semibold text-gray-800 dark:text-gray-200">Get Assigned Problem</div>
            <p className="text-[10px] text-gray-500">Receive a random problem &amp; 5-minute window</p>
          </div>

          <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 3</span>
            <div className="font-semibold text-gray-800 dark:text-gray-200">Submit Compile Error</div>
            <p className="text-[10px] text-gray-500">Submit the invalid snippet to trigger CE</p>
          </div>

          <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 4</span>
            <div className="font-semibold text-gray-800 dark:text-gray-200">Verify Submission</div>
            <p className="text-[10px] text-gray-500">We check CF API &amp; sync your solves</p>
          </div>
        </div>

        {/* Input & Challenge Generation */}
        <div className="space-y-3 pt-2">
          <FormField
            label="Your Codeforces Handle:"
            htmlFor="wizard-cf-handle"
            labelClassName="text-[11px] font-bold"
          >
            <div className="flex gap-2">
              <Input
                id="wizard-cf-handle"
                type="text"
                placeholder="e.g. tourist, mohamed_aswan"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                disabled={verificationStatus === "generating" || verificationStatus === "verifying"}
                className="flex-1 font-mono text-xs"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={startChallenge}
                disabled={
                  !handle.trim() ||
                  verificationStatus === "generating" ||
                  verificationStatus === "verifying"
                }
                className="text-xs font-bold"
              >
                {verificationStatus === "generating"
                  ? "Checking..."
                  : challenge
                    ? "New Problem"
                    : "Start Verification"}
              </Button>
            </div>
          </FormField>

          {/* Error Feedback */}
          {verificationStatus === "error" && statusMessage && (
            <AlertBanner variant="error">{statusMessage}</AlertBanner>
          )}

          {/* Assigned Problem Box */}
          {challenge && verificationStatus !== "success" && (
            <div className="p-3.5 bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 rounded space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] text-gray-500 dark:text-gray-400 font-mono uppercase tracking-wider block">
                    Assigned Verification Problem:
                  </span>
                  <div className="font-mono text-base font-extrabold text-sky-700 dark:text-sky-300">
                    {challenge.problem.code} — {challenge.problem.name}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono">
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    {isExpired ? (
                      <span className="text-red-600 dark:text-red-400 font-bold">
                        Window expired — click &ldquo;New Problem&rdquo; above
                      </span>
                    ) : (
                      <span className="text-gray-600 dark:text-gray-300">
                        Time remaining: <strong>{formatCountdown(remainingSec)}</strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" asChild className="gap-1.5 font-bold">
                    <a
                      href={challenge.problem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cf-nav-tab"
                    >
                      <span>View Problem</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </Button>

                  <Button variant="primaryBlue" size="sm" asChild className="gap-1.5 font-bold">
                    <a
                      href={challenge.problem.submitUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cf-nav-tab"
                    >
                      <span>Open Submit Page</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </Button>
                </div>
              </div>

              {/* Copyable invalid snippet */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-gray-600 dark:text-gray-400">
                    <Code2 className="w-3.5 h-3.5" />
                    Snippet to Submit (triggers Compilation Error in C++ / Java):
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={copySnippet}
                    className="h-7 gap-1.5 font-mono text-[11px] font-bold"
                  >
                    {copiedSnippet ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Copied!</span>
                      </>
                    ) : copyFailed ? (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Select below manually</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Snippet</span>
                      </>
                    )}
                  </Button>
                </div>
                <pre className="rounded border border-sky-200 dark:border-sky-900 bg-white dark:bg-zinc-950 p-2.5 font-mono text-[11px] text-gray-800 dark:text-gray-200 overflow-x-auto select-all">
                  {challenge.sampleSnippet}
                </pre>
              </div>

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
                  busy={verificationStatus === "verifying"}
                  disabled={isExpired}
                  label="Verify Submission"
                  busyLabel="Checking Codeforces submissions..."
                  className="sm:w-auto px-6"
                />
              </div>
            </div>
          )}

          {/* Success State */}
          {verificationStatus === "success" && verifiedProfile && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded space-y-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>Verification Successful! Account linked with Codeforces.</span>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <div
                  className="w-10 h-10 rounded flex items-center justify-center font-bold font-mono text-white text-sm"
                  style={{ backgroundColor: getRankTier(verifiedProfile.rating).colorHex }}
                >
                  {verifiedProfile.handle.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div className="font-bold text-sm font-mono">
                    <span style={{ color: getRankTier(verifiedProfile.rating).colorHex }}>
                      {verifiedProfile.handle}
                    </span>{" "}
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 font-sans">
                      ({verifiedProfile.rank ?? "Unrated"})
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-600 dark:text-gray-400">
                    Official CF Rating:{" "}
                    <strong className="font-mono">{verifiedProfile.rating ?? "Unrated"}</strong>
                    {verifiedProfile.xpAwarded > 0
                      ? ` • +${verifiedProfile.xpAwarded} XP awarded!`
                      : ""}
                  </div>
                </div>
              </div>
              {syncWarning && (
                <p className="rounded border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                  {syncWarning}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
