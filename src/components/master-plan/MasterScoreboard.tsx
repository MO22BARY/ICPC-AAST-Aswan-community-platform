// src/components/master-plan/MasterScoreboard.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  TraineeMasterRecord,
  MasterXpTransaction,
} from "@/lib/master-plan-data";
import { AUTHORABLE_LEVELS, deriveSquadLevel, levelBadgeLabel } from "@/lib/squad-level";
import { Trophy, Zap } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { TableEmptyRow } from "@/components/feedback/empty-state";
import { cn } from "@/lib/utils";

interface MasterScoreboardProps {
  trainees: TraineeMasterRecord[];
  transactions?: MasterXpTransaction[];
  onOpenAttendance?: () => void;
  onOpenVerify?: () => void;
  onOpenPuzzle?: () => void;
}

// Shared slate-dialect classes for the scoreboard header row, preserving
// the file's original look on top of the ui/table TableHead primitive.
const headCellClasses =
  "border-slate-200 bg-slate-50 px-4 py-3 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300";

export function MasterScoreboard({
  trainees,
}: MasterScoreboardProps) {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");

  // Filter and sort trainees strictly by XP — exclude admins
  const sortedTrainees = useMemo(() => {
    // Strictly exclude any admin or super admin from the scoreboard
    let list = trainees.filter((t) => {
      const roleStr = String(t.role || "").toUpperCase();
      if (roleStr === "ADMIN" || roleStr === "SUPER_ADMIN") return false;
      if (t.email?.toLowerCase().includes("admin")) return false;
      if (t.cfHandle?.toLowerCase().includes("admin")) return false;
      return true;
    });

    // Filter by group if selected. `level` is derived server-side and null when a
    // squad name carries no marker, so the group text is the fallback.
    if (groupFilter !== "all") {
      const wanted = Number(groupFilter);
      list = list.filter((t) => (t.level ?? deriveSquadLevel(t.group)) === wanted);
    }

    // Filter by search query (name or handle)
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.cfHandle.toLowerCase().includes(q)
      );
    }

    // Sort strictly by total XP descending
    list.sort((a, b) => (b.totalXp || 0) - (a.totalXp || 0));

    return list;
  }, [trainees, groupFilter, search]);

  const topThree = sortedTrainees.slice(0, 3);

  return (
    <div className="space-y-4 font-sans">
      {/* ========================================================
       * 1. HEADER (CLEAN & MINIMALIST)
       * ======================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              Community Standings
              <StatusPill color="amber" tone="translucent" className="text-[11px] font-medium">
                Ranked by XP
              </StatusPill>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live standings based purely on completed tasks, consistency streaks, and verified solves.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto font-mono text-xs">
          <span className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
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
            cfHandle={topThree[1].cfHandle}
            group={topThree[1].group}
            xp={topThree[1].totalXp}
          />
          <XpPodiumCard
            rank={1}
            name={topThree[0].name}
            cfHandle={topThree[0].cfHandle}
            group={topThree[0].group}
            xp={topThree[0].totalXp}
          />
          <XpPodiumCard
            rank={3}
            name={topThree[2].name}
            cfHandle={topThree[2].cfHandle}
            group={topThree[2].group}
            xp={topThree[2].totalXp}
          />
        </div>
      )}

      {/* ========================================================
       * 3. SIMPLE CONTROLS: SEARCH & GROUP FILTER
       * ======================================================== */}
      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Search bar */}
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by name or CF handle..."
            className="flex-1 max-w-sm"
            inputClassName="rounded-lg border-slate-200 bg-slate-50/50 py-2 font-mono text-slate-800 placeholder:text-slate-400 focus-visible:border-amber-500 focus-visible:ring-amber-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />

          {/* Group filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Group:</span>
            <Select value={groupFilter} onValueChange={setGroupFilter}>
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
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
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
          <TableBody className="divide-slate-100 dark:divide-slate-800/80">
            {sortedTrainees.map((trainee, idx) => {
              const rank = idx + 1;

              return (
                <TableRow
                  key={trainee.id}
                  className={cn(
                    "hover:bg-slate-50/70 dark:hover:bg-slate-800/40",
                    rank <= 3 && "bg-amber-50/20 dark:bg-amber-950/10"
                  )}
                >
                  {/* Rank */}
                  <TableCell className="px-4 py-3 text-center font-mono font-bold">
                    {rank <= 3 ? (
                      <RankMedal
                        rank={rank}
                        className={cn(
                          rank === 2 && "dark:bg-slate-700 dark:text-slate-100",
                          rank === 3 && "bg-amber-800 text-white"
                        )}
                      />
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">{rank}</span>
                    )}
                  </TableCell>

                  {/* Trainee: Name & Handle */}
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8 shrink-0 border border-slate-300 dark:border-slate-700">
                        <AvatarFallback className="bg-slate-200 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {trainee.name ? trainee.name.slice(0, 2).toUpperCase() : trainee.cfHandle.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                          {trainee.name}
                        </div>
                        <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400 truncate">
                          @{trainee.cfHandle}
                        </div>
                      </div>
                    </div>
                  </TableCell>

                  {/* Group */}
                  <TableCell className="px-4 py-3">
                    <StatusPill
                      color="slate"
                      className="border-slate-200 px-2.5 font-sans text-[11px] font-medium dark:border-slate-700 dark:bg-slate-800"
                    >
                      {trainee.group}
                    </StatusPill>
                  </TableCell>

                  {/* Total XP */}
                  <TableCell className="px-4 py-3 text-right font-mono">
                    <div className="inline-flex items-center gap-1.5 font-extrabold text-sm text-amber-600 dark:text-amber-400">
                      <Zap className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      <span>{trainee.totalXp.toLocaleString()} XP</span>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}

            {sortedTrainees.length === 0 && (
              <TableEmptyRow colSpan={4} className="py-10 text-slate-400">
                No trainees found matching your filter.
              </TableEmptyRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
