// src/components/dashboard/ScoreboardView.tsx
"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { SearchInput } from "@/components/forms/search-input";
import { RankMedal } from "@/components/data-display/rank-medal";
import { PodiumCard } from "@/components/data-display/podium-card";
import { TableEmptyRow } from "@/components/feedback/empty-state";
import { cfRatingToRank, cn } from "@/lib/utils";
import {
  Trophy,
  Medal,
  Flame,
  ExternalLink,
  ShieldCheck,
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
  const [sortBy, setSortBy] = useState<"rating" | "total" | "recent">("total");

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
                <PodiumCard
                  rank={2}
                  name={topThree[1].name}
                  squadName={topThree[1].squadName ?? "Unassigned"}
                  ratingText={
                    topThree[1].currentRating ? `${topThree[1].currentRating} rating` : "Unrated"
                  }
                  solvesText={`${topThree[1].totalSolved} solves`}
                />
              )}

              {/* 1st Place */}
              {topThree[0] && (
                <PodiumCard
                  rank={1}
                  name={topThree[0].name}
                  squadName={topThree[0].squadName ?? "Unassigned"}
                  ratingText={
                    topThree[0].currentRating ? `${topThree[0].currentRating} rating` : "Unrated"
                  }
                  solvesText={`${topThree[0].totalSolved} total solves`}
                />
              )}

              {/* 3rd Place */}
              {topThree[2] && (
                <PodiumCard
                  rank={3}
                  name={topThree[2].name}
                  squadName={topThree[2].squadName ?? "Unassigned"}
                  ratingText={
                    topThree[2].currentRating ? `${topThree[2].currentRating} rating` : "Unrated"
                  }
                  solvesText={`${topThree[2].totalSolved} solves`}
                />
              )}
            </div>
          )}

          {/* Filters Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search trainee or CF handle..."
              className="flex-1 sm:max-w-xs"
            />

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
              <Table className="text-sm">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12 p-3 text-center font-medium">
                      #
                    </TableHead>
                    <TableHead className="p-3 font-medium">Trainee</TableHead>
                    <TableHead className="p-3 font-medium">Group</TableHead>
                    <TableHead className="p-3 font-medium">Codeforces Handle</TableHead>
                    <TableHead className="p-3 text-right font-medium">Rating</TableHead>
                    <TableHead className="p-3 text-right font-medium">7 Days</TableHead>
                    <TableHead className="p-3 text-right font-medium">Total Solved</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y-0">
                  {filteredTrainees.map((trainee, idx) => {
                    const rank = idx + 1;
                    const rankInfo = cfRatingToRank(trainee.currentRating);
                    return (
                      <TableRow key={trainee.id} className="last:border-0">
                        <TableCell className="p-3 text-center font-semibold text-muted-foreground">
                          {rank <= 3 ? <RankMedal rank={rank} /> : rank}
                        </TableCell>
                        <TableCell className="p-3">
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
                        </TableCell>
                        <TableCell className="p-3">
                          {trainee.squadName ? (
                            <Badge variant="secondary" className="font-normal">
                              {trainee.squadName}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="p-3">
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
                        </TableCell>
                        <TableCell className="p-3 text-right">
                          <span className="font-semibold">
                            {trainee.currentRating ?? "—"}
                          </span>
                          {trainee.maxRating && (
                            <span className="ml-1 text-xs text-muted-foreground">
                              (max {trainee.maxRating})
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="p-3 text-right">
                          {trainee.recentSolved > 0 ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                              <Flame className="h-3.5 w-3.5 text-orange-500" />
                              +{trainee.recentSolved}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </TableCell>
                        <TableCell className="p-3 text-right font-bold">
                          {trainee.totalSolved}
                        </TableCell>
                      </TableRow>
                    );
                  })}

                  {filteredTrainees.length === 0 && (
                    <TableEmptyRow colSpan={7} className="text-sm">
                      No trainees found matching the selected filters.
                    </TableEmptyRow>
                  )}
                </TableBody>
              </Table>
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
              <Table className="text-sm">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12 p-3 text-center font-medium">
                      #
                    </TableHead>
                    <TableHead className="p-3 font-medium">Group</TableHead>
                    <TableHead className="p-3 text-right font-medium">Trainees</TableHead>
                    <TableHead className="p-3 text-right font-medium">Avg Rating</TableHead>
                    <TableHead className="p-3 text-right font-medium">Total Solves</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y-0">
                  {sortedSquads.map((squad, idx) => {
                    const rank = idx + 1;
                    const rankInfo = cfRatingToRank(squad.avgRating);
                    return (
                      <TableRow key={squad.id} className="last:border-0">
                        <TableCell className="p-3 text-center font-semibold text-muted-foreground">
                          {rank <= 3 ? <RankMedal rank={rank} /> : rank}
                        </TableCell>
                        <TableCell className="p-3">
                          <p className="font-semibold">{squad.name}</p>
                          {squad.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1">{squad.description}</p>
                          )}
                        </TableCell>
                        <TableCell className="p-3 text-right">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" />
                            {squad.totalMembers}
                          </span>
                        </TableCell>
                        <TableCell className="p-3 text-right">
                          {squad.avgRating ? (
                            <span className={cn("font-semibold", rankInfo.colorClass)}>
                              {squad.avgRating}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="p-3 text-right font-bold">
                          {squad.totalSolves}
                        </TableCell>
                      </TableRow>
                    );
                  })}

                  {sortedSquads.length === 0 && (
                    <TableEmptyRow colSpan={5} className="text-sm">
                      No groups created yet.
                    </TableEmptyRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
