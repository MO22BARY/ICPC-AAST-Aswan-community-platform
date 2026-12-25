// src/components/duels/DuelMatchCard.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, Swords, Trophy, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DUEL_MODE_CONFIG, duelEnding, type DuelModeKey } from "@/lib/duels";
import { displayNameClass } from "@/lib/community-title";
import { cn } from "@/lib/utils";
import { DuelRankBadge } from "./DuelRankBadge";

export interface DuelCardUser {
  id: string;
  username: string;
  name: string;
  cfHandle: string | null;
  cfRating?: number | null;
  duelRating?: number | null;
  titleColor?: string | null;
}

export interface DuelCardProblem {
  id: string;
  order: number;
  points: number;
  contestId: number;
  index: string;
  problemId: string;
  name: string;
  rating: number | null;
  problemUrl: string;
  solvedById: string | null;
  solvedAt: string | null;
  challengerAttempts?: number;
  opponentAttempts?: number;
}

export interface DuelCardData {
  id: string;
  mode: DuelModeKey;
  status: "WAITING" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  ratingMin: number;
  ratingMax: number;
  problemCount: number;
  durationMinutes: number;
  tags: string[];
  challengerId: string;
  opponentId: string | null;
  winnerId: string | null;
  challengerScore: number;
  opponentScore: number;
  challengerDelta?: number | null;
  opponentDelta?: number | null;
  startedAt: string | null;
  endsAt: string | null;
  completedAt: string | null;
  createdAt: string;
  challenger: DuelCardUser;
  opponent: DuelCardUser | null;
  winner: DuelCardUser | null;
  problems: DuelCardProblem[];
}

