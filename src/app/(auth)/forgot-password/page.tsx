// src/app/(auth)/forgot-password/page.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, KeyRound } from "lucide-react";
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
import { PasswordInput } from "@/components/forms/password-input";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { Spinner } from "@/components/feedback/spinner";
import { SyncButton } from "@/components/data-display/sync-button";
import { CfAuthShell } from "@/components/layout/cf-auth-shell";
import { Roundbox } from "@/components/layout/roundbox";
import { useServerClock } from "@/hooks/use-server-clock";
import { COMMUNITY } from "@/config/community";

interface ResetChallenge extends AssignedProblem {
  username: string;
  cfHandle: string;
  /** Proves to the server that this browser started the reset. */
  resetKey: string;
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const serverTime = useServerClock();

  const [username, setUsername] = useState("");
  const [challenge, setChallenge] = useState<ResetChallenge | null>(null);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const secondsLeft = useSecondsLeft(challenge);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [busyStart, setBusyStart] = useState(false);
  const [busyConfirm, setBusyConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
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
        setError(apiErrorMessage(data, "Could not start password reset."));
        return;
      }

      if (!data.canSelfReset) {
        setChallenge(null);
        setFallbackMessage(data.message);
        return;
      }

      setChallenge({
        username: data.username,
        cfHandle: data.cfHandle,
        resetKey: data.resetKey,
        ...assignedProblem(data),
      });
    } catch {
      setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      setBusyStart(false);
    }
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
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
        setError(apiErrorMessage(data, "Could not verify submission or update password."));
        return;
      }

      router.push("/login?reset=true");
    } catch {
      setError("Could not reach the server. Please try again in a moment.");
    } finally {
      setBusyConfirm(false);
    }
  }

  return (
    <CfAuthShell activeTab="ENTER" account="login" serverTime={serverTime}>
      <div className="flex flex-col items-start gap-6 lg:flex-row">
        <section className="mx-auto w-full max-w-2xl flex-1">
          <Roundbox
            isPage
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
              <FormField layout="grid" label="Username:" htmlFor="forgot-username">
                <div className="flex gap-2">
                  <Input
                    id="forgot-username"
                    type="text"
                    placeholder="your_username"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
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
                <CompileErrorProblem
                  label={`Prove ownership of @${challenge.cfHandle}:`}
                  assigned={challenge}
                  secondsLeft={secondsLeft}
                />

                <div className="space-y-3 border-t border-sky-200/80 pt-3 dark:border-sky-900/60">
                  <FormField layout="grid" label="New password:">
                    <PasswordInput
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={busyConfirm}
                      className="h-auto border-gray-300 bg-white py-2.5 font-mono text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                    />
                  </FormField>

                  <FormField layout="grid" label="Confirm password:">
                    <PasswordInput
                      placeholder="Re-enter new password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={busyConfirm}
                      className="h-auto border-gray-300 bg-white py-2.5 font-mono text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                    />
                  </FormField>

                  <div className="grid grid-cols-1 sm:grid-cols-3">
                    <div className="sm:col-span-2 sm:col-start-2">
                      <SyncButton
                        type="submit"
                        busy={busyConfirm}
                        disabled={secondsLeft === 0 || !newPassword || !confirmPassword}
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
