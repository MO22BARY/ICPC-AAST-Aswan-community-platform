// src/app/(auth)/login/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { loginSchema, LoginFormValues } from "@/lib/validations/auth";
import { CodeforcesBarsLogo } from "@/components/codeforces/CodeforcesBarsLogo";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import {
  Sun,
  Moon,
  AlertCircle,
  Sparkles,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Zap,
  Loader2,
} from "lucide-react";

export default function LoginPage() {
  const { theme, toggleTheme } = useCFTheme();
  const { data: session, status } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeAccountKey, setActiveAccountKey] = useState<string | null>(null);
  const [serverTime, setServerTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setServerTime(now.toISOString().substring(11, 19) + " UTC");
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // If already logged in, redirect user directly to their respective hub
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      const requested = new URLSearchParams(window.location.search).get("callbackUrl");
      const safeRequested =
        requested &&
        requested.startsWith("/") &&
        !requested.startsWith("//") &&
        !requested.startsWith("/\\")
          ? requested
          : null;

      const destination = session.user.role === "ADMIN" ? "/admin" : "/trainee";
      window.location.href = safeRequested ?? destination;
    }
  }, [status, session]);

  // Read URL query parameters for next-auth redirect errors
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    if (err) {
      if (err === "CredentialsSignin") {
        setError("Invalid credentials. Please verify your handle or email and password.");
      } else if (err === "SessionRequired") {
        setError("Please enter your account to access that page.");
      } else {
        setError(`Sign-in notification: ${err}`);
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

  async function handleLogin(emailValue: string, passwordValue: string, accountKey?: string) {
    setError(null);
    setLoading(true);
    if (accountKey) setActiveAccountKey(accountKey);

    const cleanInput = emailValue.trim();

    try {
      const res = await signIn("credentials", {
        redirect: false,
        email: cleanInput,
        password: passwordValue,
      });

      if (res?.error) {
        setLoading(false);
        setActiveAccountKey(null);
        setError("Invalid handle/email or password. Please verify your credentials.");
        return;
      }

      // Preserve callback URL if valid relative path
      const requested = new URLSearchParams(window.location.search).get("callbackUrl");
      const safeRequested =
        requested &&
        requested.startsWith("/") &&
        !requested.startsWith("//") &&
        !requested.startsWith("/\\")
          ? requested
          : null;

      // Smart default destination
      const isLikelyAdmin = cleanInput.toLowerCase().includes("admin");
      let destination = isLikelyAdmin ? "/admin" : "/trainee";

      try {
        const sessionRes = await fetch("/api/auth/session", { cache: "no-store" });
        if (sessionRes.ok) {
          const sessionData = await sessionRes.json();
          if (sessionData?.user?.role === "ADMIN") {
            destination = "/admin";
          } else if (sessionData?.user?.role === "TRAINEE") {
            destination = "/trainee";
          }
        }
      } catch {
        // Keep smart default destination
      }

      // Use full navigation to sync cookies with Next.js App Router server components
      window.location.href = safeRequested ?? destination;
    } catch {
      setLoading(false);
      setActiveAccountKey(null);
      setError("An unexpected network error occurred. Please try again.");
    }
  }

  async function onSubmit({ email, password }: LoginFormValues) {
    await handleLogin(email, password);
  }

  // Quick 1-click login helper
  async function quickLogin(email: string, pass: string, key: string) {
    setValue("email", email);
    setValue("password", pass);
    await handleLogin(email, pass, key);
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
              <span className="font-bold text-gray-900 dark:text-gray-100">Enter</span>
              <span className="text-gray-400">|</span>
              <Link
                href="/register"
                className="font-medium text-[#0000ee] dark:text-[#38bdf8] hover:underline"
              >
                Register
              </Link>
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
            <span className="text-blue-700 dark:text-sky-400 font-extrabold border-b-2 border-blue-600 py-1">
              LOGIN INTO CODEFORCES
            </span>
            <Link href="/register" className="hover:text-blue-600">
              REGISTRATION
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Main Enter Form (.roundbox) */}
          <section className="flex-1 w-full max-w-2xl mx-auto">
            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden transition-colors duration-300 ease-in-out">
              {/* Iconic Codeforces Header */}
              <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-4 py-2.5 border-b border-gray-300 dark:border-zinc-700 text-gray-900 dark:text-gray-100 font-bold text-xs sm:text-sm tracking-tight flex items-center justify-between transition-colors duration-300 ease-in-out">
                <span>→ Fill in the form to login into Codeforces</span>
                <span className="text-[11px] font-mono text-gray-500">ICPC AAST Aswan</span>
              </div>

              <div className="p-5 sm:p-7 space-y-5 text-xs">
                {error && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 rounded text-red-700 dark:text-red-300 text-xs flex items-center gap-2 font-mono">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Quick 1-Click Access Bar */}
                <div className="p-3.5 rounded border border-amber-300 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Instant 1-Click Demo Login</span>
                    </div>
                    <span className="text-[10px] text-amber-700 dark:text-amber-400 font-mono">
                      Click any role to enter instantly
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => quickLogin("admin@icpc-aast.com", "Password123!", "admin")}
                      className={`p-2.5 bg-white dark:bg-zinc-900 border rounded text-left transition-all hover:-translate-y-0.5 shadow-2xs cursor-pointer ${
                        activeAccountKey === "admin"
                          ? "border-purple-600 ring-2 ring-purple-500/20"
                          : "border-amber-200 dark:border-zinc-700 hover:border-purple-500"
                      }`}
                    >
                      <div className="font-bold text-purple-700 dark:text-purple-400 flex items-center justify-between">
                        <span>Admin</span>
                        {loading && activeAccountKey === "admin" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                        ) : (
                          <Zap className="w-3.5 h-3.5 text-purple-500" />
                        )}
                      </div>
                      <div className="text-[10px] text-gray-500 truncate mt-0.5">admin@icpc-aast.com</div>
                      <div className="text-[9px] text-purple-600 font-sans mt-1">
                        {loading && activeAccountKey === "admin" ? "Signing in..." : "Enter as Admin »"}
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => quickLogin("trainee1@icpc-aast.com", "Password123!", "trainee1")}
                      className={`p-2.5 bg-white dark:bg-zinc-900 border rounded text-left transition-all hover:-translate-y-0.5 shadow-2xs cursor-pointer ${
                        activeAccountKey === "trainee1"
                          ? "border-emerald-600 ring-2 ring-emerald-500/20"
                          : "border-amber-200 dark:border-zinc-700 hover:border-emerald-500"
                      }`}
                    >
                      <div className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center justify-between">
                        <span>Trainee 1</span>
                        {loading && activeAccountKey === "trainee1" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                        ) : (
                          <Zap className="w-3.5 h-3.5 text-emerald-500" />
                        )}
                      </div>
                      <div className="text-[10px] text-gray-500 truncate mt-0.5">trainee1 (tourist)</div>
                      <div className="text-[9px] text-emerald-600 font-sans mt-1">
                        {loading && activeAccountKey === "trainee1" ? "Signing in..." : "Enter as Trainee 1 »"}
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => quickLogin("trainee2@icpc-aast.com", "Password123!", "trainee2")}
                      className={`p-2.5 bg-white dark:bg-zinc-900 border rounded text-left transition-all hover:-translate-y-0.5 shadow-2xs cursor-pointer ${
                        activeAccountKey === "trainee2"
                          ? "border-sky-600 ring-2 ring-sky-500/20"
                          : "border-amber-200 dark:border-zinc-700 hover:border-sky-500"
                      }`}
                    >
                      <div className="font-bold text-sky-700 dark:text-sky-400 flex items-center justify-between">
                        <span>Trainee 2</span>
                        {loading && activeAccountKey === "trainee2" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />
                        ) : (
                          <Zap className="w-3.5 h-3.5 text-sky-500" />
                        )}
                      </div>
                      <div className="text-[10px] text-gray-500 truncate mt-0.5">trainee2 (mona_cp)</div>
                      <div className="text-[9px] text-sky-600 font-sans mt-1">
                        {loading && activeAccountKey === "trainee2" ? "Signing in..." : "Enter as Trainee 2 »"}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Login Form */}
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 sm:text-right pr-2">
                      Handle / Email:
                    </label>
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        placeholder="e.g. admin, tourist, mona_cp, or email"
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

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 sm:text-right pr-2">
                      Password:
                    </label>
                    <div className="sm:col-span-2">
                      <input
                        type="password"
                        placeholder="••••••••••••"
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

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <div className="sm:col-start-2 sm:col-span-2 flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="rememberMe"
                        defaultChecked
                        className="rounded border-gray-300 text-blue-600 focus:ring-0 cursor-pointer"
                      />
                      <label
                        htmlFor="rememberMe"
                        className="text-[11px] text-gray-600 dark:text-gray-400 cursor-pointer select-none"
                      >
                        Remember me for a month
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 items-center">
                    <div className="sm:col-start-2 sm:col-span-2 flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={loading}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded font-bold text-xs font-mono transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                      >
                        {loading && !activeAccountKey ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Entering...</span>
                          </>
                        ) : (
                          <>
                            <span>Enter</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>

                      <Link
                        href="/register"
                        className="text-[11px] text-blue-600 dark:text-sky-400 hover:underline"
                      >
                        Register on Codeforces »
                      </Link>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </section>

          {/* Right Sidebar (.roundbox) */}
          <aside className="w-full lg:w-72 shrink-0 space-y-4">
            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden transition-colors duration-300 ease-in-out">
              <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-3 py-1.5 border-b border-gray-300 dark:border-zinc-700 text-gray-900 dark:text-gray-100 font-bold text-xs tracking-tight transition-colors duration-300 ease-in-out">
                <span>→ Pay attention</span>
              </div>
              <div className="p-3 space-y-2 text-[11px] text-gray-700 dark:text-gray-300 leading-relaxed">
                <p>
                  You can log in using either your <strong>registered email</strong> or your <strong>Codeforces handle</strong> (e.g. <code>admin</code>, <code>tourist</code>).
                </p>
                <div className="pt-2 border-t border-gray-200 dark:border-zinc-800 text-[10px] text-gray-500">
                  Default testing password for all demo accounts: <code className="font-bold text-blue-600">Password123!</code>
                </div>
              </div>
            </div>

            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden p-3 text-center space-y-2 transition-colors duration-300 ease-in-out">
              <div className="text-[11px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Need an account?
              </div>
              <p className="text-[10px] text-gray-500">
                Join our training groups (Beginners, Level 0.5, Intermediate).
              </p>
              <Link
                href="/register"
                className="inline-block w-full py-1.5 px-3 rounded bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-800 dark:text-gray-200 font-bold text-xs transition-colors border border-gray-300 dark:border-zinc-700"
              >
                Create Account »
              </Link>
            </div>
          </aside>
        </div>
      </main>

      <CodeforcesFooter />
    </div>
  );
}
