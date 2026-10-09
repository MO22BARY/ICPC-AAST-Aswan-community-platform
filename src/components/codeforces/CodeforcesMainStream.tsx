// src/components/codeforces/CodeforcesMainStream.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  SAMPLE_BLOGS,
  getRankTier,
} from "@/lib/codeforces-data";
import {
  INITIAL_MASTER_TRAINEES,
  INITIAL_MASTER_SESSIONS,
  INITIAL_MASTER_TRANSACTIONS,
  INITIAL_TRAINING_GROUPS,
  TraineeMasterRecord,
  MasterPlanSession,
  MasterXpTransaction,
  TrainingGroup,
} from "@/lib/master-plan-data";
import {
  CommunityAnnouncement,
  getStoredAnnouncements,
} from "@/lib/announcements-store";
import { NavTab } from "./CodeforcesNavbar";
import { MasterScoreboard } from "@/components/master-plan/MasterScoreboard";
import { InstructorAttendance } from "@/components/master-plan/InstructorAttendance";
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
  const [trainees, setTrainees] = useState<TraineeMasterRecord[]>(INITIAL_MASTER_TRAINEES);
  const [groups, setGroups] = useState<TrainingGroup[]>(INITIAL_TRAINING_GROUPS);
  const [sessions, setSessions] = useState<MasterPlanSession[]>(INITIAL_MASTER_SESSIONS);
  const [transactions, setTransactions] = useState<MasterXpTransaction[]>(INITIAL_MASTER_TRANSACTIONS);
  const [solvedPuzzleIds, setSolvedPuzzleIds] = useState<string[]>(["puz_trace"]);
  const [announcements, setAnnouncements] = useState<CommunityAnnouncement[]>([]);

  useEffect(() => {
    setAnnouncements(getStoredAnnouncements());
    const handleUpdate = () => {
      setAnnouncements(getStoredAnnouncements());
    };
    window.addEventListener("aswan_announcements_changed", handleUpdate);
    return () => window.removeEventListener("aswan_announcements_changed", handleUpdate);
  }, []);

  // Synchronize real squads and trainees from database
  useEffect(() => {
    async function loadRealData() {
      try {
        const [squadsRes, usersRes] = await Promise.all([
          fetch("/api/squads").then((r) => r.json()).catch(() => ({ squads: [] })),
          fetch("/api/users").then((r) => r.json()).catch(() => ({ users: [] })),
        ]);
        if (squadsRes.squads && squadsRes.squads.length > 0) {
          setGroups(
            squadsRes.squads.map((s: any) => ({
              id: s.id,
              name: s.name,
              room: "Main Lab",
              description: s.description || "Training squad",
              targetLevel: 0,
            }))
          );
        }
        if (usersRes.users && usersRes.users.length > 0) {
          const mapped: TraineeMasterRecord[] = usersRes.users.map((u: any, idx: number) => {
            const squadName = u.squad?.name || (squadsRes.squads?.[0]?.name || "General");
            return {
              id: u.id,
              name: u.name || "Trainee",
              email: u.email,
              role: "TRAINEE",
              squad: squadName,
              group: squadName,
              room: "Main Lab",
              level: 0,
              cfHandle: u.cfHandle || u.email?.split("@")[0] || `user_${idx}`,
              cfAvatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${u.id}`,
              cfRating: 1200,
              cfRank: "Newbie",
              isVerified: true,
              attendanceXp: 30,
              sheetsXp: 20,
              contestsXp: 10,
              dailyPuzzleXp: 15,
              learningHubXp: 10,
              totalXp: 85,
              sessionsAttended: 1,
              sheetsCompleted: 1,
              contestsJoined: 1,
              puzzlesSolved: 1,
              materialsChecked: 1,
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

  // Blog votes simulation
  const [blogVotes, setBlogVotes] = useState<Record<string, number>>({
    "blog-1": 94,
    "blog-2": 68,
    "blog-3": 112,
  });

  const handleVote = (id: string, delta: number) => {
    setBlogVotes((prev) => ({
      ...prev,
      [id]: (prev[id] ?? 0) + delta,
    }));
  };

  // Handler: Update Attendance via Transactions
  const handleUpdateAttendance = (
    sessionId: string,
    updatedAttendees: { traineeId: string; present: boolean; activeInSession: boolean }[],
    newTransactions: MasterXpTransaction[]
  ) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, attendees: updatedAttendees as any } : s))
    );

    if (newTransactions.length > 0) {
      setTransactions((prev) => [...newTransactions, ...prev]);

      setTrainees((prev) =>
        prev.map((t) => {
          const delta = newTransactions
            .filter((tx) => tx.traineeId === t.id)
            .reduce((sum, tx) => sum + tx.amount, 0);

          if (delta === 0) return t;

          return {
            ...t,
            attendanceXp: Math.max(0, t.attendanceXp + delta),
            totalXp: Math.max(0, t.totalXp + delta),
          };
        })
      );
    }
  };

  // Handler: Create Group & Room Separation
  const handleCreateGroup = (newGroup: TrainingGroup, initialTraineeIds?: string[]) => {
    setGroups((prev) => [...prev, newGroup]);
    if (initialTraineeIds && initialTraineeIds.length > 0) {
      setTrainees((prev) =>
        prev.map((t) =>
          initialTraineeIds.includes(t.id)
            ? { ...t, group: newGroup.name, room: newGroup.room }
            : t
        )
      );
    }
  };

  // Handler: Add Trainee to Group/Room
  const handleAddTrainee = (newTraineeData: Partial<TraineeMasterRecord>) => {
    const id = `usr_${Date.now()}`;
    const newTrainee: TraineeMasterRecord = {
      id,
      name: newTraineeData.name || "New Trainee",
      email: newTraineeData.email || `${newTraineeData.cfHandle || "trainee"}@aastmt.edu`,
      role: "TRAINEE",
      squad: newTraineeData.squad || newTraineeData.group || "Beginners (Level 0)",
      group: newTraineeData.group || "Beginners (Level 0)",
      room: newTraineeData.room || "Room 101 (Lab A)",
      level: newTraineeData.level ?? 0,
      cfHandle: newTraineeData.cfHandle || `user_${id}`,
      cfAvatar: newTraineeData.cfAvatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${id}`,
      cfRating: newTraineeData.cfRating ?? 1200,
      cfRank: newTraineeData.cfRank || "Pupil",
      isVerified: false,
      attendanceXp: 0,
      sheetsXp: 0,
      contestsXp: 0,
      dailyPuzzleXp: 0,
      learningHubXp: 0,
      totalXp: 0,
      sessionsAttended: 0,
      sheetsCompleted: 0,
      contestsJoined: 0,
      puzzlesSolved: 0,
      materialsChecked: 0,
    };
    setTrainees((prev) => [newTrainee, ...prev]);
  };

  // Handler: Update Trainee Group/Room
  const handleUpdateTraineeGroup = (traineeId: string, groupName: string, roomName: string) => {
    setTrainees((prev) =>
      prev.map((t) =>
        t.id === traineeId ? { ...t, group: groupName, room: roomName } : t
      )
    );
  };

  // Handler: Solve Daily Puzzle
  const handleSolvePuzzle = (puzzleId: string) => {
    if (solvedPuzzleIds.includes(puzzleId)) return;
    setSolvedPuzzleIds((prev) => [...prev, puzzleId]);

    const newTx: MasterXpTransaction = {
      id: `tx_${Date.now()}_puzzle`,
      traineeId: "usr_1",
      traineeName: "Ziad El-Sayed",
      traineeHandle: "ziad_mentor",
      amount: 15,
      type: "DAILY_PUZZLE",
      reason: "Solved Daily Codeforces Challenge Puzzle (+15 XP)",
      createdAt: new Date().toISOString(),
    };
    setTransactions((prev) => [newTx, ...prev]);

    setTrainees((prev) =>
      prev.map((t) =>
        t.id === "usr_1"
          ? {
              ...t,
              dailyPuzzleXp: t.dailyPuzzleXp + 15,
              totalXp: t.totalXp + 15,
              puzzlesSolved: t.puzzlesSolved + 1,
            }
          : t
      )
    );
  };

  // Handler: Handle Verification Complete
  const handleVerificationComplete = (handle: string) => {
    setTrainees((prev) =>
      prev.map((t) =>
        t.cfHandle.toLowerCase() === handle.toLowerCase()
          ? {
              ...t,
              isVerified: true,
              totalXp: t.totalXp + 20,
            }
          : t
      )
    );
  };

  return (
    <div className="w-full space-y-5 font-sans">
      {/* ========================================================
       * 1. TAB: HOME (OVERVIEW & QUICK COMMUNITY CARDS)
       * ======================================================== */}
      {activeTab === "HOME" && (
        <div className="space-y-5">
          {/* The 3 Community Levels & Rooms Cards */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Community Training Groups & Labs
              </h3>
              <span className="text-[11px] font-mono text-gray-400">
                3 Active Rooms
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {/* Level 0: Beginners */}
              <div className="p-3.5 rounded border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Beginners (Level 0)
                  </span>
                  <span className="font-mono text-[10px] text-emerald-700 font-bold">Room 101</span>
                </div>
                <p className="text-[11px] text-gray-600 dark:text-gray-400">
                  C++ Syntax, Fast I/O, Basic Math & Problem Solving Fundamentals.
                </p>
                <div className="text-[10px] text-gray-500 font-mono pt-1 border-t border-emerald-100 dark:border-emerald-900/40">
                  Coach: Eng. Ahmed Maher • Lab A
                </div>
              </div>

              {/* Level 0.5: Accelerated */}
              <div className="p-3.5 rounded border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    Level 0.5 (Accelerated)
                  </span>
                  <span className="font-mono text-[10px] text-amber-700 font-bold">Room 102</span>
                </div>
                <p className="text-[11px] text-gray-600 dark:text-gray-400">
                  STL Sets, Maps, Frequency Counting, Prefix Sums & Number Theory.
                </p>
                <div className="text-[10px] text-gray-500 font-mono pt-1 border-t border-amber-100 dark:border-amber-900/40">
                  Coaches: Eng. Omar Taha & Amr Aswan • Lab B
                </div>
              </div>

              {/* Level 1: Intermediate */}
              <div className="p-3.5 rounded border border-sky-200 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-sky-500" />
                    Intermediate (Level 1)
                  </span>
                  <span className="font-mono text-[10px] text-sky-700 font-bold">Room 201</span>
                </div>
                <p className="text-[11px] text-gray-600 dark:text-gray-400">
                  Binary Search on Answer, Monotonicity, Two Pointers & Graph BFS/DFS.
                </p>
                <div className="text-[10px] text-gray-500 font-mono pt-1 border-t border-sky-100 dark:border-sky-900/40">
                  Coaches: Eng. Sarah Nabil & Ziad El-Sayed • Lab C
                </div>
              </div>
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
                className={`rounded border bg-white dark:bg-zinc-900 shadow-xs overflow-hidden transition-all ${
                  ann.isPinned
                    ? "border-amber-300 dark:border-amber-800/80"
                    : "border-gray-300 dark:border-zinc-700"
                }`}
              >
                <div className="bg-[#f8f8f8] dark:bg-zinc-800/80 px-4 py-2.5 border-b border-gray-300 dark:border-zinc-700 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {ann.isPinned && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 font-mono">
                        PINNED
                      </span>
                    )}
                    <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                      {ann.title}
                    </h2>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-mono">
                    {ann.category}
                  </span>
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
                      <button
                        onClick={() => {
                          if (ann.actionTab) {
                            onTabChange(ann.actionTab as NavTab);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Trophy className="w-3.5 h-3.5 text-amber-500" />
                        <span>{ann.actionLabel}</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================
       * 2. TAB: ATTENDANCE (INSTRUCTOR DASHBOARD - ADMIN ONLY)
       * ======================================================== */}
      {activeTab === "ATTENDANCE" && session?.user?.role === "ADMIN" && (
        <InstructorAttendance
          sessions={sessions}
          trainees={trainees}
          groups={groups}
          onUpdateAttendance={handleUpdateAttendance}
          onCreateGroup={handleCreateGroup}
          onAddTrainee={handleAddTrainee}
          onUpdateTraineeGroup={handleUpdateTraineeGroup}
        />
      )}

      {/* ========================================================
       * 3. TAB: SCOREBOARD (COMMUNITY LEADERBOARD)
       * ======================================================== */}
      {activeTab === "SCOREBOARD" && (
        <MasterScoreboard
          trainees={trainees}
          transactions={transactions}
          onOpenAttendance={() => onTabChange("ATTENDANCE")}
          onOpenVerify={() => onTabChange("VERIFY_HANDLE")}
          onOpenPuzzle={() => onTabChange("DAILY_PUZZLE")}
        />
      )}

      {/* ========================================================
       * 4. TAB: DAILY PUZZLE (لغز اليوم - Trainee Only)
       * ======================================================== */}
      {activeTab === "DAILY_PUZZLE" && (
        session?.user?.role === "ADMIN" ? (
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
      {activeTab === "VERIFY_HANDLE" && (
        <HandleVerificationWizard
          onVerificationComplete={handleVerificationComplete}
        />
      )}
    </div>
  );
}
