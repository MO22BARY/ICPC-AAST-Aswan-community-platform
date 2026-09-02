// src/app/(auth)/login/page.tsx
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { signIn, getSession } from "next-auth/react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AswanNavbar } from "@/components/theme/AswanNavbar";
import { AswanFooter } from "@/components/theme/AswanFooter";
import { FeluccaEmblem } from "@/components/theme/FeluccaEmblem";
import { AnkhDivider } from "@/components/theme/AnkhIcon";
import { User, Lock, Eye, EyeOff } from "lucide-react";
import { loginSchema, LoginFormValues } from "@/lib/validations/auth";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit({ email, password }: LoginFormValues) {
    setError(null);
    setLoading(true);

    const res = await signIn("credentials", { redirect: false, email, password });

    setLoading(false);
    if (res?.error) {
      setError("Invalid email or password.");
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
    <div className="min-h-screen flex flex-col bg-[#fbf8f2] text-[#3b2413]">
      <AswanNavbar />

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
        {/* Header Title */}
        <div className="text-center mb-4 max-w-md w-full">
          <h1 className="font-serif text-2xl sm:text-3xl font-extrabold tracking-widest uppercase text-[#382313]">
            ICPC AAST Aswan
          </h1>
          <p className="text-xs font-bold tracking-[0.3em] uppercase text-[#86592f] mt-0.5">
            Community
          </p>
          <AnkhDivider />
        </div>

        {/* Emblem with Temple Pillars */}
        <div className="relative mb-2">
          <FeluccaEmblem className="w-36 h-36 sm:w-44 sm:h-44" showPillars={true} />
        </div>

        {/* Framed Parchment Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-md"
        >
          <div className="bg-[#fffefb] border-2 border-[#caa572] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="text-center">
              <h2 className="font-serif text-lg sm:text-xl font-bold tracking-wider text-[#382313] uppercase">
                Login To Your Account
              </h2>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-[#6d4829]">
                  Email
                </Label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-[#8a5b2e]" />
                  <Input
                    {...register("email")}
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    className="pl-10 bg-[#faf6ee] border-[#dfcaab] focus-visible:ring-[#184e60] text-sm text-[#3b2413]"
                  />
                </div>
                {errors.email && <p className="text-xs font-medium text-red-700">{errors.email.message}</p>}
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-[#6d4829]">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-[#8a5b2e]" />
                  <Input
                    {...register("password")}
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className="pl-10 pr-10 bg-[#faf6ee] border-[#dfcaab] focus-visible:ring-[#184e60] text-sm text-[#3b2413]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-[#8a5b2e] hover:text-[#184e60]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs font-medium text-red-700">{errors.password.message}</p>}
              </div>

              <div className="flex justify-end">
                <Link
                  href="/login"
                  onClick={() => alert("Please contact your Squad Mentor or Community Admin to reset your password.")}
                  className="text-xs font-semibold text-[#86592f] hover:text-[#184e60] uppercase tracking-wider"
                >
                  Forgot Password?
                </Link>
              </div>

              {error && (
                <p className="text-xs font-medium text-destructive bg-destructive/10 border border-destructive/20 rounded p-2 text-center">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="w-full bg-[#184e60] hover:bg-[#123e4d] text-white font-bold uppercase tracking-widest text-sm py-6 rounded-md shadow transition-all"
                disabled={loading}
              >
                {loading ? "Logging in..." : "Login"}
              </Button>
            </form>

            <div className="text-center pt-2">
              <p className="text-xs font-semibold text-[#6d4829]">
                New user?{" "}
                <Link
                  href="/register"
                  className="font-bold text-[#184e60] hover:underline uppercase tracking-wider ml-1"
                >
                  Register
                </Link>
              </p>
            </div>

            {/* Social / Platform Integration Badges */}
            <div className="pt-4 border-t border-[#ebdcc7] text-center space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#946c47]">
                Community Tracking With
              </p>
              <div className="flex items-center justify-center gap-6 text-[#5b3b1e]">
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span className="font-bold text-[#1f8acb]">CF</span> Codeforces
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span className="font-bold text-[#333]">GH</span> GitHub
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span className="font-bold text-[#b44122]">AC</span> AtCoder
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      <AswanFooter />
    </div>
  );
}
