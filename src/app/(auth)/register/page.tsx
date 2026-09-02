// src/app/(auth)/register/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AswanNavbar } from "@/components/theme/AswanNavbar";
import { AswanFooter } from "@/components/theme/AswanFooter";
import { FeluccaEmblem } from "@/components/theme/FeluccaEmblem";
import { AnkhDivider } from "@/components/theme/AnkhIcon";
import { User, Mail, Lock, Trophy, Hash } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [cfHandle, setCfHandle] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!agreed) {
      setError("You must agree to the community terms and conditions.");
      return;
    }

    setLoading(true);

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password,
        cfHandle: cfHandle.trim() || undefined,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error?.formErrors?.[0] ?? data.error ?? "Registration failed.");
      setLoading(false);
      return;
    }

    // Auto sign-in right after successful registration
    const signInRes = await signIn("credentials", { redirect: false, email, password });
    setLoading(false);

    if (signInRes?.error) {
      router.push("/login");
      return;
    }
    router.push("/trainee");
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

        {/* Framed Parchment Registration Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-lg"
        >
          <div className="bg-[#fffefb] border-2 border-[#caa572] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
            <div className="text-center">
              <h2 className="font-serif text-lg sm:text-xl font-bold tracking-wider text-[#382313] uppercase">
                New Member Registration
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Full Name */}
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs font-bold uppercase tracking-wider text-[#6d4829]">
                  Full Name
                </Label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-[#8a5b2e]" />
                  <Input
                    id="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Omar Ahmed"
                    className="pl-10 bg-[#faf6ee] border-[#dfcaab] focus-visible:ring-[#184e60] text-sm text-[#3b2413]"
                  />
                </div>
              </div>

              {/* Student ID / University ID */}
              <div className="space-y-1.5">
                <Label htmlFor="studentId" className="text-xs font-bold uppercase tracking-wider text-[#6d4829]">
                  Student ID / University ID <span className="text-[10px] text-muted-foreground">(Optional)</span>
                </Label>
                <div className="relative">
                  <Hash className="absolute left-3.5 top-3 h-4 w-4 text-[#8a5b2e]" />
                  <Input
                    id="studentId"
                    type="text"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="e.g. 21100234"
                    className="pl-10 bg-[#faf6ee] border-[#dfcaab] focus-visible:ring-[#184e60] text-sm text-[#3b2413]"
                  />
                </div>
              </div>

              {/* Codeforces Handle */}
              <div className="space-y-1.5">
                <Label htmlFor="cfHandle" className="text-xs font-bold uppercase tracking-wider text-[#6d4829]">
                  Codeforces Handle <span className="text-[10px] text-muted-foreground">(Optional)</span>
                </Label>
                <div className="relative">
                  <Trophy className="absolute left-3.5 top-3 h-4 w-4 text-[#8a5b2e]" />
                  <Input
                    id="cfHandle"
                    type="text"
                    value={cfHandle}
                    onChange={(e) => setCfHandle(e.target.value)}
                    placeholder="e.g. tourist"
                    className="pl-10 bg-[#faf6ee] border-[#dfcaab] focus-visible:ring-[#184e60] text-sm text-[#3b2413]"
                  />
                </div>
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-[#6d4829]">
                  Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-[#8a5b2e]" />
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="pl-10 bg-[#faf6ee] border-[#dfcaab] focus-visible:ring-[#184e60] text-sm text-[#3b2413]"
                  />
                </div>
              </div>

              {/* Passwords (Side by side on sm) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-[#6d4829]">
                    Password
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-[#8a5b2e]" />
                    <Input
                      id="password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pl-9 bg-[#faf6ee] border-[#dfcaab] focus-visible:ring-[#184e60] text-sm text-[#3b2413]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword" className="text-xs font-bold uppercase tracking-wider text-[#6d4829]">
                    Confirm Password
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-[#8a5b2e]" />
                    <Input
                      id="confirmPassword"
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pl-9 bg-[#faf6ee] border-[#dfcaab] focus-visible:ring-[#184e60] text-sm text-[#3b2413]"
                    />
                  </div>
                </div>
              </div>

              {/* Terms and conditions */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="terms"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="rounded border-[#caa572] text-[#184e60] focus:ring-[#184e60] h-4 w-4"
                />
                <label htmlFor="terms" className="text-xs text-[#6d4829] cursor-pointer">
                  I agree to the <span className="font-bold underline">Community Terms & Conditions</span>
                </label>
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
                {loading ? "Creating Account..." : "Register"}
              </Button>
            </form>

            <div className="text-center pt-2">
              <p className="text-xs font-semibold text-[#6d4829]">
                Already a member?{" "}
                <Link
                  href="/login"
                  className="font-bold text-[#184e60] hover:underline uppercase tracking-wider ml-1"
                >
                  Login
                </Link>
              </p>
            </div>
          </div>
        </motion.div>
      </main>

      <AswanFooter />
    </div>
  );
}
