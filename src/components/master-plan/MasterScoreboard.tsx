// src/components/master-plan/MasterScoreboard.tsx
"use client";

import React, { useState, useMemo, useDeferredValue, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { AUTHORABLE_LEVELS, deriveSquadLevel, levelBadgeLabel } from "@/lib/squad-level";
import { displayNameClass } from "@/lib/community-title";
import { pageEntries } from "@/lib/pagination";
import { ChevronLeft, ChevronRight, History, Snowflake, Trophy, Zap } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SearchInput } from "@/components/forms/search-input";
import { StatusPill } from "@/components/data-display/status-pill";
import { RankMedal } from "@/components/data-display/rank-medal";
import { XpPodiumCard } from "@/components/data-display/podium-card";
import { podiumFrameClass } from "@/lib/podium-frame";
import { TableEmptyRow } from "@/components/feedback/empty-state";
import { cn } from "@/lib/utils";

interface MasterScoreboardProps {
  trainees: TraineeMasterRecord[];
  season?: "winter" | "previous";
  onSeasonChange?: (season: "winter" | "previous") => void;
  winterCampStartDate?: string | null;
  isLoadingSeason?: boolean;
}

// Header-row styling layered on top of the ui/table TableHead primitive.
const headCellClasses =
  "border-gray-200 bg-gray-50 px-4 py-3 text-gray-600 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300";

// A row is ~20 DOM nodes and one avatar fetch, so a full 200-trainee standings
// costs ~4,000 nodes on first paint. Ranking still needs the whole list sorted —
// only the rendering is paged, 15 rows at a time.
const ROWS_PER_PAGE = 15;

// One page-number (or arrow) in the standings pager.
const pagerItemClass =
  "inline-flex h-7 min-w-7 items-center justify-center rounded border border-gray-300 bg-white px-1.5 font-mono text-[11px] font-bold text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800";

