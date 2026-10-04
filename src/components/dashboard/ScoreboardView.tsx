// src/components/dashboard/ScoreboardView.tsx
"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cfRatingToRank, cn } from "@/lib/utils";
import {
  Trophy,
  Medal,
  Flame,
  Search,
  ExternalLink,
  ShieldCheck,
  Crown,
  Users,
} from "lucide-react";

export interface TraineeScoreboardRow {
  id: string;
  name: string;
  squadId: string | null;
  squadName: string | null;
  cfHandle: string | null;
  currentRating: number | null;
  maxRating: number | null;
  totalSolved: number;
  recentSolved: number;
}

export interface SquadScoreboardRow {
  id: string;
  name: string;
  description: string | null;
  mentorName: string;
  totalMembers: number;
  totalSolves: number;
  avgRating: number | null;
}

export function ScoreboardView({
  trainees,
  squads,
}: {
  trainees: TraineeScoreboardRow[];
  squads: SquadScoreboardRow[];
}) {
  const [search, setSearch] = useState("");
  const [selectedSquad, setSelectedSquad] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"rating" | "total" | "recent">("rating");

  // Filter and sort trainees
  const filteredTrainees = useMemo(() => {
    let list = [...trainees];

    if (selectedSquad !== "all") {
      list = list.filter((t) => t.squadId === selectedSquad);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          (t.cfHandle && t.cfHandle.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      if (sortBy === "rating") {
        const rA = a.currentRating ?? -1;
        const rB = b.currentRating ?? -1;
        if (rB !== rA) return rB - rA;
        return b.totalSolved - a.totalSolved;
      }
      if (sortBy === "total") {
        if (b.totalSolved !== a.totalSolved) return b.totalSolved - a.totalSolved;
        return (b.currentRating ?? -1) - (a.currentRating ?? -1);
      }
      if (sortBy === "recent") {
        if (b.recentSolved !== a.recentSolved) return b.recentSolved - a.recentSolved;
        return b.totalSolved - a.totalSolved;
      }
      return 0;
    });

    return list;
  }, [trainees, selectedSquad, search, sortBy]);

  // Squad rankings sorted by total solves
  const sortedSquads = useMemo(() => {
    return [...squads].sort((a, b) => {
      if (b.totalSolves !== a.totalSolves) return b.totalSolves - a.totalSolves;
      return (b.avgRating ?? -1) - (a.avgRating ?? -1);
    });
  }, [squads]);

  // Top 3 trainees for podium
  const topThree = filteredTrainees.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Trophy className="h-6 w-6 text-primary" />
            Community Scoreboard
          </h1>
          <p className="text-muted-foreground">
            Real-time rankings based on Codeforces ratings, total solves, and weekly momentum.
          </p>
        </div>
      </div>

      <Tabs defaultValue="trainees" className="space-y-6">
        <TabsList>
          <TabsTrigger value="trainees" className="flex items-center gap-1.5">
            <Medal className="h-4 w-4" />
            Trainees
          </TabsTrigger>
          <TabsTrigger value="squads" className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" />
            Groups
          </TabsTrigger>
        </TabsList>

        {/* ========================================================
         * TRAINEES TAB
         * ======================================================== */}
        <TabsContent value="trainees" className="space-y-6">
          {/* Top 3 Podium (when not filtered to empty) */}
          {topThree.length >= 2 && !search && selectedSquad === "all" && (
            <div className="grid gap-4 sm:grid-cols-3">
              {/* 2nd Place */}
              {topThree[1] && (
                <Card className="order-2 border-slate-300 bg-slate-50/50 sm:order-1 dark:border-slate-800 dark:bg-slate-900/30">
                  <CardHeader className="items-center pb-2 text-center">
                    <div className="relative mb-2">
                      <Avatar className="h-16 w-16 border-2 border-slate-400">
                        <AvatarFallback className="text-lg">
                          {topThree[1].name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-300 text-xs font-bold text-slate-800 shadow">
                        2
                      </span>
                    </div>
                    <CardTitle className="text-base">{topThree[1].name}</CardTitle>
                    <CardDescription className="text-xs">
                      {topThree[1].squadName ?? "Unassigned"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-1 text-center text-sm">
                    <p className="font-semibold">
                      {topThree[1].currentRating ? `${topThree[1].currentRating} rating` : "Unrated"}
                    </p>
                    <p className="text-xs text-muted-foreground">{topThree[1].totalSolved} solves</p>
                  </CardContent>
                </Card>
              )}

              {/* 1st Place */}
              {topThree[0] && (
                <Card className="order-1 border-amber-400 bg-amber-50/40 shadow-sm sm:order-2 dark:border-amber-700/60 dark:bg-amber-950/20">
                  <CardHeader className="items-center pb-2 text-center">
                    <Crown className="mb-1 h-6 w-6 text-amber-500" />
                    <div className="relative mb-2">
                      <Avatar className="h-20 w-20 border-2 border-amber-400">
                        <AvatarFallback className="text-xl">
                          {topThree[0].name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-amber-950 shadow">
                        1
                      </span>
                    </div>
                    <CardTitle className="text-lg font-bold">{topThree[0].name}</CardTitle>
                    <CardDescription className="text-xs">
                      {topThree[0].squadName ?? "Unassigned"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-1 text-center text-sm">
                    <p className="text-base font-bold text-amber-600 dark:text-amber-400">
                      {topThree[0].currentRating ? `${topThree[0].currentRating} rating` : "Unrated"}
                    </p>
                    <p className="text-xs text-muted-foreground">{topThree[0].totalSolved} total solves</p>
                  </CardContent>
                </Card>
              )}

              {/* 3rd Place */}
              {topThree[2] && (
                <Card className="order-3 border-amber-700/30 bg-amber-900/5 sm:order-3 dark:border-amber-800/40 dark:bg-amber-950/10">
                  <CardHeader className="items-center pb-2 text-center">
                    <div className="relative mb-2">
                      <Avatar className="h-16 w-16 border-2 border-amber-700/50">
                        <AvatarFallback className="text-lg">
                          {topThree[2].name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-amber-700 text-xs font-bold text-white shadow">
                        3
                      </span>
                    </div>
                    <CardTitle className="text-base">{topThree[2].name}</CardTitle>
                    <CardDescription className="text-xs">
                      {topThree[2].squadName ?? "Unassigned"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-1 text-center text-sm">
                    <p className="font-semibold">
                      {topThree[2].currentRating ? `${topThree[2].currentRating} rating` : "Unrated"}
                    </p>
                    <p className="text-xs text-muted-foreground">{topThree[2].totalSolved} solves</p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Filters Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search trainee or CF handle..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Group:</span>
                <Select value={selectedSquad} onValueChange={setSelectedSquad}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Groups</SelectItem>
                    {squads.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Sort:</span>
                <Select value={sortBy} onValueChange={(v) => setSortBy(v as "rating" | "total" | "recent")}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rating">CF Rating</SelectItem>
                    <SelectItem value="total">Total Solved</SelectItem>
                    <SelectItem value="recent">Past 7 Days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Leaderboard Table */}
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40">
                    <tr>
                      <th className="w-12 p-3 text-center font-medium">#</th>
                      <th className="p-3 text-left font-medium">Trainee</th>
                      <th className="p-3 text-left font-medium">Group</th>
                      <th className="p-3 text-left font-medium">Codeforces Handle</th>
                      <th className="p-3 text-right font-medium">Rating</th>
                      <th className="p-3 text-right font-medium">7 Days</th>
                      <th className="p-3 text-right font-medium">Total Solved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTrainees.map((trainee, idx) => {
                      const rank = idx + 1;
                      const rankInfo = cfRatingToRank(trainee.currentRating);
                      return (
                        <tr key={trainee.id} className="border-b transition-colors hover:bg-muted/30 last:border-0">
                          <td className="p-3 text-center font-semibold text-muted-foreground">
                            {rank === 1 ? (
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-amber-950">
                                1
                              </span>
                            ) : rank === 2 ? (
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-300 text-xs font-bold text-slate-800">
                                2
                              </span>
                            ) : rank === 3 ? (
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-700 text-xs font-bold text-white">
                                3
                              </span>
                            ) : (
                              rank
                            )}
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar className="h-8 w-8">
                                <AvatarFallback className="text-xs">
                                  {trainee.name.slice(0, 2).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium leading-none">{trainee.name}</p>
                              </div>
                            </div>
                          </td>
                          <td className="p-3">
                            {trainee.squadName ? (
                              <Badge variant="secondary" className="font-normal">
                                {trainee.squadName}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="p-3">
                            {trainee.cfHandle ? (
                              <div className="flex items-center gap-2">
                                <a
                                  href={`https://codeforces.com/profile/${trainee.cfHandle}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={cn("inline-flex items-center gap-1 font-mono font-bold text-xs hover:underline", rankInfo.colorClass)}
                                >
                                  {trainee.cfHandle}
                                  <ExternalLink className="h-3 w-3 opacity-60" />
                                </a>
                                <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 font-medium", rankInfo.colorClass)}>
                                  {rankInfo.title}
                                </Badge>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">Not linked</span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <span className="font-semibold">
                              {trainee.currentRating ?? "—"}
                            </span>
                            {trainee.maxRating && (
                              <span className="ml-1 text-xs text-muted-foreground">
                                (max {trainee.maxRating})
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            {trainee.recentSolved > 0 ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                                <Flame className="h-3.5 w-3.5 text-orange-500" />
                                +{trainee.recentSolved}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">0</span>
                            )}
                          </td>
                          <td className="p-3 text-right font-bold">
                            {trainee.totalSolved}
                          </td>
                        </tr>
                      );
                    })}

                    {filteredTrainees.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                          No trainees found matching the selected filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========================================================
         * GROUPS TAB
         * ======================================================== */}
        <TabsContent value="squads" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Group Rankings</CardTitle>
              <CardDescription>
                Training groups ranked by combined problem solves and average member rating.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40">
                    <tr>
                      <th className="w-12 p-3 text-center font-medium">#</th>
                      <th className="p-3 text-left font-medium">Group</th>
                      <th className="p-3 text-left font-medium">Mentor</th>
                      <th className="p-3 text-right font-medium">Trainees</th>
                      <th className="p-3 text-right font-medium">Avg Rating</th>
                      <th className="p-3 text-right font-medium">Total Solves</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedSquads.map((squad, idx) => {
                      const rank = idx + 1;
                      const rankInfo = cfRatingToRank(squad.avgRating);
                      return (
                        <tr key={squad.id} className="border-b transition-colors hover:bg-muted/30 last:border-0">
                          <td className="p-3 text-center font-semibold text-muted-foreground">
                            {rank === 1 ? (
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-amber-950">
                                1
                              </span>
                            ) : rank === 2 ? (
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-300 text-xs font-bold text-slate-800">
                                2
                              </span>
                            ) : rank === 3 ? (
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-700 text-xs font-bold text-white">
                                3
                              </span>
                            ) : (
                              rank
                            )}
                          </td>
                          <td className="p-3">
                            <p className="font-semibold">{squad.name}</p>
                            {squad.description && (
                              <p className="text-xs text-muted-foreground line-clamp-1">{squad.description}</p>
                            )}
                          </td>
                          <td className="p-3">
                            <span className="font-medium text-muted-foreground">{squad.mentorName}</span>
                          </td>
                          <td className="p-3 text-right">
                            <span className="inline-flex items-center gap-1 font-medium">
                              <Users className="h-3.5 w-3.5 text-muted-foreground" />
                              {squad.totalMembers}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            {squad.avgRating ? (
                              <span className={cn("font-semibold", rankInfo.colorClass)}>
                                {squad.avgRating}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="p-3 text-right font-bold">
                            {squad.totalSolves}
                          </td>
                        </tr>
                      );
                    })}

                    {sortedSquads.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">
                          No groups created yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
