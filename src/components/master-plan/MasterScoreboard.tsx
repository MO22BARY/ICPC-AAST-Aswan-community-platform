// src/components/master-plan/MasterScoreboard.tsx
"use client";

import React, { useState, useMemo, useDeferredValue, useEffect, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { AUTHORABLE_LEVELS, deriveSquadLevel, levelBadgeLabel } from "@/lib/squad-level";
import { byXpDesc, placesByXp } from "@/lib/standings";
import { displayNameClass } from "@/lib/community-title";
import { pageEntries } from "@/lib/pagination";
import { CalendarDays, ChevronLeft, ChevronRight, History, LocateFixed, Snowflake, Trophy, Zap } from "lucide-react";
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

/** "winter" is the running season, or all time while no season start is set. */
export type StandingsPeriod = "week" | "winter" | "previous";

interface MasterScoreboardProps {
  trainees: TraineeMasterRecord[];
  season?: StandingsPeriod;
  onSeasonChange?: (season: StandingsPeriod) => void;
  winterCampStartDate?: string | null;
  weekStartDate?: string | null;
  /** Marks the viewer's own row; null for a guest. */
  viewerId?: string | null;
  loadFailed?: boolean;
  isLoadingSeason?: boolean;
}

// Header-row styling layered on top of the ui/table TableHead primitive.
const headCellClasses =
  "border-gray-200 bg-gray-50 px-4 py-3 text-gray-600 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300";

// A row is ~20 DOM nodes and one avatar fetch, so a full 200-trainee standings
// costs ~4,000 nodes on first paint. Ranking still needs the whole list sorted —
// only the rendering is paged, 15 rows at a time.
const ROWS_PER_PAGE = 15;

const levelOf = (t: TraineeMasterRecord) => t.level ?? deriveSquadLevel(t.group);

/** "2026-12-26" as "Saturday, 26 December". */
function longDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

// One page-number (or arrow) in the standings pager.
const pagerItemClass =
  "inline-flex h-7 min-w-7 items-center justify-center rounded border border-gray-300 bg-white px-1.5 font-mono text-[11px] font-bold text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800";

export function MasterScoreboard({
  trainees,
  season = "winter",
  onSeasonChange,
  winterCampStartDate = null,
  weekStartDate = null,
  viewerId = null,
  loadFailed = false,
  isLoadingSeason = false,
}: MasterScoreboardProps) {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const tableTop = useRef<HTMLDivElement>(null);

  // Keystrokes re-filter 200 names, so the filter reads the deferred copy and the
  // input stays responsive while React re-renders the table behind it.
  const deferredSearch = useDeferredValue(search);

  // Every group on the board, plus a level when it spans more than one of them.
  const groupOptions = useMemo(() => {
    const groups = [...new Set(trainees.map((t) => t.group))].sort((a, b) => a.localeCompare(b));
    const levels = AUTHORABLE_LEVELS.filter(
      (level) => new Set(trainees.filter((t) => levelOf(t) === level).map((t) => t.group)).size > 1
    );
    return [
      ...levels.map((level) => ({ value: `level:${level}`, label: levelBadgeLabel(level) })),
      ...groups.map((group) => ({ value: `group:${group}`, label: group })),
    ];
  }, [trainees]);
  // Another period may not have the chosen group in it.
  const activeGroup = groupOptions.some((o) => o.value === groupFilter) ? groupFilter : "all";

  // The list arriving here is already the trainee population — everyone the owner
  // assigned to a group, whatever their role — so filtering by role again would drop
  // a coach who trains in one of them. The group is what people are placed among.
  const groupTrainees = useMemo(
    () =>
      trainees
        .filter(
          (t) =>
            activeGroup === "all" ||
            activeGroup === `group:${t.group}` ||
            activeGroup === `level:${levelOf(t)}`
        )
        .sort(byXpDesc),
    [trainees, activeGroup]
  );

  // A search finds people in the standings; it never moves them up.
  const query = deferredSearch.trim().toLowerCase();
  const sortedTrainees = useMemo(
    () =>
      query
        ? groupTrainees.filter(
            (t) => t.name.toLowerCase().includes(query) || t.cfHandle.toLowerCase().includes(query)
          )
        : groupTrainees,
    [groupTrainees, query]
  );

  const places = useMemo(() => placesByXp(groupTrainees), [groupTrainees]);
  // Beside the place in one group stands the place in the whole community.
  const overallPlaces = useMemo(() => placesByXp(trainees), [trainees]);

  // Three steps, so no podium while fewer than three have scored, nor over search results.
  const podium = query ? [] : groupTrainees.slice(0, 3).filter((t) => places.has(t.id));
  const tiedOffPodium = podium[2]
    ? groupTrainees.slice(3).filter((t) => places.get(t.id) === places.get(podium[2].id)).length
    : 0;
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

  // "My place" may have to drop the filters and turn the page before the row exists.
  const myRow = useRef<HTMLTableRowElement>(null);
  const [seekingMyRow, setSeekingMyRow] = useState(false);
  const viewer = viewerId ? trainees.find((t) => t.id === viewerId) : undefined;
  const findMyRow = () => {
    const listed = groupTrainees.some((t) => t.id === viewerId);
    const list = listed ? groupTrainees : [...trainees].sort(byXpDesc);
    if (!listed) setGroupFilter("all");
    setSearch("");
    setPage(Math.floor(list.findIndex((t) => t.id === viewerId) / ROWS_PER_PAGE) + 1);
    setSeekingMyRow(true);
  };
  useEffect(() => {
    if (!seekingMyRow || query || !myRow.current) return;
    myRow.current.scrollIntoView({ behavior: "smooth", block: "center" });
    setSeekingMyRow(false);
  }, [seekingMyRow, query, currentPage, activeGroup]);

  const periods: { id: StandingsPeriod; label: string; icon: typeof History }[] = [
    { id: "week", label: "This week", icon: CalendarDays },
    ...(winterCampStartDate
      ? [
          { id: "winter" as const, label: "Winter Camp", icon: Snowflake },
          { id: "previous" as const, label: "Season 2026", icon: History },
        ]
      : [{ id: "winter" as const, label: "All time", icon: Trophy }]),
  ];

  const isWinterEmpty =
    season === "winter" &&
    Boolean(winterCampStartDate) &&
    trainees.length > 0 &&
    trainees.every((t) => (t.totalXp || 0) === 0);

  return (
    <div className="space-y-4 font-sans">
      {/* ========================================================
       * 1. HEADER (THIS WEEK | WINTER CAMP 2027 OR ALL TIME | SEASON 2026)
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
          ) : season === "week" ? (
            <CalendarDays className="w-5 h-5 shrink-0 text-sky-600 dark:text-cyan-300" />
          ) : (
            <Snowflake className="w-5 h-5 shrink-0 text-sky-600 dark:text-cyan-300" />
          )}
          <div>
            <h1 className="text-lg font-bold text-gray-900 dark:text-zinc-100 flex items-center gap-2">
              <span>
                {season === "previous"
                  ? "Season 2026 Scoreboard"
                  : season === "week"
                    ? "This Week's Standings"
                    : winterCampStartDate
                      ? "Winter Camp 2027 Standings"
                      : "Community Standings"}
              </span>
              {season === "winter" && winterCampStartDate && (
                <span className="hidden items-center gap-1 rounded-full border border-cyan-300/80 bg-cyan-100/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider sm:inline-flex text-sky-800 dark:border-cyan-400/40 dark:bg-cyan-500/20 dark:text-cyan-200">
                  Winter Camp
                </span>
              )}
              {season === "previous" && (
                <span className="hidden items-center gap-1 rounded-full border border-amber-300/80 bg-amber-100/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider sm:inline-flex text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200">
                  2026 Archive
                </span>
              )}
            </h1>
            {season === "week" && weekStartDate && (
              <p className="text-[11px] font-mono text-gray-500 dark:text-zinc-300/80">
                XP earned since {longDay(weekStartDate)} · starts again every Saturday
              </p>
            )}
            {season !== "week" && winterCampStartDate && (
              <p className="text-[11px] font-mono text-gray-500 dark:text-zinc-300/80">
                {season === "previous"
                  ? `Season 2026 standings · XP earned before ${winterCampStartDate}`
                  : `Winter Camp season · XP earned from ${winterCampStartDate} (Cairo midnight)`}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto font-mono text-xs">
          {onSeasonChange && (
            <div
              role="tablist"
              aria-label="Scoreboard period"
              className="inline-flex rounded-lg border border-gray-200 bg-gray-100/90 p-0.5 dark:border-zinc-700 dark:bg-zinc-800/90"
            >
              {periods.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={season === id}
                  disabled={isLoadingSeason}
                  onClick={() => {
                    onSeasonChange(id);
                    setPage(1);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                    season !== id
                      ? "text-gray-600 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                      : id === "previous"
                        ? "bg-white text-amber-700 shadow-sm dark:bg-amber-950/70 dark:text-amber-200"
                        : "bg-white text-sky-700 shadow-sm dark:bg-cyan-950/90 dark:text-cyan-200"
                  )}
                >
                  <Icon className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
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
      {podium.length === 3 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {podium.map((t, i) => (
            <XpPodiumCard
              key={t.id}
              rank={places.get(t.id) as 1 | 2 | 3}
              step={(i + 1) as 1 | 2 | 3}
              alsoTied={i === 2 ? tiedOffPodium : 0}
              name={t.name}
              username={t.username}
              cfHandle={t.cfHandle}
              image={t.image}
              cfAvatar={t.cfAvatar}
              cfRating={t.cfRating}
              titleColor={t.titleColor ?? null}
              group={t.group}
              xp={t.totalXp}
            />
          ))}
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

          {/* The viewer's own row, then the group filter */}
          <div className="flex items-center gap-2">
            {viewer && (
              <Button
                type="button"
                variant="outline"
                onClick={findMyRow}
                className="h-10 shrink-0 gap-1.5 px-3 text-xs font-bold"
              >
                <LocateFixed className="h-4 w-4 text-sky-600 dark:text-cyan-300" aria-hidden="true" />
                My place
                {overallPlaces.has(viewer.id) && (
                  <span className="font-mono">#{overallPlaces.get(viewer.id)}</span>
                )}
              </Button>
            )}
            <span className="hidden text-xs text-gray-500 dark:text-cyan-100/70 font-medium sm:inline">Group:</span>
            <Select
              value={activeGroup}
              onValueChange={(value) => {
                setGroupFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-10 min-w-0 flex-1 text-sm font-medium sm:w-44 sm:flex-none" aria-label="Group">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Groups</SelectItem>
                {groupOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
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
        aria-busy={isLoadingSeason}
        className={cn(
          "winter-scoreboard-table scroll-mt-20 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden transition-opacity",
          isLoadingSeason && "opacity-50"
        )}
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
                  "w-28 whitespace-nowrap px-2 text-right font-mono sm:w-32 sm:px-4"
                )}
              >
                Total XP
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-gray-100 dark:divide-zinc-800/80">
            {visibleTrainees.map((trainee) => {
              const rank = places.get(trainee.id) ?? null;
              const isViewer = trainee.id === viewerId;

              return (
                <TableRow
                  key={trainee.id}
                  ref={isViewer ? myRow : undefined}
                  className={cn(
                    "transition-colors hover:bg-gray-50/70 dark:hover:bg-cyan-400/10",
                    rank === 1 && "bg-amber-50/40 dark:bg-amber-400/[0.08]",
                    rank === 2 && "bg-sky-50/35 dark:bg-cyan-400/[0.06]",
                    rank === 3 && "bg-orange-50/35 dark:bg-orange-400/[0.06]",
                    // On the cells: the winter theme paints its own stripes on the rows.
                    isViewer &&
                      "[&>td:first-child]:shadow-[inset_4px_0_0_#0284c7] [&>td]:bg-sky-200/50 dark:[&>td:first-child]:shadow-[inset_4px_0_0_#22d3ee] dark:[&>td]:bg-cyan-400/15"
                  )}
                >
                  {/* Place inside the chosen group, plus the community-wide one in
                   *  parentheses so a narrowed list never loses the real standing. */}
                  <TableCell className="px-2 py-3 text-center font-mono font-bold">
                    <span className="inline-flex items-center justify-center gap-1 whitespace-nowrap">
                      {rank && rank <= 3 ? (
                        <RankMedal
                          rank={rank}
                          className={cn(
                            rank === 2 && "dark:bg-zinc-700 dark:text-zinc-100",
                            rank === 3 && "bg-amber-800 text-white"
                          )}
                        />
                      ) : (
                        <span className="text-gray-500 dark:text-zinc-400">{rank ?? "–"}</span>
                      )}
                      {activeGroup !== "all" && overallPlaces.has(trainee.id) && (
                        <span className="hidden text-[11px] font-medium text-gray-500 dark:text-zinc-500 sm:inline">
                          (#{overallPlaces.get(trainee.id)})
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
                        <div className="flex min-w-0 items-center gap-1.5">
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
                          {isViewer && (
                            <span className="shrink-0 rounded bg-sky-600 px-1.5 py-px text-[10px] font-bold text-white dark:bg-cyan-400 dark:text-slate-950">
                              You
                            </span>
                          )}
                        </div>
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
                {isLoadingSeason
                  ? "Loading standings…"
                  : loadFailed
                    ? "The standings could not be loaded. Refresh the page to try again."
                    : season === "week" && trainees.length === 0
                      ? "A new week has started. The first to earn XP takes first place."
                      : "No trainees found matching your filter."}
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