export function MasterScoreboard({
  trainees,
  season = "winter",
  onSeasonChange,
  winterCampStartDate = null,
  isLoadingSeason = false,
}: MasterScoreboardProps) {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const tableTop = useRef<HTMLDivElement>(null);

  // Keystrokes re-filter 200 names, so the filter reads the deferred copy and the
  // input stays responsive while React re-renders the table behind it.
  const deferredSearch = useDeferredValue(search);

  // Filter and sort strictly by XP. The list arriving here is already the trainee
  // population — everyone the owner assigned to a group, whatever their role —
  // so filtering by role again would drop a coach who trains in one of them.
  const sortedTrainees = useMemo(() => {
    let list = [...trainees];

    // Filter by group if selected. `level` is derived server-side and null when a
    // squad name carries no marker, so the group text is the fallback.
    if (groupFilter !== "all") {
      const wanted = Number(groupFilter);
      list = list.filter((t) => (t.level ?? deriveSquadLevel(t.group)) === wanted);
    }

    // Filter by search query (name or handle)
    if (deferredSearch.trim()) {
      const q = deferredSearch.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.cfHandle.toLowerCase().includes(q)
      );
    }

    // Sort strictly by total XP descending
    list.sort((a, b) => (b.totalXp || 0) - (a.totalXp || 0));

    return list;
  }, [trainees, groupFilter, deferredSearch]);

  // The row number is the place inside the current filter, so a search result
  // needs the community-wide rank next to it. Ranked over the same population
  // the unfiltered table shows, strictly by XP.
  const overallRank = useMemo(() => {
    const ranks = new Map<string, number>();
    [...trainees]
      .sort((a, b) => (b.totalXp || 0) - (a.totalXp || 0))
      .forEach((t, i) => ranks.set(t.id, i + 1));
    return ranks;
  }, [trainees]);

  const isFiltered = groupFilter !== "all" || deferredSearch.trim().length > 0;

  const topThree = sortedTrainees.slice(0, 3);
  const pageCount = Math.max(1, Math.ceil(sortedTrainees.length / ROWS_PER_PAGE));
  // A filter can shrink the list under the page you are on — clamp rather than
  // paint an empty table.
  const currentPage = Math.min(page, pageCount);
  const firstRow = (currentPage - 1) * ROWS_PER_PAGE;
  const visibleTrainees = sortedTrainees.slice(firstRow, firstRow + ROWS_PER_PAGE);

  const goToPage = (next: number) => {
    setPage(next);
    tableTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const isWinterEmpty =
    season === "winter" &&
    Boolean(winterCampStartDate) &&
    sortedTrainees.every((t) => (t.totalXp || 0) === 0);

  return (
    <div className="space-y-4 font-sans">
      {/* ========================================================
       * 1. HEADER (SEASON SWITCHER: WINTER CAMP 2027 | SEASON 2026)
       * ======================================================== */}
      <div
        className={cn(
          "winter-scoreboard-header flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border transition-colors",
          season === "previous"
            ? "border-amber-300/70 bg-gradient-to-r from-amber-50/90 via-stone-50/80 to-white/85 dark:border-amber-500/35 dark:from-amber-950/35 dark:via-zinc-900/75 dark:to-zinc-900/70"
            : "border-cyan-300/75 bg-gradient-to-r from-sky-50/90 via-cyan-50/75 to-white/85 dark:border-cyan-400/45 dark:from-cyan-950/55 dark:via-sky-950/45 dark:to-slate-900/65"
        )}
      >
        <div className="flex items-center gap-3">
          {season === "previous" ? (
            <History className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <Snowflake className="w-5 h-5 shrink-0 text-sky-600 dark:text-cyan-300" />
          )}
          <div>
            <h1 className="text-lg font-bold text-gray-900 dark:text-zinc-100 flex items-center gap-2">
              <span>
                {season === "previous"
                  ? "Season 2026 Scoreboard"
                  : winterCampStartDate
                    ? "Winter Camp 2027 Standings"
                    : "Community Standings"}
              </span>
              {season === "winter" && winterCampStartDate && (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/80 bg-cyan-100/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-sky-800 dark:border-cyan-400/40 dark:bg-cyan-500/20 dark:text-cyan-200">
                  Winter Camp
                </span>
              )}
              {season === "previous" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-100/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200">
                  2026 Archive
                </span>
              )}
            </h1>
            {winterCampStartDate && (
              <p className="text-[11px] font-mono text-gray-500 dark:text-zinc-300/80">
                {season === "previous"
                  ? `Season 2026 standings · XP earned before ${winterCampStartDate}`
                  : `Winter Camp season · XP earned from ${winterCampStartDate} (Cairo midnight)`}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto font-mono text-xs">
          {onSeasonChange && winterCampStartDate && (
            <div
              role="tablist"
              aria-label="Scoreboard season"
              className="inline-flex rounded-lg border border-gray-200 bg-gray-100/90 p-0.5 dark:border-zinc-700 dark:bg-zinc-800/90"
            >
              <button
                type="button"
                role="tab"
                aria-selected={season === "winter"}
                disabled={isLoadingSeason}
                onClick={() => {
                  onSeasonChange("winter");
                  setPage(1);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                  season === "winter"
                    ? "bg-white text-sky-700 shadow-sm dark:bg-cyan-950/90 dark:text-cyan-200"
                    : "text-gray-600 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                )}
              >
                <Snowflake className="h-3.5 w-3.5" />
                <span>Winter Camp</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={season === "previous"}
                disabled={isLoadingSeason}
                onClick={() => {
                  onSeasonChange("previous");
                  setPage(1);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                  season === "previous"
                    ? "bg-white text-amber-700 shadow-sm dark:bg-amber-950/70 dark:text-amber-200"
                    : "text-gray-600 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                )}
              >
                <History className="h-3.5 w-3.5" />
                <span>Season 2026</span>
              </button>
            </div>
          )}

          <span className="winter-pill px-3 py-1 rounded-lg bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 font-medium border border-transparent">
            {sortedTrainees.length} {sortedTrainees.length === 1 ? "Trainee" : "Trainees"}
          </span>
        </div>
      </div>

      {/* Winter Camp Kickoff Banner when the new season hasn't recorded XP yet */}
      {isWinterEmpty && onSeasonChange && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-cyan-300/80 bg-gradient-to-r from-sky-50/95 via-cyan-50/85 to-white/90 p-4 text-xs dark:border-cyan-400/40 dark:from-cyan-950/60 dark:via-sky-950/50 dark:to-slate-900/70 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <Snowflake className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-cyan-300" />
            <div className="space-y-0.5">
              <p className="font-bold text-sky-950 dark:text-cyan-100">
                Winter Camp 2027 starts {winterCampStartDate} (Cairo midnight)
              </p>
              <p className="text-sky-800/85 dark:text-cyan-200/80">
                Everyone starts fresh at 0 XP for Winter Camp — all earlier points remain safely preserved in Season 2026.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="primaryBlue"
            size="sm"
            onClick={() => {
              onSeasonChange("previous");
              setPage(1);
            }}
            className="shrink-0 gap-1.5 text-xs font-bold"
          >
            <History className="h-3.5 w-3.5" />
            View Season 2026
          </Button>
        </div>
      )}

      {/* ========================================================
       * 2. TOP 3 PODIUM (ONLY ESSENTIALS: NAME, HANDLE, GROUP, XP)
       * ======================================================== */}
      {!isWinterEmpty && topThree.length >= 3 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <XpPodiumCard
            rank={2}
            name={topThree[1].name}
            username={topThree[1].username}
            cfHandle={topThree[1].cfHandle}
            image={topThree[1].image}
            cfAvatar={topThree[1].cfAvatar}
            cfRating={topThree[1].cfRating}
            titleColor={topThree[1].titleColor ?? null}
            group={topThree[1].group}
            xp={topThree[1].totalXp}
          />
          <XpPodiumCard
            rank={1}
            name={topThree[0].name}
            username={topThree[0].username}
            cfHandle={topThree[0].cfHandle}
            image={topThree[0].image}
            cfAvatar={topThree[0].cfAvatar}
            cfRating={topThree[0].cfRating}
            titleColor={topThree[0].titleColor ?? null}
            group={topThree[0].group}
            xp={topThree[0].totalXp}
          />
          <XpPodiumCard
            rank={3}
            name={topThree[2].name}
            username={topThree[2].username}
            cfHandle={topThree[2].cfHandle}
            image={topThree[2].image}
            cfAvatar={topThree[2].cfAvatar}
            cfRating={topThree[2].cfRating}
            titleColor={topThree[2].titleColor ?? null}
            group={topThree[2].group}
            xp={topThree[2].totalXp}
          />
        </div>
      )}

      {/* ========================================================
       * 3. SIMPLE CONTROLS: SEARCH & GROUP FILTER
       * ======================================================== */}
      <div className="p-3 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Search bar — sized up from the compact text-xs control so it reads
           *  as the primary way to find one trainee in a 200-row standings. */}
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search by name or CF handle..."
            className="flex-1 max-w-md"
            iconClassName="left-3 h-4 w-4"
            inputClassName="h-10 rounded-lg border-gray-200 bg-gray-50/50 py-0 pl-10 pr-8 text-sm font-medium text-gray-800 placeholder:text-gray-400 focus-visible:border-sky-500 focus-visible:ring-sky-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />

          {/* Group filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 dark:text-cyan-100/70 font-medium">Group:</span>
            <Select
              value={groupFilter}
              onValueChange={(value) => {
                setGroupFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-48 text-sm font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Groups</SelectItem>
                {AUTHORABLE_LEVELS.map((level) => (
                  <SelectItem key={level} value={String(level)}>
                    {levelBadgeLabel(level)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* ========================================================
       * 4. CLEAN SCOREBOARD TABLE (ONLY: #, TRAINEE, GROUP, XP)
       * ======================================================== */}
      <div
        ref={tableTop}
        className="winter-scoreboard-table scroll-mt-20 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
      >
        {/* Fixed layout: long names truncate instead of widening the table
         *  past the screen and forcing the XP cell to wrap. */}
        <Table className="table-fixed text-left border-collapse">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead
                className={cn(headCellClasses, "w-10 px-2 text-center font-mono sm:w-24")}
              >
                #
              </TableHead>
              <TableHead className={cn(headCellClasses, "px-2 sm:px-4")}>Trainee</TableHead>
              {/* Below `sm` the group rides under the name instead, so the row
               *  keeps its rank, name and XP on one screen width. */}
              <TableHead
                className={cn(headCellClasses, "hidden w-44 px-2 sm:table-cell sm:px-3")}
              >
                Group
              </TableHead>
              <TableHead
                className={cn(
                  headCellClasses,
                  "w-24 whitespace-nowrap px-2 text-right font-mono sm:w-32 sm:px-4"
                )}
              >
                Total XP
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-gray-100 dark:divide-zinc-800/80">
            {visibleTrainees.map((trainee, idx) => {
              const rank = firstRow + idx + 1;

              return (
                <TableRow
                  key={trainee.id}
                  className={cn(
                    "transition-colors hover:bg-gray-50/70 dark:hover:bg-cyan-400/10",
                    rank === 1 && "bg-amber-50/40 dark:bg-amber-400/[0.08]",
                    rank === 2 && "bg-sky-50/35 dark:bg-cyan-400/[0.06]",
                    rank === 3 && "bg-orange-50/35 dark:bg-orange-400/[0.06]"
                  )}
                >
                  {/* Rank: place inside the current filter, plus the community-wide
                   *  rank in parentheses so a narrowed list never loses the real
                   *  standing. */}
                  <TableCell className="px-2 py-3 text-center font-mono font-bold">
                    <span className="inline-flex items-center justify-center gap-1 whitespace-nowrap">
                      {rank <= 3 ? (
                        <RankMedal
                          rank={rank}
                          className={cn(
                            rank === 2 && "dark:bg-zinc-700 dark:text-zinc-100",
                            rank === 3 && "bg-amber-800 text-white"
                          )}
                        />
                      ) : (
                        <span className="text-gray-500 dark:text-zinc-400">{rank}</span>
                      )}
                      {isFiltered && (
                        <span className="hidden text-[11px] font-medium text-gray-500 dark:text-zinc-500 sm:inline">
                          (#{overallRank.get(trainee.id) ?? "?"})
                        </span>
                      )}
                    </span>
                  </TableCell>

                  {/* Trainee: Photo, Name & Handle */}
                  <TableCell className="px-2 py-3 sm:px-4">
                    <div className="flex items-center gap-3">
                      {/* The photo opens the platform profile — same target as the
                       *  name, so either one is a hit. */}
                      <Link
                        href={`/profile/${encodeURIComponent(trainee.username)}`}
                        title={`${trainee.name}'s profile`}
                        className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      >
                        <Avatar
                          className={cn(
                            "h-8 w-8 border border-gray-300 dark:border-zinc-700",
                            podiumFrameClass(rank)
                          )}
                        >
                          {/* A dead Codeforces userpic URL falls back to the initials. */}
                          <AvatarImage
                            src={trainee.image || trainee.cfAvatar || undefined}
                            alt={`${trainee.name}'s profile photo`}
                            loading="lazy"
                            decoding="async"
                          />
                          <AvatarFallback className="bg-gray-200 font-mono text-xs font-bold text-gray-700 dark:bg-zinc-800 dark:text-zinc-200">
                            {trainee.name ? trainee.name.slice(0, 2).toUpperCase() : trainee.cfHandle.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </Link>
                      <div className="min-w-0">
                        <Link
                          href={`/profile/${encodeURIComponent(trainee.username)}`}
                          title="Open profile"
                          className={cn(
                            "cf-nav-tab block truncate text-xs font-bold hover:underline",
                            displayNameClass(trainee.username, trainee.cfRating, trainee.titleColor)
                          )}
                        >
                          {trainee.name}
                        </Link>
                        {trainee.cfHandle ? (
                          <CfHandleLink
                            handle={trainee.cfHandle}
                            className="text-[11px] text-sky-600 dark:text-sky-400"
                          />
                        ) : (
                          <div className="text-[11px] font-mono text-gray-500 dark:text-zinc-500 truncate">
                            Not linked
                          </div>
                        )}
                        <p
                          className="truncate text-[10px] font-medium text-gray-500 dark:text-zinc-400 sm:hidden"
                          title={trainee.group}
                        >
                          {trainee.group}
                        </p>
                      </div>
                    </div>
                  </TableCell>

                  {/* Group — hidden on phones, where it sits under the name */}
                  <TableCell className="hidden px-2 py-3 sm:table-cell sm:px-3">
                    <StatusPill
                      color="neutral"
                      className="whitespace-nowrap border-gray-200 px-2.5 font-sans text-[11px] font-medium dark:border-zinc-700 dark:bg-zinc-800"
                    >
                      {trainee.group}
                    </StatusPill>
                  </TableCell>

                  {/* Total XP */}
                  <TableCell className="whitespace-nowrap px-2 py-3 text-right font-mono sm:px-4">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-extrabold sm:text-[13px]",
                        rank === 1
                          ? "border-amber-400/60 bg-amber-100/70 text-amber-800 dark:border-amber-300/50 dark:bg-amber-400/20 dark:text-amber-200"
                          : rank === 2
                            ? "border-sky-300/60 bg-sky-100/60 text-sky-800 dark:border-cyan-300/45 dark:bg-cyan-400/15 dark:text-cyan-200"
                            : rank === 3
                              ? "border-orange-300/60 bg-orange-100/60 text-orange-800 dark:border-orange-300/45 dark:bg-orange-400/15 dark:text-orange-200"
                              : "border-amber-300/35 bg-amber-50/50 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
                      )}
                    >
                      <Zap className="h-3.5 w-3.5 shrink-0 fill-current" />
                      <span>{trainee.totalXp.toLocaleString()} XP</span>
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}

            {sortedTrainees.length === 0 && (
              <TableEmptyRow colSpan={4} className="py-10 text-gray-500 dark:text-gray-400">
                No trainees found matching your filter.
              </TableEmptyRow>
            )}
          </TableBody>
        </Table>

        {/* Codeforces-style pager: arrows plus the page numbers, instead of a
         *  list that grows every time "Show more" is clicked. */}
        {pageCount > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-1 border-t border-gray-200 bg-gray-50 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-800/30">
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage === 1}
              onClick={() => goToPage(currentPage - 1)}
              className={pagerItemClass}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            {pageEntries(currentPage, pageCount).map((entry, i) =>
              entry === "gap" ? (
                <span
                  key={`gap-${i}`}
                  aria-hidden
                  className="px-1 font-mono text-[11px] text-gray-500 dark:text-zinc-500"
                >
                  …
                </span>
              ) : (
                <button
                  key={entry}
                  type="button"
                  aria-current={entry === currentPage ? "page" : undefined}
                  onClick={() => goToPage(entry)}
                  className={cn(
                    pagerItemClass,
                    entry === currentPage
                      ? "border-sky-600 bg-sky-600 text-white hover:bg-sky-600 hover:text-white dark:border-sky-600 dark:bg-sky-600 dark:text-white"
                      : ""
                  )}
                >
                  {entry}
                </button>
              )
            )}

            <button
              type="button"
              aria-label="Next page"
              disabled={currentPage === pageCount}
              onClick={() => goToPage(currentPage + 1)}
              className={pagerItemClass}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <span className="ml-2 hidden font-mono text-[11px] text-gray-500 sm:inline dark:text-zinc-400">
              {firstRow + 1}&ndash;{firstRow + visibleTrainees.length} of {sortedTrainees.length}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
