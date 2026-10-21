// src/components/master-plan/DailyPuzzleCard.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  MasterDailyPuzzle,
} from "@/lib/master-plan-data";
import {
  useRealtimeDailyPuzzle,
} from "@/lib/daily-puzzle-store";
import { getTimeUntilUtc3Midnight } from "@/lib/server-time";
import {
  Sparkles,
  Clock,
  Zap,
  Check,
  ShieldAlert,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill, type PillColor } from "@/components/data-display/status-pill";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";

interface DailyPuzzleCardProps {
  onSolvePuzzle?: (puzzleId: string, xpAmount: number, puzzleTitle: string) => void;
  solvedPuzzleIds?: string[];
}

export function DailyPuzzleCard({
  onSolvePuzzle,
  solvedPuzzleIds = [],
}: DailyPuzzleCardProps) {
  const { data: session } = useSession();
  // Staff (admin or operations) get the answer-key preview and never a solve.
  const isAdmin = session?.user?.role === "ADMIN" || session?.user?.role === "OPERATION";

  const { puzzle, isRealtimeSyncing } = useRealtimeDailyPuzzle();
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<"none" | "correct" | "incorrect">("none");
  const [utc3TimeRemaining, setUtc3TimeRemaining] = useState<string>("");

  // UTC+3 midnight countdown calculation
  useEffect(() => {
    const calculateCountdown = () => {
      const { formatted } = getTimeUntilUtc3Midnight(new Date());
      setUtc3TimeRemaining(formatted);
    };

    calculateCountdown();
    const interval = setInterval(calculateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiFeedback, setApiFeedback] = useState<string | null>(null);
  // The GET no longer ships the answer key to trainees; it is revealed by the
  // graded POST (or by GET once the user has already solved today's puzzle).
  const [reveal, setReveal] = useState<{ correctAnswer?: string; explanation?: string }>({});

  if (!puzzle) {
    if (isRealtimeSyncing) {
      return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 text-sm text-muted-foreground">
          {"Loading today&apos;s puzzle..."}
        </div>
      );
    }
    return (
      <EmptyState
        icon={Sparkles}
        title="No daily puzzle has been published yet."
        className="rounded-xl border border-slate-200 dark:border-slate-800 text-sm"
      />
    );
  }

  const isAlreadySolved = solvedPuzzleIds.includes(puzzle.id);

  const handleSubmitAnswer = async () => {
    if (isAdmin) {
      alert("Only trainees can play and submit answers to earn XP. Admins configure puzzles in Community Settings.");
      return;
    }

    if (!selectedOption || isSubmitting) return;

    setIsSubmitting(true);
    setApiFeedback(null);

    try {
      const res = await fetch("/api/puzzle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          puzzleId: puzzle.id,
          selectedOption,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (data.isCorrect) {
        setFeedback("correct");
        setReveal({ correctAnswer: data.correctAnswer, explanation: data.explanation });
        setApiFeedback(data.message || `Correct answer! +${puzzle.xpReward} XP awarded!`);
        if (!isAlreadySolved) {
          onSolvePuzzle?.(puzzle.id, puzzle.xpReward, puzzle.title);
        }
      } else {
        setFeedback("incorrect");
        setApiFeedback(data.error || "Incorrect option. Check the explanation and try again!");
      }
    } catch {
      // Local fallback
      if (selectedOption === puzzle.correctAnswer) {
        setFeedback("correct");
        setApiFeedback(`Correct answer! +${puzzle.xpReward} XP awarded!`);
        if (!isAlreadySolved) {
          onSolvePuzzle?.(puzzle.id, puzzle.xpReward, puzzle.title);
        }
      } else {
        setFeedback("incorrect");
        setApiFeedback("Incorrect option. Try another choice!");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryPills: Record<string, { label: string; color: PillColor }> = {
    BUG_HUNT: { label: "Bug Hunt (رصد أخطاء الكود)", color: "red" },
    TIME_COMPLEXITY: { label: "Time Complexity (حساب التعقيد)", color: "blue" },
    CODE_TRACING: { label: "Code Tracing (تتبع المخرجات)", color: "amber" },
    ALGORITHM_RIDDLE: { label: "Algorithm Riddle (فوازير خوارزمية)", color: "purple" },
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Admin Notice (If admin visits this page) */}
      {isAdmin && (
        <div className="p-3.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <span className="font-bold">Admin Preview Mode:</span> Only trainees can play and submit answers to earn XP.
              You can configure and edit today&apos;s puzzle in Community Settings.
            </div>
          </div>

          <Link
            href="/admin?tab=puzzle"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shrink-0 transition-colors shadow-2xs"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Manage in Community Settings ↗</span>
          </Link>
        </div>
      )}

      {/* Main Puzzle Card: ONLY PUZZLE FOR TODAY */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        {/* Title Bar */}
        <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-4 py-3 border-b border-gray-300 dark:border-zinc-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100">
              لغز اليوم — Today&apos;s Daily Challenge
            </h3>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            {/* Countdown to UTC+3 midnight */}
            <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>Resets in (UTC+3):</span>
              <strong className="text-gray-800 dark:text-gray-200">{utc3TimeRemaining}</strong>
            </div>

            <StatusPill tone="translucent" color="green" className="rounded px-2 py-0.5 text-xs font-extrabold">
              +{puzzle.xpReward} XP
            </StatusPill>
          </div>
        </div>

        {/* Puzzle Content for Today */}
        <div className="p-4 space-y-4 text-xs">
          {/* Category Pill */}
          <div className="flex items-center gap-2">
            <StatusPill
              tone="translucent"
              color={categoryPills[puzzle.category]?.color || "blue"}
              className="rounded px-2 py-0.5"
            >
              {categoryPills[puzzle.category]?.label || puzzle.category}
            </StatusPill>
            <h4 className="font-bold text-sm text-gray-900 dark:text-gray-100">
              {puzzle.title}
            </h4>
          </div>

          {/* Question Text */}
          <p className="text-gray-800 dark:text-gray-200 text-xs sm:text-[13px] leading-relaxed">
            {puzzle.question}
          </p>

          {/* Code Snippet Box */}
          {puzzle.codeSnippet && (
            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-950 p-3 font-mono text-xs overflow-x-auto text-gray-900 dark:text-gray-100">
              <pre className="whitespace-pre">{puzzle.codeSnippet}</pre>
            </div>
          )}

          {/* Multiple Choice Options */}
          <div className="space-y-2 pt-1">
            <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              {isAdmin ? "Options & Answer Key (Preview):" : "Select Your Answer:"}
            </label>
            {puzzle.options.map((opt, idx) => {
              const isSelected = selectedOption === opt;
              const isCorrectOpt = opt === (reveal.correctAnswer ?? puzzle.correctAnswer);
              const showResult = feedback !== "none" || (isAdmin && isCorrectOpt);

              let optClass = "border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-blue-500";
              if (isSelected) {
                optClass = "border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 text-blue-900 dark:text-sky-300 font-semibold";
              }
              if (showResult && isCorrectOpt) {
                optClass = "border-green-600 bg-green-50/60 dark:bg-green-950/40 text-green-900 dark:text-green-300 font-semibold";
              }
              if (showResult && isSelected && !isCorrectOpt) {
                optClass = "border-red-600 bg-red-50/60 dark:bg-red-950/40 text-red-900 dark:text-red-300";
              }

              return (
                <div
                  key={idx}
                  onClick={() => {
                    if (!isAdmin && feedback === "none" && !isAlreadySolved) {
                      setSelectedOption(opt);
                    }
                  }}
                  className={`p-3 rounded border text-xs ${
                    isAdmin ? "cursor-default" : "cursor-pointer"
                  } transition-colors flex items-start gap-2.5 ${optClass}`}
                >
                  <span className="font-mono font-bold text-gray-400 mt-0.5">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span className="flex-1 leading-normal">{opt}</span>
                  {isAdmin && isCorrectOpt && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-green-600 text-white shrink-0">
                      Correct Key
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Feedback & Explanation Box */}
          {feedback === "correct" && (
            <AlertBanner
              variant="success"
              className="rounded font-sans text-emerald-900 dark:text-emerald-300"
            >
              <div className="font-bold text-sm">
                {apiFeedback || `Correct Answer! You earned +${puzzle.xpReward} XP!`}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-400">
                <strong>Explanation:</strong> {reveal.explanation ?? puzzle.explanation}
              </p>
            </AlertBanner>
          )}

          {feedback === "incorrect" && (
            <AlertBanner
              variant="error"
              className="rounded font-sans text-red-900 dark:text-red-300"
            >
              <div className="font-bold">Incorrect Answer</div>
              <p className="mt-1 text-[11px]">
                {apiFeedback || "Review the code or asymptotic calculation carefully and try again."}
              </p>
            </AlertBanner>
          )}

          {/* Already Solved State */}
          {isAlreadySolved && feedback === "none" && (
            <div className="p-3 bg-gray-50 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700 rounded text-xs text-gray-700 dark:text-gray-300 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-green-600 stroke-[3]" />
                <span>You have already solved today&apos;s puzzle and claimed your XP.</span>
              </div>
              <span className="font-mono text-gray-500 text-[11px]">Solved</span>
            </div>
          )}

          {/* Explanation in Admin Preview */}
          {isAdmin && (
            <div className="p-3 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded text-xs text-blue-900 dark:text-sky-300">
              <strong>Admin Note / Explanation:</strong> {puzzle.explanation}
            </div>
          )}

          {/* Submit Action */}
          <div className="pt-2 flex items-center justify-between">
            <span className="text-[11px] text-gray-500">
              {isAdmin
                ? "Trainee game mode • Admins manage challenges in Community Settings"
                : "Rules: Solved once per trainee • Refreshes daily at 12:00 AM Cairo Time."}
            </span>

            {isAdmin ? (
              <Link
                href="/admin?tab=puzzle"
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Edit in Community Settings »</span>
              </Link>
            ) : (
              <Button
                onClick={handleSubmitAnswer}
                disabled={!selectedOption || isAlreadySolved || feedback === "correct" || isSubmitting}
                variant="primaryBlue"
                className="rounded px-5 py-2 font-bold text-xs shadow-xs cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>{isSubmitting ? "Verifying..." : "Submit Answer »"}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
