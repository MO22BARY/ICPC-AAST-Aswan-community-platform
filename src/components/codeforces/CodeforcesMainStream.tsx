// src/components/codeforces/CodeforcesMainStream.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  SAMPLE_PROBLEMS,
  SAMPLE_CONTESTS,
  SAMPLE_BLOGS,
  getRankTier,
  CFProblemItem,
} from "@/lib/codeforces-data";
import {
  INITIAL_MASTER_TRAINEES,
  INITIAL_MASTER_SESSIONS,
  INITIAL_MASTER_MATERIALS,
  INITIAL_MASTER_TRANSACTIONS,
  INITIAL_TRAINING_GROUPS,
  TraineeMasterRecord,
  MasterPlanSession,
  MasterXpTransaction,
  TrainingGroup,
} from "@/lib/master-plan-data";
import { NavTab } from "./CodeforcesNavbar";
import { MasterScoreboard } from "@/components/master-plan/MasterScoreboard";
import { InstructorAttendance } from "@/components/master-plan/InstructorAttendance";
import { DailyPuzzleCard } from "@/components/master-plan/DailyPuzzleCard";
import { LearningHub } from "@/components/master-plan/LearningHub";
import { HandleVerificationWizard } from "@/components/master-plan/HandleVerificationWizard";
import { CodeforcesApiManager } from "@/components/master-plan/CodeforcesApiManager";
import { XpAuditLogs } from "@/components/master-plan/XpAuditLogs";
import {
  Search,
  Filter,
  Code2,
  Trophy,
  Users,
  Copy,
  Check,
  Play,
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
} from "lucide-react";

interface CodeforcesMainStreamProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  searchQuery?: string;
  onOpenSubmitWithProblem?: (problemId: string) => void;
}

