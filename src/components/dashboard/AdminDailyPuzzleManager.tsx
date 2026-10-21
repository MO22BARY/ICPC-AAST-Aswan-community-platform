// src/components/dashboard/AdminDailyPuzzleManager.tsx
"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  MasterDailyPuzzle,
} from "@/lib/master-plan-data";
import {
  useRealtimeDailyPuzzle,
} from "@/lib/daily-puzzle-store";
import {
  Sparkles,
  Edit2,
  Check,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { Spinner } from "@/components/feedback/spinner";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";

export function AdminDailyPuzzleManager() {
  const router = useRouter();
  const { puzzle, isRealtimeSyncing, savePuzzle } = useRealtimeDailyPuzzle();
  const [isEditing, setIsEditing] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
    if (ok) setTimeout(() => setFeedback(null), 4000);
  };

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MasterDailyPuzzle["category"]>("BUG_HUNT");
  const [question, setQuestion] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [explanation, setExplanation] = useState("");
  const [xpReward, setXpReward] = useState(15);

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

  // With a puzzle saved the effect above already holds the form values, so
  // opening the editor only has to seed the blank-new-puzzle case.
  const handleOpenEdit = () => {
    if (!puzzle) {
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

  const handleSavePuzzle = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFeedback(null);
    const cleanedOptions = options.map((option) => option.trim()).filter(Boolean);
    if (!title.trim() || !question.trim() || cleanedOptions.length < 2) {
      showFeedback("Add a title, question, and at least two answer options.", false);
      return;
    }
    if (!correctAnswer.trim() || !cleanedOptions.includes(correctAnswer.trim())) {
      showFeedback("Select one of the answer options as the correct answer.", false);
      return;
    }

    const updatedPuzzle: Omit<MasterDailyPuzzle, "id" | "date"> = {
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
      setIsSaving(true);
      await savePuzzle(updatedPuzzle);
      router.refresh();
      setIsEditing(false);
      showFeedback("Today's puzzle saved. Trainees see the new challenge now.");
    } catch (error) {
      showFeedback(error instanceof Error ? error.message : "Failed to save today's puzzle.", false);
    } finally {
      setIsSaving(false);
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
      <SectionHeader
        className="flex-col items-start gap-2 border-b border-gray-200 pb-3 sm:flex-row sm:items-center dark:border-zinc-800"
        title={
          <span className="flex flex-col gap-1">
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Daily Puzzle (لغز اليوم)
            </span>
            <span className="text-[11px] font-normal text-gray-500">
              Set the challenge trainees answer today to earn XP.
            </span>
          </span>
        }
        actions={
          !isEditing ? (
            <Button variant="primaryBlue" size="sm" onClick={handleOpenEdit}>
              <Edit2 className="h-3.5 w-3.5" />
              {puzzle ? "Edit Today's Puzzle" : "Publish Today's Puzzle"}
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
          )
        }
      />

      {feedback && (
        <AlertBanner
          variant={feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.text}
        </AlertBanner>
      )}

      {!puzzle &&
        (isRealtimeSyncing ? (
          <div className="rounded-md border border-gray-200 p-4 text-muted-foreground dark:border-zinc-800">
            <Spinner label="Loading today's puzzle..." />
          </div>
        ) : (
          <EmptyState
            icon={HelpCircle}
            title="No daily puzzle has been published yet."
            className="rounded-md border border-gray-200 dark:border-zinc-800"
          />
        ))}

      {isEditing ? (
        <EditorPanel
          title="Edit Today's Challenge Parameters"
          accent="amber"
          onClose={() => setIsEditing(false)}
        >
          <Form onSubmit={handleSavePuzzle} className="space-y-3 text-xs">
            <div className="flex items-center justify-end border-b border-gray-100 pb-1 dark:border-zinc-800">
              <span className="text-[10px] font-mono text-gray-400">
                {puzzle ? `Date: ${puzzle.date}` : "Date: Server today"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Puzzle Title">
                <Input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Bug Hunt: Integer Overflow in Binary Search"
                  className="font-bold"
                />
              </FormField>

              <FormField label="Category">
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as MasterDailyPuzzle["category"])}
                >
                  <SelectTrigger className="h-9 text-xs font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BUG_HUNT">Bug Hunt (رصد أخطاء الكود)</SelectItem>
                    <SelectItem value="TIME_COMPLEXITY">Time Complexity (حساب التعقيد)</SelectItem>
                    <SelectItem value="CODE_TRACING">Code Tracing (تتبع المخرجات)</SelectItem>
                    <SelectItem value="ALGORITHM_RIDDLE">Algorithm Riddle (فوازير خوارزمية)</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <FormField label="Question Statement">
              <Textarea
                required
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="State the problem clearly..."
              />
            </FormField>

            <FormField label="C++ Code Snippet (Optional)">
              <Textarea
                rows={4}
                value={codeSnippet}
                onChange={(e) => setCodeSnippet(e.target.value)}
                placeholder="int low = 0, high = 2e9; ..."
                className="bg-gray-50 font-mono text-[11px] dark:bg-zinc-950"
              />
            </FormField>

            <FormField
              label="Options (A, B, C, D):"
              labelClassName="font-bold"
              className="space-y-2 border-t border-gray-100 pt-1 dark:border-zinc-800"
            >
              {options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isChosen = correctAnswer === opt && opt.trim() !== "";
                return (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-5 font-mono font-bold text-gray-400">
                    {letter}.
                  </span>
                  <Input
                    type="text"
                    required
                    value={opt}
                    onChange={(e) => handleOptionChange(idx, e.target.value)}
                    placeholder={`Option ${letter}`}
                    aria-label={`Answer option ${letter}`}
                    className="h-8 flex-1 text-xs"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCorrectAnswer(opt)}
                    aria-pressed={isChosen}
                    aria-label={
                      isChosen
                        ? `Option ${letter} is the correct answer`
                        : `Set option ${letter} as the correct answer`
                    }
                    className={`h-auto rounded px-2 py-1 text-[10px] font-bold transition-colors ${
                      isChosen
                        ? "bg-emerald-600 text-white hover:bg-emerald-600 hover:text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-zinc-800 dark:text-gray-400 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                    }`}
                  >
                    {isChosen ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>Correct</span>
                      </>
                    ) : (
                      <span>Set Correct</span>
                    )}
                  </Button>
                </div>
                );
              })}
            </FormField>

            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <FormField label="XP Reward Amount">
                <Input
                  type="number"
                  min={10}
                  max={20}
                  value={xpReward}
                  onChange={(e) => setXpReward(Number(e.target.value))}
                  className="font-mono"
                />
              </FormField>

              <FormField label="Explanation (Shown after solving)">
                <Input
                  type="text"
                  required
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Explain the correct solution clearly..."
                />
              </FormField>
            </div>

            <EditorActions
              onCancel={() => setIsEditing(false)}
              submitLabel="Save Today's Puzzle"
              busy={isSaving}
              className="border-t border-gray-100 pt-2 dark:border-zinc-800"
            />
          </Form>
        </EditorPanel>
      ) : (
        puzzle && (
          <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <StatusPill color="sky">{puzzle.category}</StatusPill>
                <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  {puzzle.title}
                </h3>
              </div>

              <StatusPill color="emerald">+{puzzle.xpReward} XP</StatusPill>
            </div>

            <p className="text-xs leading-relaxed text-gray-800 dark:text-gray-200">
              {puzzle.question}
            </p>

            {puzzle.codeSnippet && (
              <pre className="overflow-x-auto rounded border border-gray-200 bg-gray-50 p-3 font-mono text-xs text-gray-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100">
                {puzzle.codeSnippet}
              </pre>
            )}

            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Options &amp; answer key
              </span>
              {puzzle.options.map((opt, idx) => {
                const isCorrect = opt === puzzle.correctAnswer;
                return (
                  <div
                    key={idx}
                    className={`flex items-center justify-between gap-2 rounded border p-2.5 text-xs ${
                      isCorrect
                        ? "border-emerald-300 bg-emerald-50/70 font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "border-gray-200 bg-gray-50/40 text-gray-700 dark:border-zinc-800 dark:bg-zinc-800/30 dark:text-gray-300"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-gray-400">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      <span>{opt}</span>
                    </div>

                    {isCorrect && (
                      <StatusPill
                        tone="solid"
                        color="emerald"
                        icon={<Check className="h-3 w-3" />}
                        className="shrink-0"
                      >
                        <span>Correct</span>
                      </StatusPill>
                    )}
                  </div>
                );
              })}
            </div>

            <AlertBanner variant="info">
              <strong>Explanation:</strong> {puzzle.explanation}
            </AlertBanner>
          </div>
        )
      )}
    </div>
  );
}
