// src/app/(auth)/login/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { signIn, getSession } from "next-auth/react";
import Link from "next/link";
import { loginSchema, LoginFormValues } from "@/lib/validations/auth";
import { CodeforcesBarsLogo } from "@/components/codeforces/CodeforcesBarsLogo";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import {
  Sun,
  Moon,
  Search,
  AlertCircle,
  Sparkles,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useCFTheme();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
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

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit({ email, password }: LoginFormValues) {
    setError(null);
    setLoading(true);

    const res = await signIn("credentials", { redirect: false, email, password });

    setLoading(false);
    if (res?.error) {
      setError("Invalid handle/email or password.");
      return;
    }
    const session = await getSession();
    const destination =
      session?.user?.role === "ADMIN"
        ? "/admin"
        : session?.user?.role === "MENTOR"
        ? "/mentor"
        : "/trainee";
    router.push(destination);
    router.refresh();
  }

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors ${
        theme === "classic"
          ? "bg-[#f5f5f5] text-[#222222]"
          : "bg-[#0d0e12] text-zinc-100"
      }`}
    >
      {/* Top Codeforces Utility Header */}
      <header className="w-full bg-[#fdfdfd] dark:bg-[#18181b] border-b border-gray-300 dark:border-zinc-800 shadow-xs">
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
        <div className="bg-[#f0f0f0] dark:bg-[#1f1f23] border-t border-[#d4d4d8] dark:border-[#27272a]">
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
            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
              {/* Iconic Codeforces Header */}
              <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-4 py-2.5 border-b border-gray-300 dark:border-zinc-700 text-gray-900 dark:text-gray-100 font-bold text-xs sm:text-sm tracking-tight">
                <span>→ Fill in the form to login into Codeforces</span>
              </div>

              <div className="p-5 sm:p-7 space-y-5 text-xs">
                {error && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 rounded text-red-700 dark:text-red-300 text-xs flex items-center gap-2 font-mono">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Quick Demo Access Bar */}
                <div className="p-3 rounded border border-amber-300 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Instant Demo Accounts (Click to Autofill)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setValue("email", "trainee1@icpc-aast.com");
                        setValue("password", "Password123!");
                      }}
                      className="px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-amber-200 dark:border-zinc-700 hover:border-amber-500 rounded text-left transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-amber-700 dark:text-amber-400">Trainee User</div>
                      <div className="text-[10px] text-gray-500 truncate">trainee1@icpc-aast.com</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setValue("email", "mentor@icpc-aast.com");
                        setValue("password", "Password123!");
                      }}
                      className="px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-amber-200 dark:border-zinc-700 hover:border-amber-500 rounded text-left transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-blue-700 dark:text-sky-400">Mentor User</div>
                      <div className="text-[10px] text-gray-500 truncate">mentor@icpc-aast.com</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setValue("email", "admin@icpc-aast.com");
                        setValue("password", "Password123!");
                      }}
                      className="px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-amber-200 dark:border-zinc-700 hover:border-amber-500 rounded text-left transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-purple-700 dark:text-purple-400">Admin User</div>
                      <div className="text-[10px] text-gray-500 truncate">admin@icpc-aast.com</div>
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
                        placeholder="e.g. trainee1@icpc-aast.com"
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
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded font-bold text-xs font-mono transition-colors cursor-pointer shadow-xs"
                      >
                        {loading ? "Entering..." : "Enter"}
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
            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
              <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-3 py-1.5 border-b border-gray-300 dark:border-zinc-700 text-gray-900 dark:text-gray-100 font-bold text-xs tracking-tight">
                <span>→ Pay attention</span>
              </div>
              <div className="p-3 space-y-2 text-[11px] text-gray-700 dark:text-gray-300 leading-relaxed">
                <p>
                  Before logging in, make sure your credentials correspond to your registered
                  AASTMT Aswan account.
                </p>
                <div className="pt-1 border-t border-gray-100 dark:border-zinc-800 text-[10px] text-gray-500">
                  Password requirement: 8 characters minimum.
                </div>
              </div>
            </div>

            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden p-3 text-center space-y-2 text-xs">
              <div className="text-[11px] font-bold text-gray-700 dark:text-gray-300">
                New to ICPC AAST Aswan?
              </div>
              <p className="text-[10px] text-gray-500">
                Join our competitive squads, solve weekly problem sheets, and earn XP.
              </p>
              <Link
                href="/register"
                className="block w-full py-1.5 px-3 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 text-gray-800 dark:text-gray-200 rounded font-bold text-xs transition-colors"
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
