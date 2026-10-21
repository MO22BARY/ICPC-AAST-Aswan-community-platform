// src/components/master-plan/HandleVerificationWizard.tsx
"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { getRankTier } from "@/lib/codeforces-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { StatusPill } from "@/components/data-display/status-pill";
import { SyncButton } from "@/components/data-display/sync-button";
import { SectionHeader } from "@/components/layout/section-header";

interface HandleVerificationWizardProps {
  onVerificationComplete?: (
    handle: string,
    avatarUrl: string,
    rating: number,
    rank: string,
    syncedNewSubmissions: number
  ) => void;
}

export function HandleVerificationWizard({
  onVerificationComplete,
}: HandleVerificationWizardProps) {
  const [handle, setHandle] = useState("");
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<
    "idle" | "verifying" | "success" | "error"
  >("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [verifiedProfile, setVerifiedProfile] = useState<{
    handle: string;
    avatar: string;
    rating: number;
    rank: string;
  } | null>(null);

  const generateCode = async () => {
    if (!handle.trim()) return;
    setVerificationStatus("verifying");
    setStatusMessage("Generating secure token and verifying handle availability...");

    try {
      const res = await fetch("/api/handles/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", handle: handle.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setVerificationStatus("error");
        setStatusMessage(data.error || "Failed to generate token.");
        return;
      }

      setGeneratedCode(data.code);
      setVerificationStatus("idle");
      setStatusMessage("");
    } catch {
      // A locally invented code can never be confirmed by the server, so
      // surface the failure instead of pretending the token exists.
      setGeneratedCode(null);
      setVerificationStatus("error");
      setStatusMessage("Could not reach the server to generate a token. Please check your connection and try again.");
    }
  };

  const copyToClipboard = async () => {
    if (!generatedCode) return;
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopyFailed(false);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard API is unavailable on insecure origins / private-mode Firefox.
      setCopyFailed(true);
    }
  };

  const handleVerify = async () => {
    if (!handle.trim() || !generatedCode) return;

    setVerificationStatus("verifying");
    setStatusMessage("Contacting Codeforces API (user.info) to verify First Name match...");

    try {
      const res = await fetch("/api/handles/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          handle: handle.trim(),
          code: generatedCode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setVerificationStatus("error");
        setStatusMessage(data.error || "Verification failed. Please ensure the token is saved in your First Name.");
        return;
      }

      setVerificationStatus("success");
      setSyncWarning(data.syncError ?? null);
      const profile = {
        handle: data.profile.handle,
        avatar: data.profile.avatar,
        rating: data.profile.rating,
        rank: data.profile.rank,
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
      // Never fake a successful verification — an unconfirmed handle must
      // stay unverified so the server remains the single source of truth.
      setVerificationStatus("error");
      setStatusMessage("Verification could not reach the server. Please try again in a moment.");
    }
  };

  return (
    <div className="space-y-4 font-sans">
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 space-y-4">
        {/* Header */}
        <SectionHeader
          variant="page"
          icon={ShieldCheck}

          title="توثيق حساب كودفورسز — Codeforces Anti-Impersonation Wizard"
          subtitle="Securely verify ownership of your Codeforces handle to prevent impersonation and earn +20 XP."
          actions={
            <StatusPill color="emerald" tone="translucent">
              +20 XP Bonus
            </StatusPill>
          }
          className="border-b border-gray-200 pb-3 dark:border-zinc-800"
        />

        {/* 4 Steps Visual Guide */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 1</span>
            <div className="font-semibold text-gray-800 dark:text-gray-200">Enter Handle</div>
            <p className="text-[10px] text-gray-500">Provide your official CF username</p>
          </div>

          <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 2</span>
            <div className="font-semibold text-gray-800 dark:text-gray-200">Generate Code</div>
            <p className="text-[10px] text-gray-500">Generate a unique temporary token</p>
          </div>

          <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 3</span>
            <div className="font-semibold text-gray-800 dark:text-gray-200">Set First Name</div>
            <p className="text-[10px] text-gray-500">Save token in CF profile settings</p>
          </div>

          <div className="p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 space-y-1">
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400 text-[10px]">STEP 4</span>
            <div className="font-semibold text-gray-800 dark:text-gray-200">API Verify</div>
            <p className="text-[10px] text-gray-500">Auto-link handle & grab avatar</p>
          </div>
        </div>

        {/* Input & Token Generation */}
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
                className="flex-1 font-mono text-xs"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={generateCode}
                disabled={!handle.trim()}
                className="text-xs font-bold"
              >
                Generate Token
              </Button>
            </div>
          </FormField>

          {/* Error Feedback */}
          {verificationStatus === "error" && statusMessage && (
            <AlertBanner variant="error">{statusMessage}</AlertBanner>
          )}

          {/* Generated Token Box */}
          {generatedCode && (
            <div className="p-3.5 bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 rounded space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] text-gray-500 font-mono uppercase tracking-wider block">
                    Temporary Verification Code:
                  </span>
                  <div className="font-mono text-lg font-extrabold text-sky-700 dark:text-sky-300">
                    {generatedCode}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={copyToClipboard}
                    className="gap-1.5 font-mono text-xs font-bold"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Copied!</span>
                      </>
                    ) : copyFailed ? (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Select the code above manually</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Token</span>
                      </>
                    )}
                  </Button>

                  <Button variant="primaryBlue" size="sm" asChild className="gap-1.5 font-bold">
                    <a
                      href="https://codeforces.com/settings/social"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>Open CF Settings</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </Button>
                </div>
              </div>

              <div className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed border-t border-sky-200/80 dark:border-sky-900/60 pt-2 space-y-1">
                <div><strong>Instructions:</strong></div>
                <ol className="list-decimal list-inside space-y-0.5 pl-1">
                  <li>Click <em>Open CF Settings</em> or navigate to <strong>codeforces.com/settings/social</strong></li>
                  <li>Paste <code>{generatedCode}</code> into the <strong>First Name</strong> field</li>
                  <li>Click <strong>Save changes</strong> at the bottom of the page</li>
                  <li>Return here and click the <strong>Verify with Codeforces API</strong> button below</li>
                </ol>
              </div>

              {/* Action Button */}
              <div className="pt-2">
                <SyncButton
                  onClick={handleVerify}
                  busy={verificationStatus === "verifying"}
                  label="Verify with Codeforces API"
                  busyLabel="Verifying with Codeforces API..."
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
                      ({verifiedProfile.rank})
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-600 dark:text-gray-400">
                    Official CF Rating: <strong className="font-mono">{verifiedProfile.rating}</strong> • +20 XP awarded!
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 pt-1">
                You can now revert your First Name on Codeforces back to your real name at any time.
              </p>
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
