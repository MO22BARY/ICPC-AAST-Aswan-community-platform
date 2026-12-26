// src/app/(auth)/forgot-password/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { PasswordInput } from "@/components/forms/password-input";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { Spinner } from "@/components/feedback/spinner";
import { SyncButton } from "@/components/data-display/sync-button";
import { CfAuthShell } from "@/components/layout/cf-auth-shell";
import { Roundbox } from "@/components/layout/roundbox";
import { useServerClock } from "@/hooks/use-server-clock";
import { COMMUNITY } from "@/config/community";

interface ResetChallenge {
  username: string;
  cfHandle: string;
  /** Proves to the server that this browser started the reset. */
  resetKey: string;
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

export default function ForgotPasswordPage() {
  const router = useRouter();
  const serverTime = useServerClock();

  const [username, setUsername] = useState("");
  const [challenge, setChallenge] = useState<ResetChallenge | null>(null);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [busyStart, setBusyStart] = useState(false);
  const [busyConfirm, setBusyConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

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

  async function handleStart(e?: React.FormEvent) {
    e?.preventDefault();
    const clean = username.trim();
    if (clean.length < 3) {
      setError("Enter your username (at least 3 characters).");
      return;
    }

    setError(null);
    setFallbackMessage(null);
    setBusyStart(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", username: clean }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setChallenge(null);
        setError(data.error || "Could not start password reset.");
        return;
      }

      if (!data.canSelfReset) {
        setChallenge(null);
        setFallbackMessage(
          data.message ||
            "Ask an Admin on Discord or in the lab to generate a temporary password for your account."
        );
        return;
      }

      setChallenge({
        username: data.username,
        cfHandle: data.cfHandle,
        resetKey: data.resetKey,
        problem: data.problem,
        sampleSnippet: data.sampleSnippet,
        expiresAt: data.expiresAt,
        windowMinutes: data.windowMinutes ?? 5,
      });
    } catch {
      setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      setBusyStart(false);
    }
  }

  async function handleConfirm(e?: React.FormEvent) {
    e?.preventDefault();
    if (!challenge) return;

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError(null);
    setBusyConfirm(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          username: challenge.username,
          resetKey: challenge.resetKey,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not verify submission or update password.");
        return;
      }

      router.push("/login?reset=true");
    } catch {
      setError("Could not reach the server. Please try again in a moment.");
    } finally {
      setBusyConfirm(false);
    }
  }

  async function copySnippet() {
    if (!challenge?.sampleSnippet) return;
    try {
      await navigator.clipboard.writeText(challenge.sampleSnippet);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {
      // Clipboard unavailable — pre block is select-all.
    }
  }

  return (
    <CfAuthShell activeTab="ENTER" account="login" serverTime={serverTime}>
      <div className="flex flex-col items-start gap-6 lg:flex-row">
        <section className="mx-auto w-full max-w-2xl flex-1">
          <Roundbox
            title={
              <span className="inline-flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                <span>Reset Password</span>
              </span>
            }
            aside={COMMUNITY.name}
            bodyClassName="space-y-5"
          >
            {error && <AlertBanner variant="error">{error}</AlertBanner>}
            {fallbackMessage && <AlertBanner variant="info">{fallbackMessage}</AlertBanner>}

            {/* Step 1: Username lookup */}
            <form onSubmit={handleStart} className="space-y-4 text-xs">
              <FormField layout="grid" label="Username:">
                <div className="flex gap-2">
                  <Input
                    type="text"
                    placeholder="your_username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={busyStart || busyConfirm}
                    className="h-auto flex-1 border-gray-300 bg-white py-2.5 font-mono text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={busyStart || busyConfirm || username.trim().length < 3}
                    className="text-xs font-bold shrink-0"
                  >
                    {busyStart ? (
                      <Spinner label="Checking..." />
                    ) : challenge ? (
                      "New Problem"
                    ) : (
                      <>
                        Continue
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </Button>
                </div>
              </FormField>
            </form>

            {/* Step 2: Codeforces Compilation Error challenge + new password */}
            {challenge && (
              <form
                onSubmit={handleConfirm}
                className="space-y-4 rounded border border-sky-200 bg-sky-50/70 p-4 text-xs dark:border-sky-900 dark:bg-sky-950/30"
              >
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Prove ownership of @{challenge.cfHandle}:
                    </span>
                    <div className="font-mono text-base font-extrabold text-sky-700 dark:text-sky-300">
                      {challenge.problem.code} — {challenge.problem.name}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px]">
                      <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      {isExpired ? (
                        <span className="font-bold text-red-600 dark:text-red-400">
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
                        <ExternalLink className="h-3 w-3" />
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
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={copySnippet}
                      className="h-7 gap-1.5 font-mono text-[11px] font-bold"
                    >
                      {copiedSnippet ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy Snippet</span>
                        </>
                      )}
                    </Button>
                  </div>
                  <pre className="overflow-x-auto rounded border border-sky-200 bg-white p-2.5 font-mono text-[11px] text-gray-800 select-all dark:border-sky-900 dark:bg-zinc-950 dark:text-gray-200">
                    {challenge.sampleSnippet}
                  </pre>
                </div>

                <div className="space-y-3 border-t border-sky-200/80 pt-3 dark:border-sky-900/60">
                  <FormField layout="grid" label="New password:">
                    <PasswordInput
                      placeholder="At least 8 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={busyConfirm}
                      className="h-auto border-gray-300 bg-white py-2.5 font-mono text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                    />
                  </FormField>

                  <FormField layout="grid" label="Confirm password:">
                    <PasswordInput
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={busyConfirm}
                      className="h-auto border-gray-300 bg-white py-2.5 font-mono text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                    />
                  </FormField>

                  <div className="grid grid-cols-1 sm:grid-cols-3">
                    <div className="sm:col-span-2 sm:col-start-2">
                      <SyncButton
                        onClick={() => handleConfirm()}
                        busy={busyConfirm}
                        disabled={isExpired || !newPassword || !confirmPassword}
                        label="Verify Submission & Reset Password"
                        busyLabel="Checking Codeforces & resetting..."
                        className="w-full sm:w-auto px-5"
                      />
                    </div>
                  </div>
                </div>
              </form>
            )}

            <div className="border-t border-gray-200 pt-3 text-xs dark:border-zinc-800">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 font-medium text-sky-600 hover:underline dark:text-sky-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </Link>
            </div>
          </Roundbox>
        </section>

        <aside className="w-full shrink-0 space-y-4 lg:w-72">
          <Roundbox
            title="How recovery works"
            bodyClassName="space-y-2 p-3 sm:p-3 text-[11px] leading-relaxed text-gray-700 dark:text-gray-300"
          >
            <p>
              Accounts with a <strong>verified Codeforces handle</strong> can reset their password
              immediately by submitting a Compilation Error to an assigned problem.
            </p>
            <p className="text-gray-500 dark:text-gray-400">
              Haven&apos;t verified a Codeforces handle yet? Message an Admin on Discord or in the
              lab to receive a temporary password.
            </p>
          </Roundbox>
        </aside>
      </div>
    </CfAuthShell>
  );
}
