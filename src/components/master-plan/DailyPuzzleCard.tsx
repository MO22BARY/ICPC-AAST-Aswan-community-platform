// src/components/master-plan/DailyPuzzleCard.tsx
"use client";

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  MasterDailyPuzzle,
  PUZZLE_CATEGORY_LABELS,
} from "@/lib/master-plan-data";
import { PastPuzzles } from "@/components/master-plan/PastPuzzles";
import { useDailyPuzzle } from "@/lib/daily-puzzle-store";
import { apiErrorMessage } from "@/lib/api-error";
import { getTimeUntilLabMidnight, labOffsetLabel } from "@/lib/server-time";
import { canManage } from "@/lib/roles";
import { cn } from "@/lib/utils";
import {
  Sparkles,
  Clock,
  Zap,
  Check,
  ShieldAlert,
  Settings,
  Snowflake,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill, type PillColor } from "@/components/data-display/status-pill";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { LoadFailed } from "@/components/feedback/load-failed";

const CATEGORY_COLORS: Record<MasterDailyPuzzle["category"], PillColor> = {
  BUG_HUNT: "red",
  TIME_COMPLEXITY: "sky",
  CODE_TRACING: "amber",
  ALGORITHM_RIDDLE: "teal",
};

const PANEL = "rounded-xl border border-gray-200 bg-white text-sm dark:border-zinc-800 dark:bg-zinc-900";

/** Counts down to the next lab midnight; the label follows DST like the clock does. */
function ResetCountdown() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="winter-puzzle-timer flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] text-gray-600 dark:text-gray-400">
      <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
      <span>{now ? `Resets in (${labOffsetLabel(now)}):` : "Resets in:"}</span>
      <strong className="text-gray-800 dark:text-gray-200">{now && getTimeUntilLabMidnight(now).formatted}</strong>
    </div>
  );
}

export function DailyPuzzleCard() {
  const { puzzle, failed, refetch } = useDailyPuzzle();

  if (puzzle === undefined) {
    return failed ? (
      <LoadFailed what="Today's puzzle" onRetry={refetch} className={PANEL} />
    ) : (
      <div className={cn(PANEL, "p-5 text-muted-foreground")}>Loading today&apos;s puzzle...</div>
    );
  }
  return (
    <div className="space-y-4">
      {puzzle ? (
        // Keyed by the puzzle: the next day's starts with nothing picked and nothing answered.
        <TodaysPuzzle key={puzzle.id} puzzle={puzzle} onEnded={refetch} />
      ) : (
        <EmptyState icon={Sparkles} title="No puzzle has been published for today yet." className={PANEL} />
      )}
      {/* Keyed by the day too: at midnight today's puzzle joins the list. */}
      <PastPuzzles key={puzzle?.date ?? "none"} />
    </div>
  );
}

