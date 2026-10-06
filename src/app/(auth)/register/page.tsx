// src/app/(auth)/register/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { registerSchema, RegisterFormValues } from "@/lib/validations/auth";
import { CodeforcesBarsLogo } from "@/components/codeforces/CodeforcesBarsLogo";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import { getRankTier } from "@/lib/codeforces-data";
import {
  Sun,
  Moon,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  User,
  Mail,
  Lock,
} from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useCFTheme();
  const [error, setError] = useState<string | null>(null);
  const [serverTime, setServerTime] = useState("");
  const [cfPreview, setCfPreview] = useState<{ handle: string; rating?: number; rank?: string } | null>(null);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setServerTime(now.toISOString().substring(11, 19) + " UTC");
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { agreed: true },
  });

  const watchedHandle = watch("cfHandle");

  useEffect(() => {
    if (watchedHandle && watchedHandle.trim().length >= 3) {
      setCfPreview({
        handle: watchedHandle.trim(),
        rating: 1400,
        rank: "Specialist",
      });
    } else {
      setCfPreview(null);
    }
  }, [watchedHandle]);

  async function onSubmit({ name, email, password, cfHandle }: RegisterFormValues) {
    setError(null);

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password,
        cfHandle: cfHandle?.trim() || undefined,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({} as any));
      const err = data?.error;
      // The API returns either a plain string or a zod `flatten()` object
      // ({ formErrors, fieldErrors }) — never hand the raw object to setState,
      // React can't render it.
      let message = "Registration failed. Please try again.";
      if (typeof err === "string" && err.trim()) {
        message = err;
      } else if (Array.isArray(err?.formErrors) && err.formErrors.length > 0) {
        message = String(err.formErrors[0]);
      } else if (err && typeof err === "object") {
        const firstField = Object.values(err.fieldErrors ?? {}).find(
          (v): v is string[] => Array.isArray(v) && v.length > 0
        );
        message = firstField ? String(firstField[0]) : "Please review the form fields and try again.";
      }
      setError(message);
      return;
    }

    const cleanEmail = email.trim();
    const signInRes = await signIn("credentials", { redirect: false, email: cleanEmail, password });

    if (signInRes?.error) {
      window.location.href = "/login";
      return;
    }
    window.location.href = "/trainee";
  }

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ease-in-out ${
        theme === "classic"
          ? "bg-[#f5f5f5] text-[#222222]"
          : "bg-[#0d0e12] text-zinc-100"
      }`}
    >
      {/* Top Codeforces Utility Header */}
      <header className="w-full bg-[#fdfdfd] dark:bg-[#18181b] border-b border-gray-300 dark:border-zinc-800 shadow-xs transition-colors duration-300 ease-in-out">
        <div className="max-w-[1240px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <CodeforcesBarsLogo />

          <div className="flex items-center gap-3 sm:gap-4 text-xs font-sans">
            <div className="hidden lg:flex items-center gap-1 text-[11px] text-gray-500 font-mono">
              <span>Server time:</span>
              <span className="font-semibold text-gray-700 dark:text-gray-300">
                {serverTime || "12:00:00 UTC"}
              </span>
            </div>

            <button
              onClick={toggleTheme}
              className="flex items-center gap-1 px-2 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-200 hover:border-blue-500 transition-colors cursor-pointer text-xs"
              title="Toggle theme"
            >
              {theme === "classic" ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-blue-600" />
                  <span className="font-medium">Dark Mode</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span className="font-medium">Classic CF</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-1.5 border-l border-gray-300 dark:border-zinc-700 pl-3">
              <Link
                href="/login"
                className="font-medium text-[#0000ee] dark:text-[#38bdf8] hover:underline"
              >
                Enter
              </Link>
              <span className="text-gray-400">|</span>
              <span className="font-bold text-gray-900 dark:text-gray-100">Register</span>
            </div>
          </div>
        </div>

        {/* Tab Sub-bar */}
        <div className="bg-[#f0f0f0] dark:bg-[#1f1f23] border-t border-[#d4d4d8] dark:border-[#27272a] transition-colors duration-300 ease-in-out">
          <div className="max-w-[1240px] mx-auto px-4 py-1 flex items-center gap-4 text-xs font-bold text-gray-700 dark:text-gray-300">
            <Link href="/" className="hover:text-blue-600">
              HOME
            </Link>
            <Link href="/scoreboard" className="hover:text-blue-600">
              SCOREBOARD
            </Link>
            <Link href="/login" className="hover:text-blue-600">
              LOGIN INTO CODEFORCES
            </Link>
            <span className="text-blue-700 dark:text-sky-400 font-extrabold border-b-2 border-blue-600 py-1">
              REGISTRATION
            </span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Main Register Form (.roundbox) */}
          <section className="flex-1 w-full max-w-2xl mx-auto">
            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
              <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-4 py-2.5 border-b border-gray-300 dark:border-zinc-700 text-gray-900 dark:text-gray-100 font-bold text-xs sm:text-sm tracking-tight">
                <span>→ Fill in the form to register into Codeforces</span>
              </div>

              <div className="p-5 sm:p-7 space-y-5 text-xs">
                {error && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 rounded text-red-700 dark:text-red-300 text-xs flex items-center gap-2 font-mono">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  {/* Full Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 sm:text-right pr-2">
                      Full Name:
                    </label>
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        placeholder="e.g. Ahmed Mahmoud"
                        {...register("name")}
                        className="w-full text-xs px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-gray-900 dark:text-gray-100 focus:outline-hidden focus:border-blue-600"
                      />
                      {errors.name && (
                        <p className="text-[11px] text-red-600 mt-1 font-mono">
                          {errors.name.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 sm:text-right pr-2">
                      Email Address:
                    </label>
                    <div className="sm:col-span-2">
                      <input
                        type="email"
                        placeholder="e.g. ahmed@aastmt.edu"
                        {...register("email")}
                        className="w-full text-xs px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-gray-900 dark:text-gray-100 focus:outline-hidden focus:border-blue-600"
                      />
                      {errors.email && (
                        <p className="text-[11px] text-red-600 mt-1 font-mono">
                          {errors.email.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Codeforces Handle */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 sm:text-right pr-2">
                      Codeforces Handle:
                    </label>
                    <div className="sm:col-span-2 space-y-1.5">
                      <input
                        type="text"
                        placeholder="e.g. tourist, ahmed_cp"
                        {...register("cfHandle")}
                        className="w-full text-xs px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-gray-900 dark:text-gray-100 focus:outline-hidden focus:border-blue-600"
                      />
                      {cfPreview && (
                        <div className="p-2 rounded bg-gray-50 dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 flex items-center justify-between text-[11px] font-mono">
                          <span>
                            CF Preview:{" "}
                            <strong className="text-teal-600 dark:text-teal-400">
                              {cfPreview.handle}
                            </strong>
                          </span>
                          <span className="text-green-600 font-bold">+20 XP upon Verification</span>
                        </div>
                      )}
                      {errors.cfHandle && (
                        <p className="text-[11px] text-red-600 mt-0.5 font-mono">
                          {errors.cfHandle.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Password */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 sm:text-right pr-2">
                      Password:
                    </label>
                    <div className="sm:col-span-2">
                      <input
                        type="password"
                        placeholder="At least 8 characters"
                        {...register("password")}
                        className="w-full text-xs px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-gray-900 dark:text-gray-100 focus:outline-hidden focus:border-blue-600"
                      />
                      {errors.password && (
                        <p className="text-[11px] text-red-600 mt-1 font-mono">
                          {errors.password.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 sm:text-right pr-2">
                      Confirm Password:
                    </label>
                    <div className="sm:col-span-2">
                      <input
                        type="password"
                        placeholder="Repeat your password"
                        {...register("confirmPassword")}
                        className="w-full text-xs px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-gray-900 dark:text-gray-100 focus:outline-hidden focus:border-blue-600"
                      />
                      {errors.confirmPassword && (
                        <p className="text-[11px] text-red-600 mt-1 font-mono">
                          {errors.confirmPassword.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Agreement */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <div className="sm:col-start-2 sm:col-span-2 flex items-start gap-2">
                      <input
                        type="checkbox"
                        id="agreed"
                        {...register("agreed")}
                        className="mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-0 cursor-pointer"
                      />
                      <label
                        htmlFor="agreed"
                        className="text-[11px] text-gray-600 dark:text-gray-400 cursor-pointer select-none leading-tight"
                      >
                        I agree to the ICPC AAST Aswan community rules, Codeforces terms of service, and anti-impersonation honor code.
                      </label>
                    </div>
                    {errors.agreed && (
                      <p className="sm:col-start-2 sm:col-span-2 text-[11px] text-red-600 font-mono">
                        {errors.agreed.message}
                      </p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 items-center">
                    <div className="sm:col-start-2 sm:col-span-2 flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded font-bold text-xs font-mono transition-colors cursor-pointer shadow-xs"
                      >
                        {isSubmitting ? "Registering..." : "Register"}
                      </button>

                      <Link
                        href="/login"
                        className="text-[11px] text-blue-600 dark:text-sky-400 hover:underline"
                      >
                        Already have an account? Enter »
                      </Link>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </section>

          {/* Right Sidebar (.roundbox) */}
          <aside className="w-full lg:w-72 shrink-0 space-y-4">
            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
              <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-3 py-1.5 border-b border-gray-300 dark:border-zinc-700 text-gray-900 dark:text-gray-100 font-bold text-xs tracking-tight">
                <span>→ Pay attention</span>
              </div>
              <div className="p-3 space-y-2 text-[11px] text-gray-700 dark:text-gray-300 leading-relaxed">
                <p>
                  Connecting your real Codeforces handle allows automatic synchronization of your
                  Accepted submissions into your group problem sheets with zero manual logging.
                </p>
                <div className="pt-1 border-t border-gray-100 dark:border-zinc-800 text-[10px] text-gray-500">
                  You can verify ownership after sign-up via the Handle Verification Wizard.
                </div>
              </div>
            </div>

            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden p-3 text-center space-y-2 text-xs">
              <div className="text-[11px] font-bold text-gray-700 dark:text-gray-300">
                Already registered?
              </div>
              <p className="text-[10px] text-gray-500">
                Log into your existing trainee or admin account.
              </p>
              <Link
                href="/login"
                className="block w-full py-1.5 px-3 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 text-gray-800 dark:text-gray-200 rounded font-bold text-xs transition-colors"
              >
                Login into Codeforces »
              </Link>
            </div>
          </aside>
        </div>
      </main>

      <CodeforcesFooter />
    </div>
  );
}
