// src/components/master-plan/DailyPuzzleCard.tsx
"use client";

import React, { useState, useEffect } from "react";
import {
  MasterDailyPuzzle,
  INITIAL_MASTER_PUZZLES,
} from "@/lib/master-plan-data";
import {
  Sparkles,
  Clock,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Code2,
  Zap,
  Check,
  RotateCcw,
} from "lucide-react";

interface DailyPuzzleCardProps {
  onSolvePuzzle?: (puzzleId: string, xpAmount: number, puzzleTitle: string) => void;
  solvedPuzzleIds?: string[];
}

export function DailyPuzzleCard({
  onSolvePuzzle,
  solvedPuzzleIds = [],
}: DailyPuzzleCardProps) {
  const [selectedPuzzleId, setSelectedPuzzleId] = useState<string>("puz_today");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<"none" | "correct" | "incorrect">("none");
  const [cairoTimeRemaining, setCairoTimeRemaining] = useState<string>("");

  const puzzle =
    INITIAL_MASTER_PUZZLES.find((p) => p.id === selectedPuzzleId) ||
    INITIAL_MASTER_PUZZLES[0];

  const isAlreadySolved = solvedPuzzleIds.includes(puzzle.id);

  // Cairo midnight countdown calculation
  useEffect(() => {
    const calculateCairoCountdown = () => {
      const now = new Date();
      // Cairo is UTC+2 (or UTC+3 in daylight saving)
      // Standardize to UTC+2
      const cairoOffsetMs = 2 * 60 * 60 * 1000;
      const cairoTime = new Date(now.getTime() + cairoOffsetMs);

      // Next Cairo midnight
      const nextCairoMidnight = new Date(cairoTime);
      nextCairoMidnight.setUTCHours(24, 0, 0, 0);

      const diffMs = nextCairoMidnight.getTime() - cairoTime.getTime();
      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

      const pad = (n: number) => n.toString().padStart(2, "0");
      setCairoTimeRemaining(`${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`);
    };

    calculateCairoCountdown();
    const interval = setInterval(calculateCairoCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiFeedback, setApiFeedback] = useState<string | null>(null);

  const handleSubmitAnswer = async () => {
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

  const handleSelectPuzzle = (id: string) => {
    setSelectedPuzzleId(id);
    setSelectedOption(null);
    setFeedback("none");
    setApiFeedback(null);
  };

  const categoryLabels: Record<string, { label: string; color: string }> = {
    BUG_HUNT: { label: "Bug Hunt (رصد أخطاء الكود)", color: "text-red-600 bg-red-500/10 border-red-500/20" },
    TIME_COMPLEXITY: { label: "Time Complexity (حساب التعقيد)", color: "text-blue-600 bg-blue-500/10 border-blue-500/20" },
    CODE_TRACING: { label: "Code Tracing (تتبع المخرجات)", color: "text-amber-600 bg-amber-500/10 border-amber-500/20" },
    ALGORITHM_RIDDLE: { label: "Algorithm Riddle (فوازير خوارزمية)", color: "text-purple-600 bg-purple-500/10 border-purple-500/20" },
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Main Puzzle Card */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        {/* Title Bar */}
        <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-4 py-3 border-b border-gray-300 dark:border-zinc-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100">
              لغز اليوم — Daily Challenge (Gamification)
            </h3>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            {/* Countdown to Cairo midnight */}
            <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>Reset in Cairo:</span>
              <strong className="text-gray-800 dark:text-gray-200">{cairoTimeRemaining}</strong>
            </div>

            <span className="font-extrabold text-green-600 dark:text-green-400 bg-green-500/10 px-2 py-0.5 rounded border border-green-500/20">
              +{puzzle.xpReward} XP
            </span>
          </div>
        </div>

        {/* Puzzle Selector Pills */}
        <div className="px-4 py-2 bg-gray-50 dark:bg-zinc-950 border-b border-gray-200 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto text-[11px] font-mono">
          <span className="text-gray-400 text-[10px] shrink-0">Recent Puzzles:</span>
          {INITIAL_MASTER_PUZZLES.map((p) => {
            const isSolved = solvedPuzzleIds.includes(p.id);
            const isSelected = p.id === puzzle.id;
            return (
              <button
                key={p.id}
                onClick={() => handleSelectPuzzle(p.id)}
                className={`px-2.5 py-1 rounded text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-blue-600 text-white"
                    : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-blue-500"
                }`}
              >
                {p.date === "2026-10-03" ? "Today's Puzzle" : p.date} {isSolved && "✓"}
              </button>
            );
          })}
        </div>

        {/* Puzzle Content */}
        <div className="p-4 space-y-4 text-xs">
          {/* Category Pill */}
          <div className="flex items-center gap-2">
            <span
              className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded border ${
                categoryLabels[puzzle.category]?.color
              }`}
            >
              {categoryLabels[puzzle.category]?.label}
            </span>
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
              Select Your Answer:
            </label>
            {puzzle.options.map((opt, idx) => {
              const isSelected = selectedOption === opt;
              const isCorrectOpt = opt === puzzle.correctAnswer;
              const showResult = feedback !== "none";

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
                    if (feedback === "none" && !isAlreadySolved) {
                      setSelectedOption(opt);
                    }
                  }}
                  className={`p-3 rounded border text-xs cursor-pointer transition-colors flex items-start gap-2.5 ${optClass}`}
                >
                  <span className="font-mono font-bold text-gray-400 mt-0.5">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span className="flex-1 leading-normal">{opt}</span>
                </div>
              );
            })}
          </div>

          {/* Feedback & Explanation Box */}
          {feedback === "correct" && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded space-y-1.5 text-xs text-emerald-900 dark:text-emerald-300">
              <div className="font-bold flex items-center gap-1.5 text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{apiFeedback || `Correct Answer! You earned +${puzzle.xpReward} XP!`}</span>
              </div>
              <p className="text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-400">
                <strong>Explanation:</strong> {puzzle.explanation}
              </p>
            </div>
          )}

          {feedback === "incorrect" && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 rounded space-y-1 text-xs text-red-900 dark:text-red-300">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-red-600" />
                <span>Incorrect Answer</span>
              </div>
              <p className="text-[11px]">
                {apiFeedback || "Review the code or asymptotic calculation carefully and try again."}
              </p>
            </div>
          )}

          {/* Already Solved State */}
          {isAlreadySolved && feedback === "none" && (
            <div className="p-3 bg-gray-50 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700 rounded text-xs text-gray-700 dark:text-gray-300 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-green-600 stroke-[3]" />
                <span>You have already solved this puzzle and claimed your XP.</span>
              </div>
              <span className="font-mono text-gray-500 text-[11px]">Solved</span>
            </div>
          )}

          {/* Submit Action */}
          <div className="pt-2 flex items-center justify-between">
            <span className="text-[11px] text-gray-500">
              Rules: Solved once per trainee • Refreshes daily at 12:00 AM Cairo Time.
            </span>

            <button
              onClick={handleSubmitAnswer}
              disabled={!selectedOption || isAlreadySolved || feedback === "correct" || isSubmitting}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>{isSubmitting ? "Verifying..." : "Submit Answer »"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