function TodaysPuzzle({ puzzle, onEnded }: { puzzle: MasterDailyPuzzle; onEnded: () => void }) {
  const { data: session } = useSession();
  // Whoever runs the challenge gets the answer-key preview and never a solve —
  // the same rule the API applies when it decides to ship the answer.
  const previewAnswerKey = canManage(session?.user?.role, "puzzle");
  const optionsLabelId = useId();

  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<"none" | "correct" | "incorrect" | "failed">("none");
  const [apiFeedback, setApiFeedback] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The GET no longer ships the answer key to trainees; it is revealed by the
  // graded POST (or by GET once the user has already solved today's puzzle).
  const [reveal, setReveal] = useState<{ correctAnswer?: string; explanation?: string }>({});

  // What the right answer pays: half after a wrong one, also when it was given before a reload.
  const [xpNow, setXpNow] = useState(puzzle.xpNow ?? puzzle.xpReward);
  const halved = xpNow < puzzle.xpReward;

  const isAlreadySolved = Boolean(puzzle.solvedByMe);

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
        setReveal({ correctAnswer: data.correctAnswer, explanation: data.explanation });
        setApiFeedback(data.message || "Correct answer!");
      } else {
        // An error means the answer was never graded, so it must not read as a wrong one.
        setFeedback(res.ok ? "incorrect" : "failed");
        if (res.ok) setXpNow(data.xpNow ?? xpNow);
        setApiFeedback(res.ok ? data.message : apiErrorMessage(data, "Your answer could not be checked. Try again."));
        // 404: the day turned while this page was open, and today has a puzzle of its own.
        if (res.status === 404) onEnded();
      }
    } catch {
      setFeedback("failed");
      setApiFeedback("Couldn't verify your answer. Check your connection and try again!");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Challenge-staff Notice (Admin or Training visits this page) */}
      {previewAnswerKey && (
        <div className="p-3.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <span className="font-bold">Challenge staff preview:</span> Only trainees can play and submit answers to earn XP.
              You can configure and edit today&apos;s puzzle in Community Settings.
            </div>
          </div>

          <Button asChild size="sm" variant="outline" className="shrink-0 gap-1.5 text-xs font-bold">
            <Link href="/admin?tab=puzzle">
              <Settings className="w-3.5 h-3.5" />
              <span>Manage in Community Settings</span>
            </Link>
          </Button>
        </div>
      )}

      {/* Main Puzzle Card: ONLY PUZZLE FOR TODAY */}
      <div className="relative rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden">
        {/* Celebratory icy snowburst when solved */}
        {feedback === "correct" && (
          <div
            aria-hidden="true"
            className="winter-snowburst pointer-events-none absolute inset-x-0 top-10 z-20 flex justify-center overflow-visible"
          >
            {Array.from({ length: 14 }, (_, i) => {
              const angle = -165 + i * 12;
              const dist = 65 + (i % 3) * 32;
              const rad = (angle * Math.PI) / 180;
              const tx = Math.round(Math.cos(rad) * dist);
              const ty = Math.round(Math.sin(rad) * dist) - 10;
              return (
                <Snowflake
                  key={i}
                  className="winter-burst-flake absolute h-3.5 w-3.5 text-sky-400 dark:text-cyan-300"
                  style={
                    {
                      "--burst-x": `${tx}px`,
                      "--burst-y": `${ty}px`,
                      animationDelay: `${(i % 4) * 45}ms`,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>
        )}
        {/* Title Bar */}
        <div className="bg-gray-100 dark:bg-zinc-800 px-4 py-3 border-b border-gray-300 dark:border-zinc-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            <h2 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100">
              لغز اليوم — Today&apos;s Daily Challenge
            </h2>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            <ResetCountdown />

            <StatusPill
              tone="translucent"
              color={halved ? "amber" : "emerald"}
              className="rounded px-2 py-0.5 text-xs font-extrabold"
            >
              +{xpNow} XP
            </StatusPill>
          </div>
        </div>

        {/* Puzzle Content for Today */}
        <div className="p-4 space-y-4 text-xs">
          {/* Category Pill */}
          <div className="flex items-center gap-2">
            <StatusPill
              tone="translucent"
              color={CATEGORY_COLORS[puzzle.category]}
              className="rounded px-2 py-0.5"
            >
              {PUZZLE_CATEGORY_LABELS[puzzle.category]}
            </StatusPill>
            <h3 dir="auto" className="min-w-0 break-words font-bold text-sm text-gray-900 dark:text-gray-100">
              {puzzle.title}
            </h3>
          </div>

          {/* Question Text */}
          <p dir="auto" className="whitespace-pre-line break-words text-gray-800 dark:text-gray-200 text-xs sm:text-[13px] leading-relaxed">
            {puzzle.question}
          </p>

          {/* Code Snippet Box */}
          {puzzle.codeSnippet && (
            <div className="rounded border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-950 p-3 font-mono text-xs overflow-x-auto text-gray-900 dark:text-gray-100">
              <pre className="whitespace-pre">{puzzle.codeSnippet}</pre>
            </div>
          )}

          {/* Multiple Choice Options */}
          <div role="group" aria-labelledby={optionsLabelId} className="space-y-2 pt-1">
            <p
              id={optionsLabelId}
              className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider"
            >
              {previewAnswerKey ? "Options & Answer Key (Preview):" : "Select Your Answer:"}
            </p>
            {puzzle.options.map((opt, idx) => {
              const isSelected = selectedOption === opt;
              const isCorrectOpt = opt === (reveal.correctAnswer ?? puzzle.correctAnswer);
              const showResult = isAlreadySolved || feedback === "correct" || feedback === "incorrect" || (previewAnswerKey && isCorrectOpt);

              let optClass = "border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-sky-500";
              if (isSelected) {
                optClass = "border-sky-600 bg-sky-50/50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-300 font-semibold";
              }
              if (showResult && isCorrectOpt) {
                optClass = "border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 font-semibold";
              }
              if (showResult && isSelected && !isCorrectOpt) {
                optClass = "border-red-600 bg-red-50/60 dark:bg-red-950/40 text-red-900 dark:text-red-300";
              }

              const canPick = !previewAnswerKey && feedback !== "correct" && !isAlreadySolved && !isSubmitting;

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={!canPick}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (!canPick) return;
                    setSelectedOption(opt);
                    setFeedback("none");
                  }}
                  className={`w-full p-3 rounded border text-left text-xs ${
                    previewAnswerKey ? "cursor-default" : "cursor-pointer"
                  } transition-colors flex items-start gap-2.5 ${optClass}`}
                >
                  <span className="font-mono font-bold text-gray-500 dark:text-zinc-200 mt-0.5">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span dir="auto" className="min-w-0 flex-1 break-words leading-normal">{opt}</span>
                  {previewAnswerKey && isCorrectOpt && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-600 text-white shrink-0">
                      Correct Key
                    </span>
                  )}
                </button>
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
                {apiFeedback}
              </div>
              <p dir="auto" className="mt-1.5 whitespace-pre-line text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-400">
                <strong>Explanation:</strong> {reveal.explanation ?? puzzle.explanation}
              </p>
            </AlertBanner>
          )}

          {(feedback === "incorrect" || feedback === "failed") && (
            <AlertBanner
              variant="error"
              className="rounded font-sans text-red-900 dark:text-red-300"
            >
              <div className="font-bold">{feedback === "failed" ? "Answer not checked" : "Incorrect Answer"}</div>
              <p className="mt-1 text-[11px]">
                {apiFeedback || "Review the code or asymptotic calculation carefully and try again."}
              </p>
            </AlertBanner>
          )}

          {/* Already Solved State */}
          {isAlreadySolved && feedback === "none" && (
            <div className="p-3 bg-gray-50 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700 rounded text-xs text-gray-700 dark:text-gray-300 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600 stroke-[3]" />
                <span>You have already solved today&apos;s puzzle and claimed your XP.</span>
              </div>
              <span className="font-mono text-gray-500 dark:text-zinc-400 text-[11px]">Solved</span>
            </div>
          )}
          {isAlreadySolved && feedback === "none" && puzzle.explanation && (
            <p dir="auto" className="whitespace-pre-line text-xs leading-relaxed text-gray-600 dark:text-gray-300">
              <strong>Explanation:</strong> {puzzle.explanation}
            </p>
          )}

          {/* Explanation in Admin Preview */}
          {previewAnswerKey && (
            <div
              dir="auto"
              className="whitespace-pre-line p-3 bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 rounded text-xs text-sky-900 dark:text-sky-300"
            >
              <strong>Explanation:</strong> {puzzle.explanation}
            </div>
          )}

          {/* Submit Action */}
          <div className="pt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] text-gray-500 dark:text-zinc-400">
              {previewAnswerKey
                ? "Trainees answer it here • Staff edit it in Community Settings"
                : halved
                  ? "A wrong answer halved the XP. More of them change nothing."
                  : "A wrong answer halves the XP. A new puzzle opens at 12:00 AM Cairo time."}
            </span>

            {previewAnswerKey ? (
              <Button asChild variant="outline" className="gap-1.5 rounded px-4 py-2 text-xs font-bold">
                <Link href="/admin?tab=puzzle">
                  <Settings className="w-3.5 h-3.5" />
                  <span>Edit in Community Settings</span>
                </Link>
              </Button>
            ) : (
              <Button
                onClick={handleSubmitAnswer}
                disabled={!selectedOption || isAlreadySolved || feedback === "correct" || feedback === "incorrect" || isSubmitting}
                variant="primaryBlue"
                className="rounded px-5 py-2 font-bold text-xs cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>{isSubmitting ? "Verifying..." : "Submit Answer"}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
