// src/components/master-plan/MasterScoreboard.tsx
"use client";

import React, { useState, useMemo, useDeferredValue } from "react";
import Link from "next/link";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { AUTHORABLE_LEVELS, deriveSquadLevel, levelBadgeLabel } from "@/lib/squad-level";
import { canTakeAttendance } from "@/lib/roles";
import { Trophy, Zap } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/data-display/status-pill";
import { RankMedal } from "@/components/data-display/rank-medal";
import { XpPodiumCard } from "@/components/data-display/podium-card";
import { podiumFrameClass } from "@/lib/podium-frame";
import { TableEmptyRow } from "@/components/feedback/empty-state";
import { cn } from "@/lib/utils";

interface MasterScoreboardProps {
  trainees: TraineeMasterRecord[];
}

// Header-row styling layered on top of the ui/table TableHead primitive.
const headCellClasses =
  "border-gray-200 bg-gray-50 px-4 py-3 text-gray-600 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300";

// A row is ~20 DOM nodes and one avatar fetch, so a full 200-trainee standings
// costs ~4,000 nodes on first paint. Ranking still needs the whole list sorted —
// only the rendering is paginated.
const ROWS_PER_PAGE = 50;

export function MasterScoreboard({
  trainees,
}: MasterScoreboardProps) {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [rowCount, setRowCount] = useState(ROWS_PER_PAGE);

  // Keystrokes re-filter 200 names, so the filter reads the deferred copy and the
  // input stays responsive while React re-renders the table behind it.
  const deferredSearch = useDeferredValue(search);

  // Filter and sort trainees strictly by XP — staff never rank here
  const sortedTrainees = useMemo(() => {
    let list = trainees.filter((t) => !canTakeAttendance(t.role));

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

  const topThree = sortedTrainees.slice(0, 3);
  const visibleTrainees = sortedTrainees.slice(0, rowCount);
  const remaining = sortedTrainees.length - visibleTrainees.length;

  return (
    <div className="space-y-4 font-sans">
      {/* ========================================================
       * 1. HEADER (CLEAN & MINIMALIST)
       * ======================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="flex items-center gap-3">
          <Trophy className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <h1 className="text-lg font-bold text-gray-900 dark:text-zinc-100 flex items-center gap-2">
              Community Standings
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto font-mono text-xs">
          <span className="px-3 py-1 rounded-lg bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 font-medium">
            {sortedTrainees.length} {sortedTrainees.length === 1 ? "Trainee" : "Trainees"}
          </span>
        </div>
      </div>

      {/* ========================================================
       * 2. TOP 3 PODIUM (ONLY ESSENTIALS: NAME, HANDLE, GROUP, XP)
       * ======================================================== */}
      {topThree.length >= 3 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <XpPodiumCard
            rank={2}
            name={topThree[1].name}
            username={topThree[1].username}
            cfHandle={topThree[1].cfHandle}
            image={topThree[1].image}
            cfAvatar={topThree[1].cfAvatar}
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
          {/* Search bar */}
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setRowCount(ROWS_PER_PAGE);
            }}
            placeholder="Search by name or CF handle..."
            className="flex-1 max-w-sm"
            inputClassName="rounded-lg border-gray-200 bg-gray-50/50 py-2 font-mono text-gray-800 placeholder:text-gray-400 focus-visible:border-amber-500 focus-visible:ring-amber-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />

          {/* Group filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-medium">Group:</span>
            <Select
              value={groupFilter}
              onValueChange={(value) => {
                setGroupFilter(value);
                setRowCount(ROWS_PER_PAGE);
              }}
            >
              <SelectTrigger className="w-48 text-xs font-medium">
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
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
        <Table className="text-left border-collapse">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className={cn(headCellClasses, "w-14 text-center font-mono")}>
                #
              </TableHead>
              <TableHead className={headCellClasses}>Trainee</TableHead>
              <TableHead className={headCellClasses}>Group</TableHead>
              <TableHead className={cn(headCellClasses, "w-32 text-right font-mono")}>
                Total XP
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-gray-100 dark:divide-zinc-800/80">
            {visibleTrainees.map((trainee, idx) => {
              const rank = idx + 1;

              return (
                <TableRow
                  key={trainee.id}
                  className={cn(
                    "hover:bg-gray-50/70 dark:hover:bg-zinc-800/40",
                    rank <= 3 && "bg-amber-50/20 dark:bg-amber-950/10"
                  )}
                >
                  {/* Rank */}
                  <TableCell className="px-4 py-3 text-center font-mono font-bold">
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
                  </TableCell>

                  {/* Trainee: Photo, Name & Handle */}
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        className={cn(
                          "h-8 w-8 shrink-0 border border-gray-300 dark:border-zinc-700",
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
                      <div className="min-w-0">
                        <Link
                          href={`/profile/${encodeURIComponent(trainee.username)}`}
                          title="Open profile"
                          className="cf-nav-tab block truncate text-xs font-bold text-gray-900 hover:text-sky-600 dark:text-zinc-100 dark:hover:text-sky-400"
                        >
                          {trainee.name}
                        </Link>
                        {trainee.cfHandle ? (
                          <CfHandleLink
                            handle={trainee.cfHandle}
                            className="text-[11px] text-sky-600 dark:text-sky-400"
                          />
                        ) : (
                          <div className="text-[11px] font-mono text-gray-400 dark:text-zinc-500 truncate">
                            Not linked
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>

                  {/* Group */}
                  <TableCell className="px-4 py-3">
                    <StatusPill
                      color="neutral"
                      className="border-gray-200 px-2.5 font-sans text-[11px] font-medium dark:border-zinc-700 dark:bg-zinc-800"
                    >
                      {trainee.group}
                    </StatusPill>
                  </TableCell>

                  {/* Total XP */}
                  <TableCell className="px-4 py-3 text-right font-mono">
                    <div className="inline-flex items-center gap-1.5 font-extrabold text-sm text-amber-600 dark:text-amber-400">
                      <Zap className="w-3.5 h-3.5 fill-amber-500 text-amber-600 dark:fill-amber-400 dark:text-amber-400" />
                      <span>{trainee.totalXp.toLocaleString()} XP</span>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}

            {sortedTrainees.length === 0 && (
              <TableEmptyRow colSpan={4} className="py-10 text-gray-400">
                No trainees found matching your filter.
              </TableEmptyRow>
            )}
          </TableBody>
        </Table>

        {remaining > 0 && (
          <div className="flex items-center justify-center gap-3 border-t border-gray-200 bg-gray-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-800/30">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRowCount((count) => count + ROWS_PER_PAGE)}
              className="font-bold"
            >
              Show {Math.min(ROWS_PER_PAGE, remaining)} more
            </Button>
            <span className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
              {visibleTrainees.length} of {sortedTrainees.length} shown
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