function formatCountdown(endsAt: string | null, nowMs: number): string {
  if (!endsAt) return "--:--";
  const leftSec = Math.max(0, Math.floor((Date.parse(endsAt) - nowMs) / 1000));
  const mins = Math.floor(leftSec / 60);
  const secs = leftSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatSolveMinute(startedAt: string | null, solvedAt: string | null): string | null {
  if (!startedAt || !solvedAt) return null;
  const diffMin = Math.max(0, Math.floor((Date.parse(solvedAt) - Date.parse(startedAt)) / 60_000));
  return `${diffMin}'`;
}

function problemLetter(order: number): string {
  return String.fromCharCode(65 + Math.max(0, Math.min(25, order)));
}

function VerdictCell({
  solved,
  attempts,
  solveMinute,
}: {
  solved: boolean;
  attempts: number;
  solveMinute: string | null;
}) {
  if (solved) {
    return (
      <div className="flex h-12 flex-col items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-50/90 px-2 font-mono leading-tight dark:border-emerald-500/35 dark:bg-emerald-950/45">
        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
          {attempts > 0 ? `+${attempts}` : "+"}
        </span>
        {solveMinute && (
          <span className="mt-0.5 text-[11px] font-medium text-emerald-600/90 dark:text-emerald-400/90">
            {solveMinute}
          </span>
        )}
      </div>
    );
  }

  if (attempts > 0) {
    return (
      <div className="flex h-12 items-center justify-center rounded-xl border border-rose-200/80 bg-rose-50/90 px-2 font-mono text-xs font-bold text-rose-600 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-400">
        -{attempts}
      </div>
    );
  }

  return (
    <div
      className="h-12 rounded-xl border border-dashed border-gray-200/90 bg-transparent dark:border-zinc-700/80"
      aria-label="No submissions yet"
    />
  );
}

/** The rating a finished duel moved, beside the player it moved. */
export function DuelDelta({ value }: { value: number | null | undefined }) {
  if (typeof value !== "number") return null;
  return (
    <span
      className={cn(
        "font-mono text-[11px] font-bold tabular-nums",
        value > 0
          ? "text-emerald-600 dark:text-emerald-400"
          : value < 0
            ? "text-rose-600 dark:text-rose-400"
            : "text-gray-500 dark:text-gray-400"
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
  onRematch: () => void;
  onClose: () => void;
}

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
  const challengerSolved = duel.problems.filter((p) => p.solvedById === duel.challengerId).length;
  const opponentSolved = duel.problems.filter((p) => p.solvedById === duel.opponentId).length;
  const isWaiting = duel.status === "WAITING";
  const isActive = duel.status === "ACTIVE";
  const modeLabel = DUEL_MODE_CONFIG[duel.mode]?.label ?? duel.mode;
  const duelKindLabel = duel.opponentId ? "Friend duel" : "Open lobby";

  const outcome = !duel.winnerId ? "draw" : duel.winnerId === result?.viewerId ? "won" : "lost";
  const ending = result ? duelEnding(duel) : null;
  const endingLabel =
    ending === "forfeit"
      ? outcome === "won"
        ? "Your opponent gave up"
        : "You gave up"
      : ending === "time"
        ? "Time ran out"
        : null;

  const challengerLabel = duel.challenger.cfHandle || duel.challenger.username;
  const opponentLabel = duel.opponent
    ? duel.opponent.cfHandle || duel.opponent.username
    : "Waiting…";

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 bg-gray-50/90 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-gray-100">
            <span className="relative flex h-2.5 w-2.5">
              {(isActive || isWaiting) && (
                <span
                  className={cn(
                    "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
                    isActive ? "bg-emerald-400" : "bg-amber-400"
                  )}
                />
              )}
              <span
                className={cn(
                  "relative inline-flex h-2.5 w-2.5 rounded-full",
                  isActive
                    ? "bg-emerald-500"
                    : isWaiting
                      ? "bg-amber-500"
                      : "bg-gray-400 dark:bg-zinc-500"
                )}
              />
            </span>
            {isActive ? "Live" : isWaiting ? "Waiting" : "Completed"}
          </span>

          <span className="rounded-full border border-gray-200/90 bg-white px-2.5 py-0.5 text-[11px] font-medium text-gray-600 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-300">
            {duelKindLabel}
          </span>
          <span className="rounded-full border border-gray-200/90 bg-white px-2.5 py-0.5 text-[11px] font-medium text-gray-600 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-300">
            {modeLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold tracking-wide text-gray-500 dark:text-zinc-400">
            ★ {duel.ratingMin}–{duel.ratingMax}
          </span>
          {isParticipant && (isWaiting || isActive) && onCancel && (
            isActive && !confirmCancel ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isCancelling}
                onClick={() => setConfirmCancel(true)}
                className="h-7 gap-1 px-2.5 text-[11px] text-rose-600 hover:text-rose-700 dark:text-rose-400"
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
                    className="h-7 px-2 text-[11px] text-gray-500"
                  >
                    Keep playing
                  </Button>
                )}
              </div>
            )
          )}
        </div>
      </div>

      {/* Center VS Scoreboard Header */}
      <div className="px-4 py-5 sm:px-6 sm:py-6">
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
                  duel.challenger.titleColor
                )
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
                    ? "text-emerald-600 dark:text-emerald-400"
                    : outcome === "lost"
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-gray-800 dark:text-gray-100"
                )}
              >
                {outcome === "won" && (
                  <Trophy className="h-7 w-7 text-amber-500 sm:h-8 sm:w-8" aria-hidden="true" />
                )}
                {outcome === "won" ? "You won" : outcome === "lost" ? "You lost" : "Draw"}
              </h2>
            ) : (
              <div className="font-mono text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50 sm:text-4xl">
                {isActive ? formatCountdown(duel.endsAt, nowMs) : `${duel.durationMinutes}:00`}
              </div>
            )}
            <p className="mt-1 font-mono text-xs font-semibold text-gray-500 dark:text-zinc-400">
              <span className="text-gray-900 dark:text-gray-100">{challengerSolved}</span>
              {" : "}
              <span className="text-gray-900 dark:text-gray-100">{opponentSolved}</span>
              {" solved"}
              {duel.problems.length > 1 && (
                <span className="ml-1.5 text-[11px] text-gray-500 dark:text-zinc-500">
                  ({duel.challengerScore}–{duel.opponentScore} pts)
                </span>
              )}
            </p>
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
                      duel.opponent.titleColor
                    )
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
              <p className="font-mono text-sm font-semibold italic text-gray-500 dark:text-zinc-500">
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
              {duel.problems.map((prob) => {
                const cSolved = prob.solvedById === duel.challengerId;
                const oSolved = Boolean(duel.opponentId && prob.solvedById === duel.opponentId);
                const solveMin = formatSolveMinute(duel.startedAt, prob.solvedAt);

                return (
                  <div
                    key={prob.id}
                    className="grid grid-cols-[1fr_72px_72px] items-center gap-2 py-2.5 sm:grid-cols-[1fr_92px_92px] sm:gap-3"
                  >
                    <a
                      href={prob.problemUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cf-nav-tab group flex min-w-0 items-center gap-3"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200/90 bg-gray-50 font-mono text-sm font-bold text-gray-800 transition-colors group-hover:border-sky-300 group-hover:bg-sky-50 group-hover:text-sky-700 dark:border-zinc-700/80 dark:bg-zinc-800/80 dark:text-zinc-100 dark:group-hover:border-cyan-400/50 dark:group-hover:text-cyan-200">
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
                          {duel.problems.length > 1 && (
                            <span className="ml-1.5 text-[11px] text-gray-500 dark:text-zinc-500">
                              · {prob.points} pts
                            </span>
                          )}
                        </p>
                      </div>
                    </a>

                    <VerdictCell
                      solved={cSolved}
                      attempts={prob.challengerAttempts ?? 0}
                      solveMinute={cSolved ? solveMin : null}
                    />
                    <VerdictCell
                      solved={oSolved}
                      attempts={prob.opponentAttempts ?? 0}
                      solveMinute={oSolved ? solveMin : null}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200/80 bg-gray-50/70 px-4 py-2.5 text-xs text-gray-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400 sm:px-5">
        {result ? (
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
            </div>
          </>
        ) : (
          <>
            <span>Submissions go to Codeforces</span>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px]">verdicts in ~15s</span>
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
        )}
      </div>
    </section>
  );
}
