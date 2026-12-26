// src/app/(auth)/login/page.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn, signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { loginSchema, LoginFormValues } from "@/lib/validations/auth";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { PasswordInput } from "@/components/forms/password-input";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { Spinner } from "@/components/feedback/spinner";
import { CfAuthShell } from "@/components/layout/cf-auth-shell";
import { Roundbox } from "@/components/layout/roundbox";
import { useServerClock } from "@/hooks/use-server-clock";
import { LOGIN_PAUSED } from "@/lib/login-pause";
import { sameSitePath } from "@/lib/safe-url";
import { COMMUNITY } from "@/config/community";

/** Where ?callbackUrl= asks to go, when that is a page of this site; otherwise home. */
function requestedPage(): string {
  const requested = sameSitePath(
    new URLSearchParams(window.location.search).get("callbackUrl"),
    window.location.origin
  );
  return requested && !/^\/(login|enter)/.test(requested) ? requested : "/";
}

export default function LoginPage() {
  const { status, update } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeAccountKey, setActiveAccountKey] = useState<string | null>(null);
  const serverTime = useServerClock();

  // If already logged in, go straight in. The page can still remember a session whose
  // account is gone, and trusting that would bounce the visitor away from the form he was
  // sent here to fill in, so the server is asked first (`update` skips its cached answer).
  const asked = useRef(false);
  useEffect(() => {
    if (status !== "authenticated" || asked.current) return;
    asked.current = true;
    update({}).then((live) => {
      if (live?.user) window.location.href = requestedPage();
      else void signOut({ redirect: false });
    });
  }, [status, update]);

  // Read URL query parameters for next-auth redirect errors
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("registered") === "true") {
      setSuccess("Account created. Sign in with your username and password.");
      setError("");
    } else if (params.get("reset") === "true") {
      setSuccess("Password reset successful. Sign in with your new password.");
      setError("");
    }
    const err = params.get("error");
    if (err) {
      setSuccess("");
      if (err === "CredentialsSignin") {
        setError("Invalid username or password.");
      } else if (err === "SessionRequired") {
        setError("Please enter your account to access that page.");
      } else {
        // Never the text of the address: a link could put any words on this page.
        setError("Sign-in did not finish. Please try again.");
      }
    }
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  async function handleLogin(usernameValue: string, passwordValue: string, accountKey?: string) {
    setError(null);
    setLoading(true);
    if (accountKey) setActiveAccountKey(accountKey);

    const cleanInput = usernameValue.trim();

    try {
      const res = await signIn("credentials", {
        redirect: false,
        username: cleanInput,
        password: passwordValue,
      });

      if (res?.error) {
        setLoading(false);
        setActiveAccountKey(null);
        setError(res.error === LOGIN_PAUSED ? LOGIN_PAUSED : "Invalid username or password.");
        return;
      }

      // Use full navigation to sync cookies with Next.js App Router server components
      window.location.href = requestedPage();
    } catch {
      setLoading(false);
      setActiveAccountKey(null);
      setError("An unexpected network error occurred. Please try again.");
    }
  }

  async function onSubmit({ username, password }: LoginFormValues) {
    await handleLogin(username, password);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("registered") === "true") setSuccess("Account created. Sign in with your username and password.");
  }, []);


  return (
    <CfAuthShell activeTab="ENTER" account="login" serverTime={serverTime}>
      <div className="flex flex-col items-start gap-6 lg:flex-row">
        {/* Main Enter Form */}
        <section className="mx-auto w-full max-w-2xl flex-1">
          <Roundbox title={`Login to ${COMMUNITY.shortName} Community`} aside={COMMUNITY.name} bodyClassName="space-y-5">
            {error && <AlertBanner variant="error">{error}</AlertBanner>}
            {success && (
    <AlertBanner variant="success" className="bg-green-50 text-green-700 border-green-200">
      {success}
    </AlertBanner>
  )}

            <Form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-xs">
              <FormField layout="grid" label="Username:" error={errors.username?.message}>
                <Input
                  type="text"
                  placeholder="your_username"
                  {...register("username")}
                  className="h-auto border-gray-300 bg-white py-2.5 font-mono text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                />
              </FormField>

              <FormField layout="grid" label="Password:" error={errors.password?.message}>
                <PasswordInput
                  placeholder="Your password"
                  {...register("password")}
                  className="h-auto border-gray-300 bg-white py-2.5 font-mono text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                />
              </FormField>

              <div className="grid grid-cols-1 items-center gap-2 pt-2 sm:grid-cols-3">
                <div className="flex flex-col items-stretch gap-2 sm:col-span-2 sm:col-start-2 sm:flex-row sm:items-center sm:gap-3">
                  <Button
                    type="submit"
                    variant="primaryBlue"
                    disabled={loading}
                    className="h-11 w-full px-6 font-mono sm:h-9 sm:w-auto"
                  >
                    {loading && !activeAccountKey ? (
                      <Spinner label="Entering..." />
                    ) : (
                      <>
                        Enter
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </Button>

                  <div className="flex items-center justify-center gap-3 sm:justify-start">
                    <Link
                      href="/forgot-password"
                      className="py-1 text-center text-[11px] text-sky-600 hover:underline dark:text-sky-400"
                    >
                      Forgot password?
                    </Link>
                    <span className="text-gray-500 dark:text-gray-400">|</span>
                    <Link
                      href="/register"
                      className="py-1 text-center text-[11px] text-sky-600 hover:underline dark:text-sky-400"
                    >
                      Register now
                    </Link>
                  </div>
                </div>
              </div>
            </Form>
          </Roundbox>
        </section>

        {/* Right Sidebar */}
        <aside className="w-full shrink-0 space-y-4 lg:w-72">
          <Roundbox
            title="Pay attention"
            bodyClassName="space-y-2 p-3 sm:p-3 text-[11px] leading-relaxed text-gray-700 dark:text-gray-300"
          >
            <p>
              Use the unique username and password you chose during registration.
            </p>
          </Roundbox>

          <Roundbox
            title="Need an account?"
            bodyClassName="space-y-2 p-3 sm:p-3 text-center"
          >
            <p className="text-[10px] text-gray-500">
              Join our training groups (Level 1 and Level 2).
            </p>
            <Button asChild variant="outline" size="sm" className="h-11 w-full border-gray-300 bg-gray-100 font-bold text-gray-800 hover:bg-gray-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-700 sm:h-8">
              <Link href="/register">Create Account</Link>
            </Button>
          </Roundbox>
        </aside>
      </div>
    </CfAuthShell>
  );
}
