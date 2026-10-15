// src/components/dashboard/AdminDailyPuzzleManager.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  MasterDailyPuzzle,
} from "@/lib/master-plan-data";
import {
  useRealtimeDailyPuzzle,
} from "@/lib/daily-puzzle-store";
import {
  Sparkles,
  CheckCircle2,
  Clock,
  Code2,
  Zap,
  Edit2,
  Check,
  BookOpen,
  HelpCircle,
  Eye,
  Radio,
} from "lucide-react";

export function AdminDailyPuzzleManager() {
  const router = useRouter();
  const { puzzle, isRealtimeSyncing, savePuzzle } = useRealtimeDailyPuzzle();
  const [isEditing, setIsEditing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Edit form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MasterDailyPuzzle["category"]>("BUG_HUNT");
  const [question, setQuestion] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [explanation, setExplanation] = useState("");
  const [xpReward, setXpReward] = useState(0);

  useEffect(() => {
    if (!isEditing && puzzle) {
      setTitle(puzzle.title);
      setCategory(puzzle.category);
      setQuestion(puzzle.question);
      setCodeSnippet(puzzle.codeSnippet || "");
      setOptions(puzzle.options);
      setCorrectAnswer(puzzle.correctAnswer);
      setExplanation(puzzle.explanation);
      setXpReward(puzzle.xpReward || 15);
    }
  }, [puzzle, isEditing]);

  const handleOpenEdit = () => {
    if (puzzle) {
      setTitle(puzzle.title);
      setCategory(puzzle.category);
      setQuestion(puzzle.question);
      setCodeSnippet(puzzle.codeSnippet || "");
      setOptions([...puzzle.options]);
      setCorrectAnswer(puzzle.correctAnswer);
      setExplanation(puzzle.explanation);
      setXpReward(puzzle.xpReward || 15);
    } else {
      setTitle("");
      setCategory("BUG_HUNT");
      setQuestion("");
      setCodeSnippet("");
      setOptions(["", "", "", ""]);
      setCorrectAnswer("");
      setExplanation("");
      setXpReward(15);
    }
    setIsEditing(true);
  };

  const handleSavePuzzle = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const cleanedOptions = options.map((option) => option.trim()).filter(Boolean);
    if (!title.trim() || !question.trim() || cleanedOptions.length < 2) {
      setFeedback("Add a title, question, and at least two answer options.");
      return;
    }
    if (!correctAnswer.trim() || !cleanedOptions.includes(correctAnswer.trim())) {
      setFeedback("Select one of the answer options as the correct answer.");
      return;
    }

    const updatedPuzzle: MasterDailyPuzzle = {
      id: puzzle?.id || "puz_today",
      date: puzzle?.date || "",
      title: title.trim(),
      category,
      question: question.trim(),
      codeSnippet: codeSnippet.trim() || undefined,
      options: cleanedOptions,
      correctAnswer: correctAnswer.trim(),
      explanation: explanation.trim(),
      xpReward: Number(xpReward) || 15,
    };

    try {
      await savePuzzle(updatedPuzzle);
      router.refresh();
      setIsEditing(false);
      setFeedback("Today's puzzle was saved. Trainees will see the updated challenge now.");
      setTimeout(() => setFeedback(null), 4000);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Failed to save today's puzzle.");
    }
  };

  const handleOptionChange = (idx: number, val: string) => {
    const next = [...options];
    const previousValue = next[idx];
    next[idx] = val;
    setOptions(next);
    if (correctAnswer === previousValue) {
      setCorrectAnswer(val);
    }
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1 border-b border-gray-200 dark:border-zinc-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
              Daily Puzzle Management (لغز اليوم)
            </h2>
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Configure today&apos;s daily challenge. Trainees can play and submit answers to earn +15 XP; admins configure and test it here.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isEditing ? (
            <button
              onClick={handleOpenEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>{puzzle ? "Edit Today&apos;s Puzzle" : "Publish Today&apos;s Puzzle"}</span>
            </button>
          ) : (
            <button
              onClick={() => setIsEditing(false)}
              className="px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-300"
            >
              Cancel
            </button>
          )}

        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {!puzzle && (
        <div className="rounded-md border border-gray-200 dark:border-zinc-800 p-4 text-muted-foreground">
          {isRealtimeSyncing ? "Loading today&apos;s puzzle..." : "No daily puzzle has been published yet."}
        </div>
      )}

      {/* Edit Form */}
      {isEditing ? (
        <form
          onSubmit={handleSavePuzzle}
          className="p-4 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-gray-200 dark:border-zinc-800">
            <span className="font-bold text-xs text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Edit Today&apos;s Challenge Parameters</span>
            </span>
            <span className="text-[10px] font-mono text-gray-400">
              {puzzle ? `Date: ${puzzle.date}` : "Date: Server today"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                Puzzle Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Bug Hunt: Integer Overflow in Binary Search"
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-medium"
              >
                <option value="BUG_HUNT">Bug Hunt (رصد أخطاء الكود)</option>
                <option value="TIME_COMPLEXITY">Time Complexity (حساب التعقيد)</option>
                <option value="CODE_TRACING">Code Tracing (تتبع المخرجات)</option>
                <option value="ALGORITHM_RIDDLE">Algorithm Riddle (فوازير خوارزمية)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-gray-700 dark:text-gray-300">
              Question Statement
            </label>
            <textarea
              required
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="State the problem clearly..."
              className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
            />
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-blue-600" />
              <span>C++ Code Snippet (Optional)</span>
            </label>
            <textarea
              rows={4}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="int low = 0, high = 2e9; ..."
              className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-950 font-mono text-[11px] text-gray-900 dark:text-gray-100"
            />
          </div>

          {/* Multiple choice options */}
          <div className="space-y-2 pt-1 border-t border-gray-100 dark:border-zinc-800">
            <label className="font-bold text-gray-700 dark:text-gray-300 block">
              Options (A, B, C, D):
            </label>
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="font-mono font-bold text-gray-400 w-5">
                  {String.fromCharCode(65 + idx)}.
                </span>
                <input
                  type="text"
                  required
                  value={opt}
                  onChange={(e) => handleOptionChange(idx, e.target.value)}
                  placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                  className="flex-1 px-2.5 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setCorrectAnswer(opt)}
                  className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                    correctAnswer === opt
                      ? "bg-emerald-600 text-white"
                      : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-400 hover:bg-emerald-50"
                  }`}
                >
                  {correctAnswer === opt ? "✓ Correct Answer" : "Set Correct"}
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                XP Reward Amount
              </label>
              <input
                type="number"
                min={10}
                max={25}
                value={xpReward}
                onChange={(e) => setXpReward(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                Explanation (Shown after solving)
              </label>
              <input
                type="text"
                required
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Explain the correct solution clearly..."
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-300 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer"
            >
              Save Today&apos;s Puzzle
            </button>
          </div>
        </form>
      ) : (
        /* Preview Card */
        puzzle ? <div className="rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs overflow-hidden space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-gray-100 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-900/60 font-mono text-[10px] font-bold">
                {puzzle.category}
              </span>
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">
                {puzzle.title}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 font-mono text-[11px] font-extrabold">
                +{puzzle.xpReward} XP Reward
              </span>
              <span className="text-[11px] font-mono text-gray-500">
                Target: Trainees only
              </span>
            </div>
          </div>

          <p className="text-gray-800 dark:text-gray-200 text-xs leading-relaxed">
            {puzzle.question}
          </p>

          {puzzle.codeSnippet && (
            <div className="p-3 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-950 font-mono text-xs overflow-x-auto text-gray-900 dark:text-gray-100">
              <pre className="whitespace-pre">{puzzle.codeSnippet}</pre>
            </div>
          )}

          {/* Options with Answer Highlight */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
              Options &amp; Answer Key:
            </span>
            {puzzle.options.map((opt, idx) => {
              const isCorrect = opt === puzzle.correctAnswer;
              return (
                <div
                  key={idx}
                  className={`p-2.5 rounded border text-xs flex items-center justify-between gap-2 ${
                    isCorrect
                      ? "bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-300 font-semibold"
                      : "bg-gray-50/40 dark:bg-zinc-800/30 border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-gray-400">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span>{opt}</span>
                  </div>

                  {isCorrect && (
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-mono text-[10px] font-bold shrink-0 flex items-center gap-1">
                      <Check className="w-3 h-3 stroke-[3]" />
                      <span>Correct Answer</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-3 rounded-md bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 text-xs text-blue-900 dark:text-sky-300">
            <strong>Explanation:</strong> {puzzle.explanation}
          </div>
        </div> : null
      )}
    </div>
  );
}
