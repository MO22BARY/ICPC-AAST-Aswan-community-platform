// src/app/(auth)/register/page.tsx
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { apiErrorMessage } from "@/lib/api-error";
import { registerSchema, RegisterFormValues } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { ChoiceInput } from "@/components/forms/choice-input";
import { PasswordInput } from "@/components/forms/password-input";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { CfAuthShell } from "@/components/layout/cf-auth-shell";
import { Roundbox } from "@/components/layout/roundbox";
import { useServerClock } from "@/hooks/use-server-clock";
import { COMMUNITY } from "@/config/community";

export default function RegisterPage() {
  const [error, setError] = useState<string | null>(null);
  const serverTime = useServerClock();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  async function onSubmit({ name, username, password }: RegisterFormValues) {
    setError(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(
          apiErrorMessage(data, "Registration failed. Please try again.", {
            name: "Full name",
            username: "Username",
            password: "Password",
          })
        );
        return;
      }
    } catch {
      setError("Could not reach the server. Please check your connection and try again.");
      return;
    }

    // The account is there either way; without a session the sign-in page takes over.
    const entered = await signIn("credentials", { redirect: false, username, password }).catch(() => null);
    // A full load, so the server components see the new session.
    window.location.href = entered && !entered.error ? "/trainee" : "/login?registered=true";
  }

  return (
    <CfAuthShell activeTab="REGISTRATION" account="register" serverTime={serverTime}>
      <div className="flex flex-col items-start gap-6 lg:flex-row">
        <section className="mx-auto w-full max-w-2xl flex-1">
          <Roundbox isPage title={`Registration into ${COMMUNITY.fullName}`} bodyClassName="space-y-5">
            {error && <AlertBanner variant="error">{error}</AlertBanner>}

            <Form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-xs">
              <FormField layout="grid" label="Full name:" error={errors.name?.message}>
                <Input
                  type="text"
                  placeholder="e.g. Ahmed Mohamed Ali"
                  autoComplete="name"
                  maxLength={60}
                  {...register("name")}
                  className="h-auto border-gray-300 bg-white py-2.5 text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                />
              </FormField>

              <FormField layout="grid" label="Username:" error={errors.username?.message}>
                <Input
                  type="text"
                  placeholder="e.g. Ahmed_123"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  {...register("username")}
                  className="h-auto border-gray-300 bg-white py-2.5 text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                />
              </FormField>

              <FormField layout="grid" label="Password:" error={errors.password?.message}>
                <PasswordInput
                  placeholder="Min 8 characters"
                  autoComplete="new-password"
                  {...register("password")}
                  className="h-auto border-gray-300 bg-white py-2.5 font-mono text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                />
              </FormField>

              <FormField layout="grid" label="Confirm Password:" error={errors.confirmPassword?.message}>
                <PasswordInput
                  placeholder="Repeat password"
                  autoComplete="new-password"
                  {...register("confirmPassword")}
                  className="h-auto border-gray-300 bg-white py-2.5 font-mono text-base dark:border-zinc-700 dark:bg-zinc-950 sm:py-1.5 sm:text-xs"
                />
              </FormField>

              <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-3">
                <ChoiceInput
                  id="agreed"
                  label="I will link only my own Codeforces handle and submit only code I wrote."
                  wrapperClassName="gap-2 items-start sm:col-span-2 sm:col-start-2"
                  controlClassName="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-sky-600 focus:ring-0 sm:h-3.5 sm:w-3.5"
                  labelClassName="text-[11px] leading-tight text-gray-600 dark:text-gray-400"
                  {...register("agreed")}
                />
                {errors.agreed && (
                  <p className="font-mono text-[11px] text-red-600 sm:col-span-2 sm:col-start-2">
                    {errors.agreed.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 items-center gap-2 pt-2 sm:grid-cols-3">
                <div className="flex flex-col items-stretch gap-2 sm:col-span-2 sm:col-start-2 sm:flex-row sm:items-center sm:gap-3">
                  <Button
                    type="submit"
                    variant="primaryBlue"
                    disabled={isSubmitting}
                    className="h-11 w-full px-6 font-mono sm:h-9 sm:w-auto"
                  >
                    {isSubmitting ? "Registering..." : "Register"}
                  </Button>

                  <Link
                    href="/login"
                    className="py-1 text-center text-[11px] text-sky-600 hover:underline dark:text-sky-400"
                  >
                    Already have an account? Enter
                  </Link>
                </div>
              </div>
            </Form>
          </Roundbox>
        </section>

        <aside className="w-full shrink-0 space-y-4 lg:w-72">
          <Roundbox
            title="Pay attention"
            bodyClassName="space-y-2 p-3 sm:p-3 text-[11px] leading-relaxed text-gray-700 dark:text-gray-300"
          >
            <p>Write your real name. Coaches take attendance by it.</p>
            <div className="border-t border-gray-100 pt-1 text-[10px] text-gray-500 dark:border-zinc-800 dark:text-zinc-300">
              You link your Codeforces handle after this, from your dashboard.
            </div>
          </Roundbox>

          <Roundbox title="Already registered?" bodyClassName="space-y-2 p-3 sm:p-3 text-center">
            <p className="text-[10px] text-gray-500 dark:text-zinc-300">
              Log into your existing trainee or admin account.
            </p>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-11 w-full border-gray-300 bg-gray-100 font-bold text-gray-800 hover:bg-gray-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-700 sm:h-8"
            >
              <Link href="/login">Login to {COMMUNITY.shortName} Community</Link>
            </Button>
          </Roundbox>
        </aside>
      </div>
    </CfAuthShell>
  );
}
