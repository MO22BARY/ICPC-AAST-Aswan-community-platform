// src/components/codeforces/CodeforcesSidebar.tsx
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { type NavTab } from "@/types";
import { Trophy, AlertCircle, Zap, MapPin } from "lucide-react";
import { Roundbox } from "@/components/layout/roundbox";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import { RankMedal } from "@/components/data-display/rank-medal";
import { EmptyState } from "@/components/feedback/empty-state";
import { podiumFrameClass } from "@/lib/podium-frame";
import { cn } from "@/lib/utils";

interface CodeforcesSidebarProps {
  onNavigateTab?: (tab: NavTab) => void;
}

interface TopTrainee {
  id: string;
  username: string;
  name: string;
  image: string | null;
  cfAvatar: string;
  cfHandle: string;
  totalXp: number;
}

export function CodeforcesSidebar({
  onNavigateTab,
}: CodeforcesSidebarProps) {
  const [topTrainees, setTopTrainees] = useState<TopTrainee[]>([]);
  const [rooms, setRooms] = useState<Array<{ id: string; assignedGroupName: string; roomNumber: string; days: string; hours: string }>>([]);

  useEffect(() => {
    Promise.all([
      // This card paints five rows, so it asks the feed for five instead of
      // pulling (and discarding) the whole roster next to the standings table.
      fetch("/api/scoreboard?limit=5").then((response) => response.json()),
      fetch("/api/rooms").then((response) => response.json()),
    ])
      .then(([scoreboard, roomData]) => {
        setTopTrainees(Array.isArray(scoreboard.trainees) ? scoreboard.trainees.slice(0, 5) : []);
        setRooms(Array.isArray(roomData.rooms) ? roomData.rooms.slice(0, 3) : []);
      })
      .catch((error) => console.error("Failed to load community sidebar data:", error));
  }, []);

  return (
    <aside className="w-full space-y-4 font-sans text-xs">
      {/* ========================================================
       * 1. TOP COMMUNITY TRAINEES (STRICTLY BY XP)
       * ======================================================== */}
      <Roundbox
        title={
          <span className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
            <span> Top Trainees </span>
          </span>
        }
        aside={<span className="font-semibold text-amber-600 dark:text-amber-400">XP</span>}
        bodyClassName="p-0 sm:p-0"
      >
        <Table className="text-left text-xs">
          <TableHeader>
            <TableRow className="border-gray-200 bg-gray-100/70 text-[11px] text-gray-500 hover:bg-gray-100/70 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-gray-400 dark:hover:bg-zinc-800/40">
              <TableHead className="w-8 border-gray-200 px-3 py-1.5 text-center font-mono font-medium text-gray-500 dark:border-zinc-800 dark:text-gray-400">
                #
              </TableHead>
              <TableHead className="border-gray-200 px-2 py-1.5 font-medium text-gray-500 dark:border-zinc-800 dark:text-gray-400">
                Trainee
              </TableHead>
              <TableHead className="border-gray-200 px-3 py-1.5 text-right font-mono font-medium text-gray-500 dark:border-zinc-800 dark:text-gray-400">
                Total XP
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-gray-100 font-mono dark:divide-zinc-800/60">
            {topTrainees.map((trainee, idx) => {
              const rank = idx + 1;
              return (
                <TableRow
                  key={trainee.id}
                  className="border-b-0 hover:bg-amber-50/40 dark:hover:bg-zinc-800/50"
                >
                  <TableCell className="py-2 px-3 text-center">
                    {rank <= 3 ? (
                      <RankMedal
                        rank={rank}
                        className={`h-4 w-4 text-[10px] ${
                          rank === 3 ? "bg-amber-800 text-white" : ""
                        }`}
                      />
                    ) : (
                      <span className="text-gray-400 text-[11px]">{rank}</span>
                    )}
                  </TableCell>
                  <TableCell className="py-2 px-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar
                        className={cn(
                          "h-6 w-6 shrink-0 border border-gray-200 dark:border-zinc-700",
                          podiumFrameClass(rank)
                        )}
                      >
                        <AvatarImage
                          src={trainee.image || trainee.cfAvatar || undefined}
                          alt={`${trainee.name}'s profile photo`}
                          loading="lazy"
                          decoding="async"
                        />
                        <AvatarFallback className="bg-gray-100 font-mono text-[9px] font-bold text-gray-500 dark:bg-zinc-800 dark:text-zinc-400">
                          {trainee.name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <Link
                          href={`/profile/${encodeURIComponent(trainee.username)}`}
                          className="cf-nav-tab block truncate text-xs font-bold text-gray-900 hover:text-sky-600 dark:text-gray-100 dark:hover:text-sky-400"
                        >
                          {trainee.name}
                        </Link>
                        {trainee.cfHandle ? (
                          <CfHandleLink
                            handle={trainee.cfHandle}
                            className="text-[10px] text-sky-600 dark:text-sky-400"
                          />
                        ) : (
                          <div className="text-[10px] text-gray-400 dark:text-zinc-500 truncate">
                            Not linked
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-2 px-3 text-right">
                    <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                      <Zap className="w-3 h-3 fill-amber-500 text-amber-600 dark:fill-amber-400 dark:text-amber-400" />
                      <span>{trainee.totalXp.toLocaleString()}</span>
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <div className="p-2 bg-gray-50 dark:bg-zinc-800/30 text-center border-t border-gray-200 dark:border-zinc-800">
          <Button
            variant="link"
            onClick={() => onNavigateTab?.("SCOREBOARD")}
            className="h-auto p-0 text-[11px] font-bold text-sky-600 dark:text-sky-400"
          >
            View Full Scoreboard
          </Button>
        </div>
      </Roundbox>

      {/* ========================================================
       * 2. COMMUNITY TRAINING ROOMS
       * ======================================================== */}
      <Roundbox
        title={
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Training Rooms</span>
          </span>
        }
        aside={<span className="text-[10px]">{rooms.length} Rooms</span>}
        bodyClassName="space-y-2.5 p-3 sm:p-0 text-[11px]"
      >
        {rooms.map((room) => (
          <div key={room.id} className="p-2 rounded bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200/60 dark:border-sky-900/40">
            <div className="font-bold text-sky-800 dark:text-sky-300 flex items-center justify-between">
              <span>{room.assignedGroupName}</span>
              <span className="font-mono text-[10px]">{room.roomNumber}</span>
            </div>
            <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">{room.days} {room.hours}</div>
          </div>
        ))}
        {rooms.length === 0 && (
          <EmptyState title="No training rooms published." className="p-2" />
        )}
      </Roundbox>

      {/* ========================================================
       * 3. COMMUNITY NOTICE
       * ======================================================== */}
      <Roundbox
        title={
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Notice</span>
          </span>
        }
        bodyClassName="space-y-1.5 p-3 sm:p-2 text-[11px] leading-relaxed text-gray-600 dark:text-gray-300"
      >
        <p>
          Welcome to the ICPC AAST Aswan community! Submit weekly sheets on Codeforces to earn XP and qualify for official contest teams.
        </p>
        <div className="pt-1.5 border-t border-gray-100 dark:border-zinc-800 text-[10px] text-gray-400">
          ICPC AAST Aswan Community
        </div>
      </Roundbox>
    </aside>
  );
}
