// src/components/duels/DuelMatchCard.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, Lock, Swords, Trophy, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { displayNameClass } from "@/lib/community-title";
import { DUEL_RULES } from "@/lib/duel-rules";
import type { DuelView } from "@/lib/duel-store";
import { cn } from "@/lib/utils";
import { clock, DuelCard, duelFacts, problemLetter, runningClock, VerdictCell } from "./duel-card";
import { DuelRankBadge } from "./DuelRankBadge";

/** The API's view after its trip through JSON. */
type Json<T> = T extends Date ? string : T extends object ? { [K in keyof T]: Json<T[K]> } : T;
export type DuelCardData = Json<DuelView>;

/** The rating a finished duel moved, beside the player it moved. */
export function DuelDelta({ value }: { value: number | null | undefined }) {
  if (typeof value !== "number") return null;
  return (
    <span
      className={cn(
        "font-mono text-[11px] font-bold tabular-nums",
        value > 0
          ? "text-emerald-700 dark:text-emerald-400"
          : value < 0
            ? "text-rose-700 dark:text-rose-400"
            : "text-gray-500 dark:text-gray-400",
      )}
    >
      {value > 0 ? `+${value}` : value}
    </span>
  );
}

/** A finished duel as one of its two players sees it. */
export interface DuelResultView {
  viewerId: string;
  /** What the XP ledger paid the viewer; null when it paid nothing. */
  xp: number | null;
  rematching: boolean;
  /** Missing when the same duel would not be fair twice. */
  onRematch?: () => void;
  onClose: () => void;
}

const LETTER =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200/90 bg-gray-50 font-mono text-sm font-bold text-gray-800 dark:border-zinc-700/80 dark:bg-zinc-800/80 dark:text-zinc-100";

interface DuelMatchCardProps {
  duel: DuelCardData;
  nowMs: number;
  isParticipant?: boolean;
  isSyncing?: boolean;
  isCancelling?: boolean;
  onSync?: (duelId: string) => void;
  onCancel?: (duelId: string, forfeit: boolean) => void;
  result?: DuelResultView;
}

