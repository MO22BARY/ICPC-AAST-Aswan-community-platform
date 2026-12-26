// src/components/dashboard/AdminDailyPuzzleManager.tsx
"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  MasterDailyPuzzle,
  PUZZLE_CATEGORY_LABELS,
} from "@/lib/master-plan-data";
import { useDailyPuzzle } from "@/lib/daily-puzzle-store";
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
import { Toast } from "@/components/feedback/toast";
import { EmptyState } from "@/components/feedback/empty-state";
import { LoadFailed } from "@/components/feedback/load-failed";
import { Spinner } from "@/components/feedback/spinner";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { SettingsPanel } from "@/components/layout/settings-list";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";

export function AdminDailyPuzzleManager() {
  const router = useRouter();
  const { puzzle, failed, refetch, savePuzzle } = useDailyPuzzle();
  const [isEditing, setIsEditing] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
  };

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MasterDailyPuzzle["category"]>("BUG_HUNT");
  const [question, setQuestion] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  // The place of the right answer and not its text: while an option is being typed it can read
  // the same as another one, and the answer key must not move because of that.
  const [correctIndex, setCorrectIndex] = useState(-1);
  const [explanation, setExplanation] = useState("");
  const [xpReward, setXpReward] = useState(15);

  useEffect(() => {
    if (!isEditing && puzzle) {
      setTitle(puzzle.title);
      setCategory(puzzle.category);
      setQuestion(puzzle.question);
      setCodeSnippet(puzzle.codeSnippet || "");
      setOptions(puzzle.options);
      setCorrectIndex(puzzle.options.indexOf(puzzle.correctAnswer));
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
      setCorrectIndex(-1);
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
    const correctAnswer = options[correctIndex]?.trim();
    if (!correctAnswer) {
      showFeedback("Select one of the answer options as the correct answer.", false);
      return;
    }

    const updatedPuzzle: Omit<MasterDailyPuzzle, "id" | "date"> = {
      title: title.trim(),
      category,
      question: question.trim(),
      codeSnippet: codeSnippet.trim() || undefined,
      options: cleanedOptions,
      correctAnswer,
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
    setOptions(options.map((option, i) => (i === idx ? val : option)));
  };

  return (
    <SettingsPanel>
      <SectionHeader
        icon={Sparkles}
        title="Daily puzzle"
        subtitle="The question trainees answer today for XP."
        actions={
          // Saving replaces today's puzzle, so the editor waits until it is known whether there is one.
          !isEditing && puzzle !== undefined && (
            <Button variant="primaryBlue" size="sm" onClick={handleOpenEdit}>
              <Edit2 className="h-3.5 w-3.5" />
              {puzzle ? "Edit puzzle" : "Publish puzzle"}
            </Button>
          )
        }
      />

      {feedback && (
        <Toast
          variant={feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Toast>
      )}

      {!puzzle &&
        !isEditing &&
        (failed ? (
          <LoadFailed what="Today's puzzle" onRetry={refetch} />
        ) : puzzle === undefined ? (
          <Spinner label="Loading today's puzzle..." />
        ) : (
          <EmptyState icon={HelpCircle} title="No puzzle published for today" />
        ))}

      {isEditing ? (
        <EditorPanel
          title={puzzle ? "Edit puzzle" : "New puzzle"}
          onClose={() => setIsEditing(false)}
        >
          <Form onSubmit={handleSavePuzzle} className="space-y-3 text-xs">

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
                    {Object.entries(PUZZLE_CATEGORY_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <FormField label="Question">
              <Textarea
                required
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="State the problem clearly..."
              />
            </FormField>

            <FormField label="Code (optional)">
              <Textarea
                rows={4}
                value={codeSnippet}
                onChange={(e) => setCodeSnippet(e.target.value)}
                placeholder="int low = 0, high = 2e9; ..."
                className="bg-gray-50 font-mono text-[11px] dark:bg-zinc-950"
              />
            </FormField>

            <FormField
              label="Options"
              labelClassName="font-bold"
              className="space-y-2"
            >
              {options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isChosen = idx === correctIndex;
                return (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-5 font-mono font-bold text-gray-500 dark:text-gray-400">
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
                    onClick={() => setCorrectIndex(idx)}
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
                      <span>Set correct</span>
                    )}
                  </Button>
                </div>
                );
              })}
            </FormField>

            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <FormField label="XP">
                <Input
                  type="number"
                  min={10}
                  max={20}
                  value={xpReward}
                  onChange={(e) => setXpReward(Number(e.target.value))}
                  className="font-mono"
                />
              </FormField>

              <FormField label="Explanation (shown after answering)">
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
              submitLabel="Save puzzle"
              busy={isSaving}
            />
          </Form>
        </EditorPanel>
      ) : (
        puzzle && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 dir="auto" className="text-sm font-bold text-gray-900 dark:text-gray-100">
                {puzzle.title}
              </h3>
              <StatusPill color="sky">{PUZZLE_CATEGORY_LABELS[puzzle.category]}</StatusPill>
              <StatusPill color="emerald">+{puzzle.xpReward} XP</StatusPill>
            </div>

            <p dir="auto" className="whitespace-pre-line text-sm leading-relaxed text-gray-800 dark:text-gray-200">
              {puzzle.question}
            </p>

            {puzzle.codeSnippet && (
              <pre className="overflow-x-auto rounded-xl bg-gray-500/10 p-3 font-mono text-xs text-gray-900 dark:bg-black/30 dark:text-gray-100">
                {puzzle.codeSnippet}
              </pre>
            )}

            <ul className="space-y-1">
              {puzzle.options.map((opt, idx) => {
                const isCorrect = opt === puzzle.correctAnswer;
                return (
                  <li
                    key={idx}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs ${
                      isCorrect
                        ? "bg-emerald-500/15 font-bold text-emerald-900 dark:text-emerald-200"
                        : "text-gray-700 dark:text-gray-300"
                    }`}
                  >
                    <span className="font-mono font-bold opacity-70">{String.fromCharCode(65 + idx)}</span>
                    <span dir="auto" className="min-w-0 flex-1 break-words">{opt}</span>
                    {isCorrect && (
                      <>
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="sr-only">Correct answer</span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>

            <p dir="auto" className="whitespace-pre-line text-xs leading-relaxed text-gray-600 dark:text-gray-400">
              <strong className="text-gray-800 dark:text-gray-200">Explanation:</strong> {puzzle.explanation}
            </p>
          </div>
        )
      )}
    </SettingsPanel>
  );
}
