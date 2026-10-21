// src/components/codeforces/CodeforcesMainStream.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { getRankTier } from "@/lib/codeforces-data";
import {
  TraineeMasterRecord,
  TrainingGroup,
} from "@/lib/master-plan-data";
import { CommunityAnnouncement } from "@/lib/announcements-store";
import { type NavTab } from "@/types";
import { canTakeAttendance } from "@/lib/roles";
import { MasterScoreboard } from "@/components/master-plan/MasterScoreboard";
import { DailyPuzzleCard } from "@/components/master-plan/DailyPuzzleCard";
import { HandleVerificationWizard } from "@/components/master-plan/HandleVerificationWizard";
import {
  Trophy,
  Users,
  Check,
  ArrowUp,
  ArrowDown,
  MessageSquare,
  Clock,
  ExternalLink,
  ChevronRight,
  BookOpen,
  Award,
  Zap,
  ShieldCheck,
  Calendar,
  Sparkles,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/data-display/status-pill";
import { EmptyState } from "@/components/feedback/empty-state";

interface CodeforcesMainStreamProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  searchQuery?: string;
}

export function CodeforcesMainStream({
  activeTab,
  onTabChange,
  searchQuery = "",
}: CodeforcesMainStreamProps) {
  const { data: session } = useSession();
  // Master Plan State
  const [trainees, setTrainees] = useState<TraineeMasterRecord[]>([]);
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [solvedPuzzleIds, setSolvedPuzzleIds] = useState<string[]>([]);
  const [announcements, setAnnouncements] = useState<CommunityAnnouncement[]>([]);

  useEffect(() => {
    fetch("/api/announcements")
      .then((response) => response.json())
      .then((data) => {
        if (Array.isArray(data.announcements)) {
          setAnnouncements(data.announcements.map((announcement: CommunityAnnouncement & { createdAt: string }) => ({
            ...announcement,
            date: new Date(announcement.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
          })));
        }
      })
      .catch((error) => console.error("Failed to load announcements:", error));
  }, []);

  // Synchronize real squads and trainees from database
  useEffect(() => {
    async function loadRealData() {
      try {
        const [squadsRes, usersRes] = await Promise.all([
          fetch("/api/squads").then((r) => r.json()).catch(() => ({ squads: [] })),
          fetch("/api/scoreboard").then((r) => r.json()).catch(() => ({ trainees: [] })),
        ]);
        if (squadsRes.squads && squadsRes.squads.length > 0) {
          setGroups(
            squadsRes.squads.map((s: any) => ({
              id: s.id,
              name: s.name,
              room: s.room || "Unassigned",
              description: s.description || "",
              level: s.level ?? null,
            }))
          );
        }
        if (usersRes.trainees && usersRes.trainees.length > 0) {
          const mapped: TraineeMasterRecord[] = usersRes.trainees.map((u: any) => {
            // /api/scoreboard already flattens the squad to its name in `group`.
            const squadName = u.group || u.squad?.name || "Unassigned";
            return {
              id: u.id,
              name: u.name || "Trainee",
              email: u.email,
              role: "TRAINEE",
              squad: squadName,
              group: squadName,
              room: u.room || "Unassigned",
              level: u.level ?? null,
              cfHandle: u.cfHandle || "",
              cfAvatar: u.cfAvatar || "",
              cfRating: u.cfRating || 0,
              cfRank: u.cfRank || "Unrated",
              isVerified: Boolean(u.isVerified),
              attendanceXp: u.attendanceXp || 0,
              sheetsXp: u.sheetsXp || 0,
              contestsXp: u.contestsXp || 0,
              dailyPuzzleXp: u.dailyPuzzleXp || 0,
              learningHubXp: u.learningHubXp || 0,
              totalXp: u.totalXp || 0,
              sessionsAttended: u.sessionsAttended || 0,
              sheetsCompleted: u.sheetsCompleted || 0,
              contestsJoined: u.contestsJoined || 0,
              puzzlesSolved: u.puzzlesSolved || 0,
              materialsChecked: u.materialsChecked || 0,
            };
          });
          setTrainees(mapped);
        }
      } catch (e) {
        console.error("Failed to load real squads/users in MainStream", e);
      }
    }
    loadRealData();
  }, []);

  // Marks today's puzzle answered in this browser session. The server grades
  // the answer and owns XP idempotency; this only drives the local UI state.
  const handleSolvePuzzle = (puzzleId: string) => {
    if (solvedPuzzleIds.includes(puzzleId)) return;
    setSolvedPuzzleIds((prev) => [...prev, puzzleId]);
  };

  return (
    <div className="w-full space-y-5 font-sans">
      {/* ========================================================
       * 1. TAB: HOME (OVERVIEW & QUICK COMMUNITY CARDS)
       * ======================================================== */}
      {activeTab === "HOME" && (
        <div className="space-y-5">
          {/* Database-backed training groups */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Community Training Groups & Labs
              </h3>
              <span className="text-[11px] font-mono text-gray-400">{groups.length} Active Groups</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {groups.map((group) => (
                <div key={group.id} className="p-3.5 rounded border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs space-y-2">
                  <div className="font-bold text-gray-900 dark:text-gray-100">{group.name}</div>
                  <p className="text-[11px] text-gray-600 dark:text-gray-400">{group.description || "No description published."}</p>
                </div>
              ))}
              {groups.length === 0 && (
                <EmptyState
                  title="No training groups published yet."
                  className="p-1 font-normal"
                />
              )}
            </div>
          </div>

          {/* Community Announcements & Updates */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-zinc-800 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                → Announcements &amp; Training Updates
              </h3>
              <span className="text-[11px] font-mono text-gray-400">ICPC AAST Aswan</span>
            </div>

            {announcements.map((ann) => (
              <article
                key={ann.id}
                className={`rounded border bg-white dark:bg-zinc-900 shadow-xs overflow-hidden transition-[color,background-color,border-color,box-shadow,transform] ${
                  ann.isPinned
                    ? "border-amber-300 dark:border-amber-800/80"
                    : "border-gray-300 dark:border-zinc-700"
                }`}
              >
                <div className="bg-[#f8f8f8] dark:bg-zinc-800/80 px-4 py-2.5 border-b border-gray-300 dark:border-zinc-700 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {ann.isPinned && (
                      <StatusPill
                        color="amber"
                        className="rounded border-0 px-1.5 dark:bg-amber-900/60"
                      >
                        PINNED
                      </StatusPill>
                    )}
                    <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                      {ann.title}
                    </h2>
                  </div>
                  <StatusPill
                    color="blue"
                    className="rounded border-0 bg-blue-100 dark:bg-blue-900/60"
                  >
                    {ann.category}
                  </StatusPill>
                </div>

                <div className="px-4 py-2 text-[11px] text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-zinc-800/60 flex items-center justify-between">
                  <div>
                    <span>By</span>{" "}
                    <span className="font-bold text-blue-600 dark:text-sky-400 font-mono">
                      {ann.author}
                    </span>{" "}
                    <span>· {ann.date} {ann.location ? `· ${ann.location}` : ""}</span>
                  </div>
                </div>

                <div className="p-4 text-xs text-gray-700 dark:text-gray-300 leading-relaxed space-y-2 whitespace-pre-line">
                  <p>{ann.content}</p>

                  {ann.actionLabel && (
                    <div className="pt-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          if (ann.actionTab) {
                            onTabChange(ann.actionTab as NavTab);
                          }
                        }}
                        className="h-auto cursor-pointer rounded border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-700 shadow-none hover:bg-amber-500/20 hover:text-amber-700 dark:text-amber-300 dark:hover:text-amber-300"
                      >
                        <Trophy className="w-3.5 h-3.5 text-amber-500" />
                        <span>{ann.actionLabel}</span>
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================
       * 2. TAB: ATTENDANCE (ADMIN ONLY)
       * Attendance is recorded on /admin/attendance, the DB-backed screen that
       * loads real sessions and writes through /api/attendance. This tab links
       * to it rather than hosting a second copy with no session data.
       * ======================================================== */}
      {activeTab === "ATTENDANCE" && canTakeAttendance(session?.user?.role) && (
        <div className="rounded-lg border border-gray-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-3 font-sans">
          <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
            Attendance is taken in the admin dashboard
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Mark presence, activity and bootcamp tiers against the saved training sessions — XP is written to the ledger from there.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/attendance" className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600" />
              <span>Open attendance</span>
            </Link>
          </Button>
        </div>
      )}

      {/* ========================================================
       * 3. TAB: SCOREBOARD (COMMUNITY LEADERBOARD)
       * ======================================================== */}
      {activeTab === "SCOREBOARD" && (
        <MasterScoreboard
          trainees={trainees}
          onOpenAttendance={() => onTabChange("ATTENDANCE")}
          onOpenVerify={() => onTabChange("VERIFY_HANDLE")}
          onOpenPuzzle={() => onTabChange("DAILY_PUZZLE")}
        />
      )}

      {/* ========================================================
       * 4. TAB: DAILY PUZZLE (لغز اليوم - Trainee Only)
       * ======================================================== */}
      {activeTab === "DAILY_PUZZLE" && (
        canTakeAttendance(session?.user?.role) ? (
          <div className="rounded-lg border border-gray-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-3 font-sans">
            <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
              Daily Puzzle is for Trainees Only
            </h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Daily Puzzle challenges are designed exclusively for trainees to play and earn XP. This page is removed from the admin role.
            </p>
          </div>
        ) : (
          <DailyPuzzleCard
            onSolvePuzzle={handleSolvePuzzle}
            solvedPuzzleIds={solvedPuzzleIds}
          />
        )
      )}

      {/* ========================================================
       * 5. TAB: VERIFY HANDLE (ANTI-IMPERSONATION FLOW)
       * ======================================================== */}
      {activeTab === "VERIFY_HANDLE" && <HandleVerificationWizard />}
    </div>
  );
}
