// src/components/master-plan/PastPuzzles.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { Check } from "lucide-react";
import { StatusPill } from "@/components/data-display/status-pill";
import { LoadFailed } from "@/components/feedback/load-failed";
import { Button } from "@/components/ui/button";
import { PUZZLE_CATEGORY_LABELS, type MasterDailyPuzzle } from "@/lib/master-plan-data";
import { formatCairoDay } from "@/lib/profile-fields";
import { cn } from "@/lib/utils";

/** The puzzles of the days before, to try without XP. Nothing is drawn while there are none. */
export function PastPuzzles() {
  const [puzzles, setPuzzles] = useState<MasterDailyPuzzle[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (before?: string) => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/puzzle/archive${before ? `?before=${before}` : ""}`);
      if (!res.ok) throw new Error(String(res.status));
      const page = (await res.json()) as { puzzles: MasterDailyPuzzle[]; hasMore: boolean };
      setPuzzles((seen) => (before ? [...seen, ...page.puzzles] : page.puzzles));
      setHasMore(page.hasMore);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const last = puzzles.at(-1)?.date;
  if (puzzles.length === 0 && !failed) return null;

  return (
    <section className="overflow-hidden rounded border border-gray-300 bg-white dark:border-zinc-700 dark:bg-zinc-900">
      <h2 className="border-b border-gray-300 bg-gray-100 px-4 py-3 text-xs font-bold text-gray-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-100 sm:text-sm">
        Past puzzles <span className="font-normal text-gray-500 dark:text-gray-400">for practice, no XP</span>
      </h2>
      <ul className="divide-y divide-gray-200 dark:divide-zinc-800">
        {puzzles.map((puzzle) => (
          <li key={puzzle.id}>
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-xs hover:bg-gray-50 dark:hover:bg-zinc-800/50">
                <span className="shrink-0 font-mono text-gray-500 dark:text-gray-400">
                  {formatCairoDay(new Date(`${puzzle.date}T12:00:00Z`))}
                </span>
                <bdi className="min-w-0 break-words font-bold text-gray-900 dark:text-gray-100">{puzzle.title}</bdi>
                {puzzle.solvedByMe && <StatusPill color="emerald">Solved</StatusPill>}
              </summary>
              <PastPuzzle puzzle={puzzle} />
            </details>
          </li>
        ))}
      </ul>
      {failed && <LoadFailed what="The past puzzles" onRetry={() => load(last)} />}
      {hasMore && !failed && (
        <div className="border-t border-gray-200 p-3 dark:border-zinc-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            disabled={loading}
            onClick={() => load(last)}
          >
            {loading ? "Loading..." : "Show older puzzles"}
          </Button>
        </div>
      )}
    </section>
  );
}

function PastPuzzle({ puzzle }: { puzzle: MasterDailyPuzzle }) {
  const [picked, setPicked] = useState<string[]>([]);
  const found = picked.includes(puzzle.correctAnswer);

  return (
    <div className="space-y-3 px-4 pb-4 text-xs">
      <StatusPill color="neutral" className="rounded">
        {PUZZLE_CATEGORY_LABELS[puzzle.category]}
      </StatusPill>
      <p dir="auto" className="whitespace-pre-line break-words leading-relaxed text-gray-800 dark:text-gray-200">
        {puzzle.question}
      </p>
      {puzzle.codeSnippet && (
        <pre className="overflow-x-auto rounded border border-gray-300 bg-gray-50 p-3 font-mono text-gray-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-gray-100">
          {puzzle.codeSnippet}
        </pre>
      )}
      <div role="group" aria-label="Answers" className="space-y-2">
        {puzzle.options.map((option, index) => {
          const tried = picked.includes(option);
          const right = option === puzzle.correctAnswer;
          return (
            <button
              key={option}
              type="button"
              disabled={found || tried}
              onClick={() => setPicked([...picked, option])}
              className={cn(
                "flex w-full items-start gap-2.5 rounded border border-gray-300 p-3 text-left text-gray-800 transition-colors dark:border-zinc-700 dark:text-gray-200",
                !found && !tried && "hover:border-sky-500",
                tried && !right && "border-red-600 bg-red-50/60 text-red-900 dark:border-red-600 dark:bg-red-950/40 dark:text-red-300",
                tried &&
                  right &&
                  "border-emerald-600 bg-emerald-50/60 font-semibold text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"
              )}
            >
              <span className="font-mono font-bold">{String.fromCharCode(65 + index)}.</span>
              <span dir="auto" className="min-w-0 flex-1 break-words">
                {option}
              </span>
              {tried && right && <Check className="h-4 w-4 shrink-0" aria-label="Correct answer" />}
            </button>
          );
        })}
      </div>
      {found && (
        <p dir="auto" className="whitespace-pre-line leading-relaxed text-gray-700 dark:text-gray-300">
          <strong>Explanation:</strong> {puzzle.explanation}
        </p>
      )}
    </div>
  );
}