export function DuelMatchCard({
  duel,
  nowMs,
  isParticipant = false,
  isSyncing = false,
  isCancelling = false,
  onSync,
  onCancel,
  result,
}: DuelMatchCardProps) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const isWaiting = duel.status === "WAITING";
  const isActive = duel.status === "ACTIVE";
  const { left, note } = runningClock(duel, nowMs, isParticipant);
  const outcome = !duel.winnerId ? "draw" : duel.winnerId === result?.viewerId ? "won" : "lost";
  const ending = result ? duel.ending : null;
  const endingLabel =
    ending === "forfeit"
      ? outcome === "won"
        ? "Your opponent gave up"
        : "You gave up"
      : ending === "time"
        ? "Time ran out"
        : ending === "points" && outcome !== "draw" && duel.problems.some((p) => p.cells.some((c) => c?.minute === null))
          ? "The lead could not be caught"
          : null;

  const challengerLabel = duel.challenger.cfHandle || duel.challenger.username;
  const opponentLabel = duel.opponent
    ? duel.opponent.cfHandle || duel.opponent.username
    : "Waiting…";

  return (
    <DuelCard
      state={isActive ? "live" : isWaiting ? "waiting" : "done"}
      chips={[
        duel.opponentId ? "Friend duel" : "Open lobby",
        DUEL_RULES[duel.mode].label,
        ...(duel.rated ? [] : ["Unrated"]),
      ]}
      aside={
        <>
          <span className="font-mono text-xs font-semibold tracking-wide text-gray-500 dark:text-zinc-400">
            {isWaiting
              ? duelFacts(duel)
              : duel.ownList
                ? "Host's own list"
                : `★ ${duel.ratingMin}–${duel.ratingMax}`}
          </span>
          {isParticipant &&
            (isWaiting || isActive) &&
            onCancel &&
            (isActive && !confirmCancel ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isCancelling}
                onClick={() => setConfirmCancel(true)}
                className="h-7 gap-1 px-2.5 text-[11px] text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
              >
                <X className="h-3 w-3" />
                Give up
              </Button>
            ) : (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isCancelling}
                  onClick={() => {
                    setConfirmCancel(false);
                    onCancel(duel.id, isActive);
                  }}
                  className="h-7 gap-1 border-rose-300 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  {isCancelling ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <X className="h-3 w-3" />
                  )}
                  {isActive ? "Give up and lose" : "Cancel"}
                </Button>
                {isActive && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isCancelling}
                    onClick={() => setConfirmCancel(false)}
                    className="h-7 px-2 text-[11px] text-gray-500 dark:text-zinc-400 dark:hover:text-accent-foreground"
                  >
                    Keep playing
                  </Button>
                )}
              </div>
            ))}
        </>
      }
      footer={
        result ? (
          <>
            <span>Also saved in History</span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={result.onClose}
                className="h-8 px-3 text-xs font-bold"
              >
                Close
              </Button>
              {result.onRematch && (
                <Button
                  type="button"
                  variant="primaryBlue"
                  size="sm"
                  disabled={result.rematching}
                  onClick={result.onRematch}
                  className="h-8 gap-1.5 px-3 text-xs font-bold"
                >
                  {result.rematching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Swords className="h-3.5 w-3.5" />
                  )}
                  Rematch
                </Button>
              )}
            </div>
          </>
        ) : (
          <>
            <span>Submissions go to Codeforces</span>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px]">verdicts come by themselves</span>
              {isParticipant && isActive && onSync && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSyncing}
                  onClick={() => onSync(duel.id)}
                  className="h-7 gap-1 px-2.5 text-[11px] font-bold"
                >
                  {isSyncing ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Zap className="h-3 w-3 text-sky-600 dark:text-cyan-300" />
                  )}
                  Check now
                </Button>
              )}
            </div>
          </>
        )
      }
    >
      <div className="grid grid-cols-2 items-center gap-3 sm:grid-cols-[1fr_auto_1fr] sm:gap-6">
        {/* Challenger */}
        <div className="min-w-0">
          <Link
            href={`/profile/${encodeURIComponent(duel.challenger.username)}`}
            className={cn(
              "cf-nav-tab block truncate font-mono text-base font-extrabold hover:underline sm:text-xl",
              displayNameClass(
                duel.challenger.username,
                duel.challenger.cfRating,
                duel.challenger.titleColor,
              ),
            )}
          >
            {challengerLabel}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {typeof duel.challenger.cfRating === "number" && (
              <span className="font-mono text-xs text-gray-500 dark:text-zinc-400">
                CF {duel.challenger.cfRating}
              </span>
            )}
            {typeof duel.challenger.duelRating === "number" && (
              <DuelRankBadge rating={duel.challenger.duelRating} />
            )}
            <DuelDelta value={duel.challengerDelta} />
          </div>
        </div>

        {/* Center Countdown + Solved Counter; its own row on phones, where the rank badges need the width */}
        <div className="order-first col-span-2 text-center sm:order-none sm:col-span-1">
          {result ? (
            <h2
              className={cn(
                "flex items-center justify-center gap-2 text-3xl font-extrabold tracking-tight sm:text-4xl",
                outcome === "won"
                  ? "text-emerald-700 dark:text-emerald-400"
                  : outcome === "lost"
                    ? "text-rose-700 dark:text-rose-400"
                    : "text-gray-800 dark:text-gray-100",
              )}
            >
              {outcome === "won" && (
                <Trophy className="h-7 w-7 text-amber-500 sm:h-8 sm:w-8" aria-hidden="true" />
              )}
              {outcome === "won" ? "You won" : outcome === "lost" ? "You lost" : "Draw"}
            </h2>
          ) : (
            <div className="font-mono text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50 sm:text-4xl">
              {clock(isActive ? left : (duel.minutesPerProblem ?? duel.durationMinutes) * 60_000)}
            </div>
          )}
          <p className="mt-1 font-mono text-xs font-semibold text-gray-500 dark:text-zinc-400">
            <span className="text-gray-900 dark:text-gray-100">{duel.solved[0]}</span>
            {" : "}
            <span className="text-gray-900 dark:text-gray-100">{duel.solved[1]}</span>
            {" solved"}
            {(duel.penalty ? duel.penalty[0] + duel.penalty[1] > 0 : duel.problems.length > 1) && (
              <span className="ml-1.5 text-[11px] text-gray-500 dark:text-zinc-400">
                (
                {duel.penalty
                  ? `${duel.penalty[0]}′–${duel.penalty[1]}′ penalty`
                  : `${duel.challengerScore}–${duel.opponentScore} pts`}
                )
              </span>
            )}
          </p>
          {isActive && note && (
            <p className="mt-1.5 text-xs font-medium text-gray-600 dark:text-zinc-300">{note}</p>
          )}
          {result && (endingLabel || result.xp) && (
            <p className="mt-1.5 text-xs font-medium text-gray-600 dark:text-zinc-300">
              {endingLabel}
              {endingLabel && result.xp ? " · " : ""}
              {result.xp ? (
                <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                  +{result.xp} XP
                </span>
              ) : null}
            </p>
          )}
        </div>

        {/* Opponent */}
        <div className="min-w-0 text-right">
          {duel.opponent ? (
            <>
              <Link
                href={`/profile/${encodeURIComponent(duel.opponent.username)}`}
                className={cn(
                  "cf-nav-tab block truncate font-mono text-base font-extrabold hover:underline sm:text-xl",
                  displayNameClass(
                    duel.opponent.username,
                    duel.opponent.cfRating,
                    duel.opponent.titleColor,
                  ),
                )}
              >
                {opponentLabel}
              </Link>
              <div className="mt-1 flex flex-wrap items-center justify-end gap-1.5">
                <DuelDelta value={duel.opponentDelta} />
                {typeof duel.opponent.duelRating === "number" && (
                  <DuelRankBadge rating={duel.opponent.duelRating} />
                )}
                {typeof duel.opponent.cfRating === "number" && (
                  <span className="font-mono text-xs text-gray-500 dark:text-zinc-400">
                    CF {duel.opponent.cfRating}
                  </span>
                )}
              </div>
            </>
          ) : (
            <p className="font-mono text-sm font-semibold italic text-gray-500 dark:text-zinc-400">
              Open slot…
            </p>
          )}
        </div>
      </div>

      {/* ICPC Problem Scoreboard Grid */}
      {duel.problems.length > 0 && (
        <div className="mt-6">
          <div className="grid grid-cols-[1fr_72px_72px] items-center gap-2 pb-2 text-[11px] font-medium text-gray-500 dark:text-zinc-400 sm:grid-cols-[1fr_92px_92px] sm:gap-3">
            <span className="pl-12">Problem</span>
            <span className="truncate text-center font-mono">{challengerLabel}</span>
            <span className="truncate text-center font-mono">{opponentLabel}</span>
          </div>

          <div className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-zinc-800/80 dark:border-zinc-800/80">
            {duel.problems.map((prob) => (
              <div
                key={prob.id}
                className="grid grid-cols-[1fr_72px_72px] items-center gap-2 py-2.5 sm:grid-cols-[1fr_92px_92px] sm:gap-3"
              >
                {prob.open ? (
                  <a
                    href={prob.problemUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cf-nav-tab group flex min-w-0 items-center gap-3"
                  >
                    <span
                      className={cn(
                        LETTER,
                        "transition-colors group-hover:border-sky-300 group-hover:bg-sky-50 group-hover:text-sky-700 dark:group-hover:border-cyan-400/50 dark:group-hover:bg-cyan-950/50 dark:group-hover:text-cyan-200",
                      )}
                    >
                      {problemLetter(prob.order)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-gray-900 group-hover:text-sky-700 dark:text-gray-100 dark:group-hover:text-cyan-300">
                          {prob.name}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-gray-500 opacity-0 transition-opacity group-hover:opacity-100 dark:text-zinc-500" />
                      </div>
                      <p className="font-mono text-xs text-gray-500 dark:text-zinc-400">
                        {prob.rating ?? prob.problemId}
                        {!duel.penalty && duel.problems.length > 1 && (
                          <span className="ml-1.5 text-[11px] text-gray-500 dark:text-zinc-400">
                            · {prob.points} pts
                          </span>
                        )}
                        {prob.forId && (
                          <span className="ml-1.5 text-[11px]">
                            · for{" "}
                            {prob.forId === duel.challengerId ? challengerLabel : opponentLabel}
                          </span>
                        )}
                      </p>
                    </div>
                  </a>
                ) : (
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={LETTER}>
                      <Lock
                        className="h-4 w-4 text-gray-400 dark:text-zinc-500"
                        aria-hidden="true"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-500 dark:text-zinc-400">
                        Not open yet
                      </p>
                      <p className="font-mono text-xs text-gray-500 dark:text-zinc-400">
                        {prob.points} pts
                      </p>
                    </div>
                  </div>
                )}
                <VerdictCell cell={prob.cells[0]} />
                <VerdictCell cell={prob.cells[1]} />
              </div>
            ))}
          </div>
        </div>
      )}
    </DuelCard>
  );
}
