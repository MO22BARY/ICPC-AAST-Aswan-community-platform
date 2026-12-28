// src/components/dashboard/AdminDailyPuzzleManager.tsx
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ChevronUp, Edit2, Plus, Sparkles, Trash2 } from "lucide-react";
import { MasterDailyPuzzle, PUZZLE_CATEGORY_LABELS } from "@/lib/master-plan-data";
import { usePuzzleSchedule, type PuzzleDay } from "@/lib/daily-puzzle-store";
import { apiErrorMessage } from "@/lib/api-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { LoadFailed } from "@/components/feedback/load-failed";
import { Spinner } from "@/components/feedback/spinner";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { RowAction, SettingsList, SettingsPanel, SettingsRow } from "@/components/layout/settings-list";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";

const weekday = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function dayName(date: string, index: number): string {
  const name = weekday.format(new Date(`${date}T12:00:00Z`));
  if (index === 0) return `Today, ${name}`;
  return index === 1 ? `Tomorrow, ${name}` : name;
}

/** The coming week of puzzles: each day opens by itself at lab midnight. */
export function AdminDailyPuzzleManager() {
  const router = useRouter();
  const { days, failed, refetch } = usePuzzleSchedule();
  const [editing, setEditing] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const names = new Map(days?.map((day, index) => [day.date, dayName(day.date, index)]));
  const written = days?.filter((day) => day.puzzle).length ?? 0;
  const edited = days?.find((day) => day.date === editing);

  const remove = async (day: PuzzleDay) => {
    const sure = await confirmAction({
      title: `Remove the puzzle of ${names.get(day.date)}?`,
      body: "Nobody has seen it yet. Its text is gone for good.",
      action: "Remove",
    });
    if (!sure) return;
    setBusy(day.date);
    try {
      const res = await fetch(`/api/puzzle?date=${day.date}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      setFeedback(
        res.ok
          ? { text: "Puzzle removed.", ok: true }
          : { text: apiErrorMessage(data, "The puzzle could not be removed."), ok: false }
      );
      refetch();
    } catch {
      setFeedback({ text: "Network error. The puzzle was not removed.", ok: false });
    } finally {
      setBusy(null);
    }
  };

  return (
    <SettingsPanel>
      <SectionHeader
        icon={Sparkles}
        title="Daily puzzle"
        subtitle={
          days
            ? `${written} of the next ${days.length} days ${written === 1 ? "has" : "have"} a puzzle. Each opens at midnight, Cairo time.`
            : "The question trainees answer each day for XP."
        }
      />

      {feedback && (
        <Toast variant={feedback.ok ? "success" : "error"} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Toast>
      )}

      {edited ? (
        <PuzzleEditor
          key={edited.date}
          day={edited}
          name={names.get(edited.date)!}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setFeedback({
              text:
                edited.date === days?.[0].date
                  ? "Today's puzzle saved. Trainees see it now."
                  : `Puzzle saved for ${names.get(edited.date)}.`,
              ok: true,
            });
            refetch();
            router.refresh();
          }}
        />
      ) : !days ? (
        failed ? (
          <LoadFailed what="The puzzles" onRetry={refetch} />
        ) : (
          <Spinner label="Loading the puzzles..." />
        )
      ) : (
        <SettingsList>
          {days.map((day, index) => {
            const { date, puzzle } = day;
            const isOpen = opened === date;
            return (
              <SettingsRow
                key={date}
                title={names.get(date)}
                badges={puzzle ? <StatusPill color="emerald">+{puzzle.xpReward} XP</StatusPill> : undefined}
                meta={
                  puzzle ? (
                    <bdi className="min-w-0 break-words">{puzzle.title}</bdi>
                  ) : index === 0 ? (
                    <span className="font-semibold text-amber-700 dark:text-amber-400">
                      No puzzle. Trainees see an empty page today.
                    </span>
                  ) : (
                    "No puzzle yet"
                  )
                }
                actions={
                  puzzle ? (
                    <>
                      <RowAction icon={Edit2} label="Edit puzzle" onClick={() => setEditing(date)} />
                      {index > 0 && (
                        <RowAction
                          icon={Trash2}
                          label="Remove puzzle"
                          tone="danger"
                          busy={busy === date}
                          onClick={() => remove(day)}
                        />
                      )}
                      <RowAction
                        icon={isOpen ? ChevronUp : ChevronDown}
                        label={isOpen ? "Hide puzzle" : "Show puzzle"}
                        expanded={isOpen}
                        onClick={() => setOpened(isOpen ? null : date)}
                      />
                    </>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant={index === 0 ? "primaryBlue" : "outline"}
                      onClick={() => setEditing(date)}
                      aria-label={`Write the puzzle of ${names.get(date)}`}
                      className="mt-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Write
                    </Button>
                  )
                }
              >
                {puzzle && isOpen && <PuzzlePreview puzzle={puzzle} />}
              </SettingsRow>
            );
          })}
        </SettingsList>
      )}
    </SettingsPanel>
  );
}

function PuzzleEditor({
  day,
  name,
  onClose,
  onSaved,
}: {
  day: PuzzleDay;
  name: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { puzzle } = day;
  const [title, setTitle] = useState(puzzle?.title ?? "");
  const [category, setCategory] = useState<MasterDailyPuzzle["category"]>(puzzle?.category ?? "BUG_HUNT");
  const [question, setQuestion] = useState(puzzle?.question ?? "");
  const [codeSnippet, setCodeSnippet] = useState(puzzle?.codeSnippet ?? "");
  const [options, setOptions] = useState<string[]>(puzzle?.options ?? ["", "", "", ""]);
  // The place of the right answer and not its text: while an option is being typed it can read
  // the same as another one, and the answer key must not move because of that.
  const [correctIndex, setCorrectIndex] = useState(puzzle ? puzzle.options.indexOf(puzzle.correctAnswer) : -1);
  const [explanation, setExplanation] = useState(puzzle?.explanation ?? "");
  const [xpReward, setXpReward] = useState(puzzle?.xpReward ?? 15);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSavePuzzle = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setError(null);
    const cleanedOptions = options.map((option) => option.trim()).filter(Boolean);
    if (!title.trim() || !question.trim() || cleanedOptions.length < 2) {
      setError("Add a title, question, and at least two answer options.");
      return;
    }
    const correctAnswer = options[correctIndex]?.trim();
    if (!correctAnswer) {
      setError("Select one of the answer options as the correct answer.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/puzzle", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: day.date,
          title: title.trim(),
          category,
          question: question.trim(),
          codeSnippet: codeSnippet.trim() || undefined,
          options: cleanedOptions,
          correctAnswer,
          explanation: explanation.trim(),
          xpReward: Number(xpReward) || 15,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(apiErrorMessage(data, "The puzzle could not be saved."));
        return;
      }
      onSaved();
    } catch {
      setError("Network error. The puzzle was not saved.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleOptionChange = (idx: number, val: string) => {
    setOptions(options.map((option, i) => (i === idx ? val : option)));
  };

  return (
    <EditorPanel title={`${puzzle ? "Edit puzzle" : "New puzzle"}: ${name}`} onClose={onClose}>
      {error && (
        <Toast variant="error" onDismiss={() => setError(null)}>
          {error}
        </Toast>
      )}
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

        <EditorActions onCancel={onClose} submitLabel="Save puzzle" busy={isSaving} />
      </Form>
    </EditorPanel>
  );
}

function PuzzlePreview({ puzzle }: { puzzle: MasterDailyPuzzle }) {
  return (
    <div className="mt-3 space-y-4">
      <StatusPill color="sky">{PUZZLE_CATEGORY_LABELS[puzzle.category]}</StatusPill>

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
              <span className="font-mono font-bold">{String.fromCharCode(65 + idx)}</span>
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
  );
}