export function CodeforcesMainStream({
  activeTab,
  onTabChange,
  searchQuery = "",
  onOpenSubmitWithProblem,
}: CodeforcesMainStreamProps) {
  // Master Plan State
  const [trainees, setTrainees] = useState<TraineeMasterRecord[]>(INITIAL_MASTER_TRAINEES);
  const [groups, setGroups] = useState<TrainingGroup[]>(INITIAL_TRAINING_GROUPS);
  const [sessions, setSessions] = useState<MasterPlanSession[]>(INITIAL_MASTER_SESSIONS);
  const [transactions, setTransactions] = useState<MasterXpTransaction[]>(INITIAL_MASTER_TRANSACTIONS);
  const [solvedPuzzleIds, setSolvedPuzzleIds] = useState<string[]>(["puz_trace"]);
  const [claimedMaterialIds, setClaimedMaterialIds] = useState<string[]>(["mat_l0_w1"]);

  // Problemset State
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("all");
  const [activeProblemModal, setActiveProblemModal] = useState<CFProblemItem | null>(null);
  const [copiedInput, setCopiedInput] = useState(false);

  // Submit Tab State
  const [submitProblemId, setSubmitProblemId] = useState("1850A");
  const [submitLang, setSubmitLang] = useState("cpp20");
  const [sourceCode, setSourceCode] = useState(
    `#include <bits/stdc++.h>\nusing namespace std;\n\nvoid solve() {\n    int a, b, c;\n    if (!(cin >> a >> b >> c)) return;\n    if (a + b >= 10 || a + c >= 10 || b + c >= 10) {\n        cout << "YES\\n";\n    } else {\n        cout << "NO\\n";\n    }\n}\n\nint main() {\n    ios_base::sync_with_stdio(false);\n    cin.tie(NULL);\n    int t = 1;\n    cin >> t;\n    while (t--) solve();\n    return 0;\n}\n`
  );
  const [submissionStatus, setSubmissionStatus] = useState<
    "idle" | "queue" | "testing" | "accepted" | "wrong_answer"
  >("idle");
  const [currentTestNumber, setCurrentTestNumber] = useState(1);
  const [lastSubmissionMeta, setLastSubmissionMeta] = useState<{
    id: number;
    time: string;
    memory: string;
  } | null>(null);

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

  // Handler: Update Attendance via Prisma Transaction simulation
  const handleUpdateAttendance = (
    sessionId: string,
    updatedAttendees: { traineeId: string; present: boolean; activeInSession: boolean }[],
    newTransactions: MasterXpTransaction[]
  ) => {
    // 1. Update session attendees
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, attendees: updatedAttendees as any } : s))
    );

    // 2. Prepend new audit transactions
    if (newTransactions.length > 0) {
      setTransactions((prev) => [...newTransactions, ...prev]);

      // 3. Update trainee XP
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
      squad: newTraineeData.squad || "Aswan Juniors Div 3",
      group: newTraineeData.group || "Group 1 (Beginners)",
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

    setTrainees((prev) => [...prev, newTrainee]);
  };

  // Handler: Move / Reassign Trainee to another group or room
  const handleUpdateTraineeGroup = (traineeId: string, groupName: string, roomName: string) => {
    setTrainees((prev) =>
      prev.map((t) =>
        t.id === traineeId ? { ...t, group: groupName, room: roomName } : t
      )
    );
  };

  // Handler: Solve Daily Puzzle
  const handleSolvePuzzle = (puzzleId: string, xpAmount: number, puzzleTitle: string) => {
    if (solvedPuzzleIds.includes(puzzleId)) return;

    setSolvedPuzzleIds((prev) => [...prev, puzzleId]);

    // Choose current user (e.g. usr_1)
    const targetTrainee = trainees[0];
    const newTx: MasterXpTransaction = {
      id: `tx_${Date.now()}_puz`,
      traineeId: targetTrainee.id,
      traineeName: targetTrainee.name,
      traineeHandle: targetTrainee.cfHandle,
      amount: xpAmount,
      type: "DAILY_PUZZLE",
      reason: `Solved Daily Puzzle: ${puzzleTitle}`,
      createdAt: new Date().toISOString(),
    };

    setTransactions((prev) => [newTx, ...prev]);
    setTrainees((prev) =>
      prev.map((t) =>
        t.id === targetTrainee.id
          ? {
              ...t,
              dailyPuzzleXp: t.dailyPuzzleXp + xpAmount,
              totalXp: t.totalXp + xpAmount,
              puzzlesSolved: t.puzzlesSolved + 1,
            }
          : t
      )
    );
  };

  // Handler: Claim Material MCQ XP
  const handleClaimMaterialXp = (materialId: string, xpAmount: number, topic: string) => {
    if (claimedMaterialIds.includes(materialId)) return;

    setClaimedMaterialIds((prev) => [...prev, materialId]);

    const targetTrainee = trainees[0];
    const newTx: MasterXpTransaction = {
      id: `tx_${Date.now()}_mat`,
      traineeId: targetTrainee.id,
      traineeName: targetTrainee.name,
      traineeHandle: targetTrainee.cfHandle,
      amount: xpAmount,
      type: "LEARNING_MATERIAL",
      reason: `Check-in question verified for ${topic}`,
      createdAt: new Date().toISOString(),
    };

    setTransactions((prev) => [newTx, ...prev]);
    setTrainees((prev) =>
      prev.map((t) =>
        t.id === targetTrainee.id
          ? {
              ...t,
              learningHubXp: t.learningHubXp + xpAmount,
              totalXp: t.totalXp + xpAmount,
              materialsChecked: t.materialsChecked + 1,
            }
          : t
      )
    );
  };

  // Handler: Handle Verification Complete
  const handleVerificationComplete = (
    cfHandle: string,
    avatarUrl: string,
    rating: number,
    rank: string
  ) => {
    const targetTrainee = trainees.find(
      (t) => t.cfHandle.toLowerCase() === cfHandle.toLowerCase()
    ) || trainees[0];

    const newTx: MasterXpTransaction = {
      id: `tx_${Date.now()}_ver`,
      traineeId: targetTrainee.id,
      traineeName: targetTrainee.name,
      traineeHandle: cfHandle,
      amount: 20,
      type: "HANDLE_VERIFIED",
      reason: `Verified Codeforces handle (${cfHandle}) via first-name token`,
      createdAt: new Date().toISOString(),
    };

    setTransactions((prev) => [newTx, ...prev]);
    setTrainees((prev) =>
      prev.map((t) =>
        t.id === targetTrainee.id
          ? {
              ...t,
              cfHandle,
              cfAvatar: avatarUrl,
              cfRating: rating,
              cfRank: rank,
              isVerified: true,
              totalXp: t.totalXp + 20,
            }
          : t
      )
    );
  };

  // Filter problems
  const filteredProblems = SAMPLE_PROBLEMS.filter((p) => {
    if (selectedTag !== "all" && !p.tags.includes(selectedTag)) return false;
    if (selectedDifficulty !== "all") {
      const [minStr, maxStr] = selectedDifficulty.split("-");
      const min = parseInt(minStr, 10);
      const max = parseInt(maxStr, 10);
      if (p.rating < min || p.rating > max) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesName = p.name.toLowerCase().includes(q);
      const matchesId = p.id.toLowerCase().includes(q);
      const matchesTag = p.tags.some((t) => t.toLowerCase().includes(q));
      if (!matchesName && !matchesId && !matchesTag) return false;
    }
    return true;
  });

  // Handle Codeforces Submit Simulation
  const handleRunSubmit = () => {
    setSubmissionStatus("queue");
    setCurrentTestNumber(1);

    setTimeout(() => {
      setSubmissionStatus("testing");
      let test = 1;
      const interval = setInterval(() => {
        test++;
        setCurrentTestNumber(test);
        if (test >= 6) {
          clearInterval(interval);
          setSubmissionStatus("accepted");
          setLastSubmissionMeta({
            id: Math.floor(250000000 + Math.random() * 999999),
            time: "31 ms",
            memory: "1840 KB",
          });
        }
      }, 350);
    }, 800);
  };

  const copySample = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedInput(true);
    setTimeout(() => setCopiedInput(false), 2000);
  };

  return (
    <div className="w-full space-y-5 font-sans">
      {/* ========================================================
       * 1. TAB: HOME (OVERVIEW & QUICK MASTER PLAN CARDS)
       * ======================================================== */}
      {activeTab === "HOME" && (
        <div className="space-y-5">
          {/* Featured ICPC AAST Master Plan Announcement */}
          <div className="rounded border border-blue-300 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="bg-blue-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded uppercase font-mono">
                    Master Plan 2026
                  </span>
                  <span className="text-xs text-blue-800 dark:text-blue-300 font-bold">
                    ICPC AAST Aswan Scoreboard Final Master Plan is Live!
                  </span>
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">
                  Balanced XP allocation for Attendance (+30 XP), Sheets (+10 to +50 XP), Contests (+40 to +100 XP), Daily Puzzles (+15 XP), and Learning Hub.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onTabChange("SCOREBOARD")}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold transition-colors cursor-pointer"
                >
                  View Scoreboard »
                </button>
              </div>
            </div>
          </div>

          {/* Quick Hub Navigation Cards (Direct Access to Master Plan Pillars) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {/* Card 1: Scoreboard & XP */}
            <div
              onClick={() => onTabChange("SCOREBOARD")}
              className="p-3.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-blue-500 cursor-pointer transition-all shadow-xs space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>Master Scoreboard</span>
                </span>
                <span className="font-mono text-[10px] text-blue-600 font-bold">10 Trainees</span>
              </div>
              <p className="text-[11px] text-gray-500">
                Live rankings sorted by Total XP, CF rating, attendance & problem sheets.
              </p>
            </div>

            {/* Card 2: Daily Challenge */}
            <div
              onClick={() => onTabChange("DAILY_PUZZLE")}
              className="p-3.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-blue-500 cursor-pointer transition-all shadow-xs space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-500" />
                  <span>لغز اليوم (Daily Puzzle)</span>
                </span>
                <span className="font-mono text-[10px] text-green-600 font-bold">+15 XP</span>
              </div>
              <p className="text-[11px] text-gray-500">
                Bug hunts, time complexity challenges, and code tracing refreshed daily.
              </p>
            </div>

            {/* Card 3: Learning Hub */}
            <div
              onClick={() => onTabChange("LEARNING_HUB")}
              className="p-3.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-blue-500 cursor-pointer transition-all shadow-xs space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-teal-500" />
                  <span>Learning Hub (المادة العلمية)</span>
                </span>
                <span className="font-mono text-[10px] text-teal-600 font-bold">Levels 0-2</span>
              </div>
              <p className="text-[11px] text-gray-500">
                Weekly slides, recordings, tips & tricks, and comprehension check-in MCQs.
              </p>
            </div>
          </div>

          {/* Quick Daily Challenge Widget on Home */}
          <DailyPuzzleCard
            onSolvePuzzle={handleSolvePuzzle}
            solvedPuzzleIds={solvedPuzzleIds}
          />

          {/* Codeforces Style Blog Posts Stream */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-zinc-800 pb-2">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                → Community Stream & Mentor Editorials
              </h3>
              <span className="text-[11px] text-gray-500">Codeforces Style</span>
            </div>

            {SAMPLE_BLOGS.map((blog) => {
              const tier = getRankTier(blog.authorRating);
              const votes = blogVotes[blog.id] ?? blog.votes;
              return (
                <article
                  key={blog.id}
                  className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden"
                >
                  <div className="bg-[#f8f8f8] dark:bg-zinc-800/80 px-4 py-2.5 border-b border-gray-300 dark:border-zinc-700 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 hover:text-blue-600 dark:hover:text-sky-400 transition-colors cursor-pointer">
                      {blog.title}
                    </h2>
                    {blog.isPinned && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-mono">
                        PINNED NOTICE
                      </span>
                    )}
                  </div>

                  <div className="px-4 pt-2.5 flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                    <span>By</span>
                    <span
                      className="font-bold font-mono hover:underline cursor-pointer"
                      style={{ color: tier.colorHex }}
                    >
                      {blog.author}
                    </span>
                    <span>·</span>
                    <span>{blog.date}</span>
                    <span>·</span>
                    <span className="text-gray-400">AASTMT Aswan</span>
                  </div>

                  <div className="px-4 py-3 text-xs text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-line border-b border-gray-100 dark:border-zinc-800">
                    {blog.content}
                  </div>

                  <div className="px-4 py-2 bg-gray-50/70 dark:bg-zinc-900/70 flex flex-wrap items-center justify-between gap-3 text-[11px]">
                    <div className="flex items-center gap-1.5 font-mono">
                      <button
                        onClick={() => handleVote(blog.id, 1)}
                        className="p-1 rounded hover:bg-gray-200 dark:hover:bg-zinc-800 text-gray-600 dark:text-gray-300 cursor-pointer"
                        title="Vote up"
                      >
                        <ArrowUp className="w-3.5 h-3.5 text-green-600" />
                      </button>
                      <span className="font-bold text-gray-800 dark:text-gray-100">
                        {votes >= 0 ? `+${votes}` : votes}
                      </span>
                      <button
                        onClick={() => handleVote(blog.id, -1)}
                        className="p-1 rounded hover:bg-gray-200 dark:hover:bg-zinc-800 text-gray-600 dark:text-gray-300 cursor-pointer"
                        title="Vote down"
                      >
                        <ArrowDown className="w-3.5 h-3.5 text-red-600" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-500">
                      {blog.tags.map((t) => (
                        <span
                          key={t}
                          className="hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer font-mono"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 text-gray-500 hover:text-blue-600 cursor-pointer">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{blog.commentsCount} comments</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================
       * 2. TAB: SCOREBOARD (FINAL MASTER PLAN LEADERBOARD)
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
       * 3. TAB: LEARNING HUB (LEVELS 0, 1, 2)
       * ======================================================== */}
      {activeTab === "LEARNING_HUB" && (
        <LearningHub
          onClaimMaterialXp={handleClaimMaterialXp}
          claimedMaterialIds={claimedMaterialIds}
        />
      )}

      {/* ========================================================
       * 4. TAB: DAILY PUZZLE (لغز اليوم)
       * ======================================================== */}
      {activeTab === "DAILY_PUZZLE" && (
        <DailyPuzzleCard
          onSolvePuzzle={handleSolvePuzzle}
          solvedPuzzleIds={solvedPuzzleIds}
        />
      )}

      {/* ========================================================
       * 5. TAB: ATTENDANCE (INSTRUCTOR DASHBOARD)
       * ======================================================== */}
      {activeTab === "ATTENDANCE" && (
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
       * 6. TAB: VERIFY HANDLE (ANTI-IMPERSONATION FLOW)
       * ======================================================== */}
      {activeTab === "VERIFY_HANDLE" && (
        <HandleVerificationWizard
          onVerificationComplete={handleVerificationComplete}
        />
      )}

      {/* ========================================================
       * 7. TAB: XP LOGS (TRANSACTION AUDIT LEDGER)
       * ======================================================== */}
      {activeTab === "XP_LOGS" && (
        <XpAuditLogs transactions={transactions} />
      )}

      {/* ========================================================
       * 8. TAB: CF API (PRIVATE SHEETS & SHA-512 SIGNATURE)
       * ======================================================== */}
      {activeTab === "CF_API" && (
        <CodeforcesApiManager />
      )}

      {/* ========================================================
       * 9. TAB: PROBLEMSET (AUTHENTIC CODEFORCES TABLE)
       * ======================================================== */}
      {activeTab === "PROBLEMSET" && (
        <div className="space-y-4">
          <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800 dark:text-gray-200">
                <Filter className="w-3.5 h-3.5 text-blue-600" />
                <span>Filter Problemset</span>
              </div>
              <div className="text-[11px] text-gray-500 font-mono">
                Showing {filteredProblems.length} problems
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Difficulty / Rating:
                </label>
                <select
                  value={selectedDifficulty}
                  onChange={(e) => setSelectedDifficulty(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-medium"
                >
                  <option value="all">All Difficulties (800 - 3500)</option>
                  <option value="800-1000">800 - 1000 (Newbie)</option>
                  <option value="1100-1300">1100 - 1300 (Pupil)</option>
                  <option value="1400-1600">1400 - 1600 (Specialist)</option>
                  <option value="1700-1900">1700 - 1900 (Expert)</option>
                  <option value="2000-2400">2000 - 2400 (Candidate Master+)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Topic Tag:
                </label>
                <select
                  value={selectedTag}
                  onChange={(e) => setSelectedTag(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-medium"
                >
                  <option value="all">All Tags</option>
                  <option value="implementation">implementation</option>
                  <option value="math">math</option>
                  <option value="greedy">greedy</option>
                  <option value="dp">dp (dynamic programming)</option>
                  <option value="binary search">binary search</option>
                  <option value="data structures">data structures</option>
                  <option value="sortings">sortings</option>
                  <option value="number theory">number theory</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#f0f0f0] dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-b border-gray-300 dark:border-zinc-700 font-bold">
                    <th className="py-2 px-3 w-16 text-center font-mono">#</th>
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3 w-28 text-center">Difficulty</th>
                    <th className="py-2 px-3 w-24 text-right">Solved</th>
                    <th className="py-2 px-3 w-28 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-zinc-800">
                  {filteredProblems.map((p, idx) => {
                    const tier = getRankTier(p.rating);
                    return (
                      <tr
                        key={p.id}
                        className={`hover:bg-blue-50/60 dark:hover:bg-zinc-800/60 transition-colors ${
                          idx % 2 === 1 ? "bg-gray-50/50 dark:bg-zinc-950/30" : ""
                        }`}
                      >
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-blue-700 dark:text-sky-400">
                          <button
                            onClick={() => setActiveProblemModal(p)}
                            className="hover:underline cursor-pointer"
                          >
                            {p.id}
                          </button>
                        </td>

                        <td className="py-2.5 px-3">
                          <div>
                            <button
                              onClick={() => setActiveProblemModal(p)}
                              className="font-bold text-gray-900 dark:text-gray-100 hover:text-blue-600 dark:hover:text-sky-400 hover:underline cursor-pointer text-left"
                            >
                              {p.name}
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] text-gray-500 dark:text-gray-400">
                            {p.tags.map((tag) => (
                              <button
                                key={tag}
                                onClick={() => setSelectedTag(tag)}
                                className="hover:text-blue-600 dark:hover:text-sky-400 hover:underline cursor-pointer"
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <span
                            className="inline-block px-2 py-0.5 rounded text-[11px] font-bold font-mono border"
                            style={{
                              color: tier.colorHex,
                              borderColor: `${tier.colorHex}40`,
                              backgroundColor: `${tier.colorHex}15`,
                            }}
                          >
                            {p.rating}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono text-gray-500 dark:text-gray-400 text-[11px]">
                          x {p.solvedCount.toLocaleString()}
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setActiveProblemModal(p)}
                              className="px-2 py-1 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-800 dark:text-gray-200 rounded text-[11px] font-medium transition-colors cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              onClick={() => {
                                setSubmitProblemId(p.id);
                                onTabChange("SUBMIT");
                              }}
                              className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              Submit
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
       * 10. TAB: CONTESTS & GYM
       * ======================================================== */}
      {activeTab === "CONTESTS" && (
        <div className="space-y-5">
          <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 shadow-xs">
            <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mb-1">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>Current or Upcoming Contests</span>
            </h3>
            <p className="text-xs text-gray-500 mb-3">
              Official ICPC AAST Aswan community contests and practice simulations.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#f0f0f0] dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-b border-gray-300 dark:border-zinc-700 font-bold">
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3 w-32">Writers</th>
                    <th className="py-2 px-3 w-36">Start Time</th>
                    <th className="py-2 px-3 w-20 text-center">Duration</th>
                    <th className="py-2 px-3 w-28 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-zinc-800">
                  {SAMPLE_CONTESTS.filter((c) => c.status === "BEFORE").map((c) => (
                    <tr key={c.id} className="hover:bg-blue-50/50 dark:hover:bg-zinc-800/50">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-blue-700 dark:text-sky-400 hover:underline cursor-pointer">
                          {c.name}
                        </div>
                        <div className="text-[10px] text-gray-500 font-mono">
                          {c.division} • {c.registeredCount} registered
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] font-mono text-gray-600 dark:text-gray-300">
                        {c.writers.join(", ")}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-gray-600 dark:text-gray-300" suppressHydrationWarning>
                        {new Date(c.startTime).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "UTC",
                        })} UTC
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                        {Math.floor(c.durationMinutes / 60)}:00
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => {
                            setSubmitProblemId("1850A");
                            onTabChange("SUBMIT");
                          }}
                          className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          Register »
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
       * 11. TAB: SUBMIT (CODEFORCES JUDGE SIMULATION)
       * ======================================================== */}
      {activeTab === "SUBMIT" && (
        <div className="space-y-4">
          <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-zinc-800 pb-2.5">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <Code2 className="w-4 h-4 text-blue-600" />
                <span>Submit Code to Judge</span>
              </h3>
              <span className="text-[11px] text-gray-500 font-mono">
                ICPC AAST Testing Environment
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Problem:
                </label>
                <select
                  value={submitProblemId}
                  onChange={(e) => setSubmitProblemId(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono font-bold text-blue-600 dark:text-sky-400 focus:outline-hidden focus:border-blue-600"
                >
                  {SAMPLE_PROBLEMS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} — {p.name} ({p.rating})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Language / Compiler:
                </label>
                <select
                  value={submitLang}
                  onChange={(e) => setSubmitLang(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-gray-900 dark:text-gray-100 font-mono focus:outline-hidden focus:border-blue-600"
                >
                  <option value="cpp20">GNU G++20 13.2 (64 bit, winlibs)</option>
                  <option value="cpp17">GNU G++17 9.2.0 (64 bit)</option>
                  <option value="py3">Python 3.12.3</option>
                  <option value="pypy3">PyPy 3.10 (7.3.15, 64bit)</option>
                  <option value="java21">Java 21 64bit</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                Source Code:
              </label>
              <textarea
                value={sourceCode}
                onChange={(e) => setSourceCode(e.target.value)}
                rows={12}
                className="w-full font-mono text-xs p-3 rounded border border-gray-300 dark:border-zinc-700 bg-[#f9f9f9] dark:bg-zinc-950 text-gray-900 dark:text-gray-100 leading-normal focus:outline-hidden focus:border-blue-600 resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                onClick={handleRunSubmit}
                disabled={submissionStatus === "queue" || submissionStatus === "testing"}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded font-bold text-xs tracking-tight transition-colors cursor-pointer flex items-center gap-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Submit Solution »</span>
              </button>

              {submissionStatus !== "idle" && (
                <div className="flex items-center gap-2 font-mono text-xs">
                  {submissionStatus === "queue" && (
                    <span className="text-gray-500 animate-pulse">
                      → In queue for testing...
                    </span>
                  )}
                  {submissionStatus === "testing" && (
                    <span className="text-blue-600 dark:text-sky-400 font-bold">
                      → Running on test {currentTestNumber}...
                    </span>
                  )}
                  {submissionStatus === "accepted" && (
                    <span className="text-green-600 dark:text-green-400 font-extrabold flex items-center gap-1">
                      <Check className="w-4 h-4 stroke-[3]" />
                      → Accepted ({lastSubmissionMeta?.time}, {lastSubmissionMeta?.memory})
                    </span>
                  )}
                  {submissionStatus === "wrong_answer" && (
                    <span className="text-red-600 font-extrabold">
                      → Wrong answer on test 3
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
       * PROBLEM STATEMENT MODAL
       * ======================================================== */}
      {activeProblemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="max-w-2xl w-full bg-white dark:bg-zinc-900 rounded-md border border-gray-300 dark:border-zinc-700 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col font-sans">
            <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-4 py-2.5 border-b border-gray-300 dark:border-zinc-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                  {activeProblemModal.id}
                </span>
                <span className="font-bold text-gray-800 dark:text-gray-200">
                  {activeProblemModal.name}
                </span>
              </div>
              <button
                onClick={() => setActiveProblemModal(null)}
                className="text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 font-bold px-1.5 py-0.5 rounded cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              <div className="text-center font-mono text-[11px] text-gray-500 space-y-0.5 border-b border-gray-100 dark:border-zinc-800 pb-2">
                <div>time limit per test: {activeProblemModal.timeLimit}</div>
                <div>memory limit per test: {activeProblemModal.memoryLimit}</div>
                <div>input: standard input · output: standard output</div>
              </div>

              <div className="text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-line">
                {activeProblemModal.statement}
              </div>

              <div>
                <h4 className="font-bold text-gray-900 dark:text-gray-100 text-xs mb-1">
                  Input
                </h4>
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  {activeProblemModal.inputSpec}
                </p>
              </div>

              <div>
                <h4 className="font-bold text-gray-900 dark:text-gray-100 text-xs mb-1">
                  Output
                </h4>
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  {activeProblemModal.outputSpec}
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-gray-700 dark:text-gray-300">
                  <span>Example</span>
                  <button
                    onClick={() => copySample(activeProblemModal.sampleInput)}
                    className="flex items-center gap-1 text-blue-600 dark:text-sky-400 hover:underline cursor-pointer font-mono text-[10px]"
                  >
                    {copiedInput ? (
                      <>
                        <Check className="w-3 h-3 text-green-600" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy input</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div>
                    <div className="bg-gray-100 dark:bg-zinc-800 px-2 py-0.5 font-bold text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-zinc-700 border-b-0 rounded-t">
                      input
                    </div>
                    <pre className="p-2 bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-700 rounded-b overflow-x-auto whitespace-pre">
                      {activeProblemModal.sampleInput}
                    </pre>
                  </div>
                  <div>
                    <div className="bg-gray-100 dark:bg-zinc-800 px-2 py-0.5 font-bold text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-zinc-700 border-b-0 rounded-t">
                      output
                    </div>
                    <pre className="p-2 bg-gray-50 dark:bg-zinc-950 border border-gray-300 dark:border-zinc-700 rounded-b overflow-x-auto whitespace-pre">
                      {activeProblemModal.sampleOutput}
                    </pre>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-zinc-800/60 px-4 py-2.5 border-t border-gray-300 dark:border-zinc-700 flex justify-end gap-2">
              <button
                onClick={() => setActiveProblemModal(null)}
                className="px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setSubmitProblemId(activeProblemModal.id);
                  setActiveProblemModal(null);
                  onTabChange("SUBMIT");
                }}
                className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Submit Solution »
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
