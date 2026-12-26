// src/components/codeforces/CodeforcesSidebar.tsx
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { type NavTab } from "@/types";
import { displayNameClass } from "@/lib/community-title";
import { deriveSquadLevel } from "@/lib/squad-level";
import { isStaff } from "@/lib/roles";
import { placesByXp } from "@/lib/standings";
import { cn } from "@/lib/utils";
import { Trophy, BellRing, MapPin } from "lucide-react";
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
import { EmptyState } from "@/components/feedback/empty-state";
import { formatServerTime } from "@/lib/server-time";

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
  /** Drives the name colour, exactly like the profile and the standings. */
  cfRating: number | null;
  /** The community-role colour key, when the account holds one. */
  titleColor: string | null;
  totalXp: number;
}

interface TrainingRoomRow {
  id: string;
  name: string;
  roomNumber: string;
  building: string;
  days: string;
  hours: string;
  assignedGroupName: string;
  isOnline: boolean;
  meetingUrl: string | null;
}

interface AttentionRow {
  id: string;
  label: string;
  title: string;
  url: string | null;
  startsAt: string;
  note: string | null;
}

// Rows in the sidebar's "Top rated"-style card. Asking the feed for exactly this
// many keeps it from shipping the whole roster a second time.
const TOP_ROWS = 5;

/** Codeforces' own shape: "12:26:14", and days once the wait is longer than one. */
function formatCountdown(msLeft: number): string {
  const total = Math.max(0, Math.floor(msLeft / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return days > 0 ? `${days} ${days === 1 ? "day" : "days"} ${clock}` : clock;
}

export function CodeforcesSidebar({
  onNavigateTab,
}: CodeforcesSidebarProps) {
  const [topTrainees, setTopTrainees] = useState<TopTrainee[]>([]);
  const [rooms, setRooms] = useState<TrainingRoomRow[]>([]);
  const [attention, setAttention] = useState<AttentionRow[]>([]);
  // One clock for the whole column, ticking once a second, so every countdown
  // moves together instead of each row running its own timer.
  const [now, setNow] = useState(() => Date.now());
  const { data: session } = useSession();
  // The API already scopes the list — staff get every room, a trainee only his
  // own — this only decides how the card is labelled.
  const seesEveryRoom = isStaff(session?.user?.role);

  useEffect(() => {
    const fetchJson = async (url: string) => {
      const response = await fetch(url);
      if (!response.ok) return {};
      return response.json().catch(() => ({}));
    };

    Promise.all([
      fetchJson(`/api/scoreboard?limit=${TOP_ROWS}`),
      fetchJson("/api/rooms"),
      fetchJson("/api/attention"),
    ])
      .then(([scoreboard, roomData, attentionData]) => {
        setTopTrainees(Array.isArray(scoreboard.trainees) ? scoreboard.trainees.slice(0, TOP_ROWS) : []);
        setRooms(Array.isArray(roomData.rooms) ? roomData.rooms : []);
        setAttention(Array.isArray(attentionData.items) ? attentionData.items : []);
      })
      .catch((error) => console.error("Failed to load community sidebar data:", error));
  }, []);

  useEffect(() => {
    if (attention.length === 0) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [attention.length]);

  const topPlaces = placesByXp(topTrainees);

  // A row drops out the second its contest starts; the next one takes its place.
  const upcoming = attention
    .map((item) => ({ ...item, msLeft: new Date(item.startsAt).getTime() - now }))
    .filter((item) => item.msLeft > 0)
    .slice(0, 3);

  return (
    <aside className="w-full space-y-5 font-sans text-xs">
      {/* ========================================================
       * 1. PAY ATTENTION — THE NEXT CONTEST OR DEADLINE
       * ======================================================== */}
      {/* No rows, no card: an empty "Pay attention" box is noise, not a heads-up. */}
      {upcoming.length > 0 && (
        <Roundbox
          title={
            <span className="flex items-center gap-1.5">
              <BellRing className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
              <span>Pay attention</span>
            </span>
          }
          bodyClassName="space-y-4 p-3 text-center sm:p-3"
        >
          {upcoming.map((item) => (
            <div key={item.id} className="space-y-1">
              <p className="text-sm font-bold text-gray-800 dark:text-zinc-100">{item.label}</p>
              <p className="text-sm font-bold text-gray-900 dark:text-gray-50">{item.title}</p>
              <p
                className="font-mono text-base font-bold text-gray-600 dark:text-zinc-300"
                title={formatServerTime(new Date(item.startsAt), { includeDate: true })}
              >
                {formatCountdown(item.msLeft)}
              </p>
              {item.url && (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cf-nav-tab inline-block text-sm font-bold text-sky-700 hover:underline dark:text-sky-400"
                >
                  Register now »
                </a>
              )}
              {item.note && (
                <p className="text-[10px] text-gray-500 dark:text-zinc-500">{item.note}</p>
              )}
            </div>
          ))}
        </Roundbox>
      )}

      {/* ========================================================
       * 2. TOP COMMUNITY TRAINEES (STRICTLY BY XP)
       * ======================================================== */}
      <Roundbox
        title={
          <span className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
            <span> Top Trainees </span>
          </span>
        }
        aside={<span className="font-mono text-[10px] text-gray-500 dark:text-zinc-300">Top {TOP_ROWS}</span>}
        bodyClassName="p-0 sm:p-0"
      >
        {/* One compact line per trainee — plain rank number, small photo, user,
         *  right-aligned value — the shape of Codeforces' "Top rated" list. */}
        <Table className="table-fixed text-left text-sm">
          <TableHeader>
            <TableRow className="border-gray-200 bg-gray-100/70 text-xs text-gray-500 hover:bg-gray-100/70 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-gray-400 dark:hover:bg-zinc-800/40">
              <TableHead className="w-9 border-gray-200 px-2 py-2 text-center font-mono font-medium text-gray-500 dark:border-zinc-800 dark:text-gray-400">
                #
              </TableHead>
              <TableHead className="border-gray-200 px-2 py-2 font-medium text-gray-500 dark:border-zinc-800 dark:text-gray-400">
                User
              </TableHead>
              <TableHead className="w-16 border-gray-200 px-2 py-2 text-right font-mono font-medium text-gray-500 dark:border-zinc-800 dark:text-gray-400">
                XP
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-gray-100 dark:divide-zinc-800/60">
            {topTrainees.map((trainee) => {
              const place = topPlaces.get(trainee.id);
              return (
              <TableRow
                key={trainee.id}
                className={cn(
                  "border-b-0 hover:bg-gray-50 dark:hover:bg-zinc-800/50",
                  place === 1 && "bg-amber-50/40 dark:bg-amber-400/[0.06]"
                )}
              >
                <TableCell className="px-2 py-2.5 text-center font-mono text-xs text-gray-500 dark:text-zinc-500">
                  {place && place <= 3 ? (
                    <span
                      className={cn(
                        "inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold",
                        place === 1 &&
                          "bg-amber-400/25 text-amber-600 ring-1 ring-amber-400/60 dark:text-amber-300",
                        place === 2 &&
                          "bg-sky-300/20 text-slate-600 ring-1 ring-sky-300/55 dark:text-cyan-200",
                        place === 3 &&
                          "bg-orange-400/20 text-orange-700 ring-1 ring-orange-400/50 dark:text-orange-300"
                      )}
                    >
                      {place}
                    </span>
                  ) : (
                    place ?? "–"
                  )}
                </TableCell>
                <TableCell className="px-2 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Link
                      href={`/profile/${encodeURIComponent(trainee.username)}`}
                      title={`${trainee.name}'s profile`}
                      className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                    >
                      <Avatar className="h-6 w-6 border border-gray-200 dark:border-zinc-700">
                        <AvatarImage
                          src={trainee.image || trainee.cfAvatar || undefined}
                          alt={`${trainee.name}'s profile photo`}
                          loading="lazy"
                          decoding="async"
                        />
                        <AvatarFallback className="bg-gray-100 font-mono text-[10px] font-bold text-gray-500 dark:bg-zinc-800 dark:text-zinc-400">
                          {trainee.name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    {/* The name is what the community reads, so it keeps its full
                     *  width; a long handle is the thing that truncates. */}
                    <Link
                      href={`/profile/${encodeURIComponent(trainee.username)}`}
                      className={cn(
                        "cf-nav-tab min-w-0 flex-none max-w-full truncate text-sm font-bold hover:underline",
                        displayNameClass(trainee.username, trainee.cfRating, trainee.titleColor)
                      )}
                    >
                      {trainee.name}
                    </Link>
            
                  </div>
                </TableCell>
                <TableCell className="px-2 py-2.5 text-right font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
                  {trainee.totalXp.toLocaleString()}
                </TableCell>
              </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <div className="p-2.5 bg-gray-50 dark:bg-zinc-800/30 text-center border-t border-gray-200 dark:border-zinc-800">
          <Button
            variant="link"
            onClick={() => onNavigateTab?.("SCOREBOARD")}
            className="h-auto p-0 text-xs font-bold text-sky-600 dark:text-sky-400"
          >
            View Full Scoreboard
          </Button>
        </div>
      </Roundbox>

      {/* ========================================================
       * 3. COMMUNITY TRAINING ROOMS
       * ======================================================== */}
      <Roundbox
        title={
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Training Rooms</span>
          </span>
        }
        aside={
          <span className="text-[10px] text-gray-500 dark:text-zinc-300">
            {seesEveryRoom ? `${rooms.length} Rooms` : "Your room"}
          </span>
        }
        bodyClassName="space-y-2.5 p-3 sm:p-3 text-[11px]"
      >
        {/* Staff see every group's room, so this scrolls instead of growing the
         *  column; a trainee only ever has the one card here. */}
        <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
          {rooms.map((room) => {
            const level = deriveSquadLevel(room.assignedGroupName);
            return (
              <div
                key={room.id}
                className="rounded-md border border-sky-200/60 bg-sky-50/50 p-2.5 dark:border-sky-900/40 dark:bg-sky-950/20"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-extrabold text-sky-800 dark:text-sky-300">
                    {room.name}
                  </span>
                  <span className="shrink-0 font-mono text-sm font-extrabold text-sky-700 dark:text-sky-400">
                    {room.roomNumber === room.name ? null : room.roomNumber}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-gray-700 dark:text-zinc-200">
                  {room.assignedGroupName}
                  {level !== null && !room.assignedGroupName.includes(`Level ${level}`) ? ` — Level ${level}` : ""}
                </p>
                <p className="mt-1 text-[11px] text-gray-600 dark:text-zinc-300">
                  {room.days} · {room.hours}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400">{room.building}</p>
                {room.isOnline && room.meetingUrl && (
                  <a
                    href={room.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cf-nav-tab mt-1 inline-block text-xs font-bold text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Join the meeting »
                  </a>
                )}
              </div>
            );
          })}
        </div>
        {rooms.length === 0 && (
          <EmptyState
            title={
              seesEveryRoom
                ? "No training rooms published."
                : "No room is assigned to your group yet."
            }
            className="p-2"
          />
        )}
      </Roundbox>

    </aside>
  );
}
