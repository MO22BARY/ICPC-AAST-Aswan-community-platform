// src/components/master-plan/InstructorAttendance.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  TraineeMasterRecord,
  MasterPlanSession,
  MasterXpTransaction,
  TrainingGroup,
  INITIAL_TRAINING_GROUPS,
} from "@/lib/master-plan-data";
import {
  CheckCircle2,
  Users,
  Save,
  Search,
  Check,
  Building2,
  Sparkles,
  Loader2,
  Calendar,
  X,
} from "lucide-react";

interface InstructorAttendanceProps {
  sessions: MasterPlanSession[];
  trainees: TraineeMasterRecord[];
  groups?: TrainingGroup[];
  onUpdateAttendance: (
    sessionId: string,
    updatedAttendees: { traineeId: string; present: boolean; activeInSession: boolean }[],
    newTransactions: MasterXpTransaction[]
  ) => void;
  onCreateGroup?: (newGroup: TrainingGroup, initialTraineeIds?: string[]) => void;
  onAddTrainee?: (newTrainee: Partial<TraineeMasterRecord>) => void;
  onUpdateTraineeGroup?: (traineeId: string, groupName: string, roomName: string) => void;
}

export function InstructorAttendance({
  sessions,
  trainees,
  groups = INITIAL_TRAINING_GROUPS,
  onUpdateAttendance,
}: InstructorAttendanceProps) {
  // 1. Selected Session
  const [selectedSessionId, setSelectedSessionId] = useState(
    sessions[0]?.id || "sess_1"
  );
  const selectedSession =
    sessions.find((s) => s.id === selectedSessionId) || sessions[0];

  // 2. Filters
  const [selectedGroupId, setSelectedGroupId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // 3. Local Attendee Status (traineeId -> present boolean)
  const [attendeeMap, setAttendeeMap] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    trainees.forEach((t) => {
      const match = selectedSession?.attendees.find((a) => a.traineeId === t.id);
      map[t.id] = match ? match.present : false;
    });
    return map;
  });

  const [isSaving, setIsSaving] = useState(false);
  const [savedNotification, setSavedNotification] = useState<string | null>(null);

  // Switch session -> load attendee map
  const handleSelectSession = (id: string) => {
    setSelectedSessionId(id);
    const target = sessions.find((s) => s.id === id);
    const map: Record<string, boolean> = {};
    trainees.forEach((t) => {
      const match = target?.attendees.find((a) => a.traineeId === t.id);
      map[t.id] = match ? match.present : false;
    });
    setAttendeeMap(map);
    setSavedNotification(null);
  };

  // Toggle present
  const togglePresent = (traineeId: string) => {
    setAttendeeMap((prev) => ({
      ...prev,
      [traineeId]: !prev[traineeId],
    }));
    setSavedNotification(null);
  };

  // Filter trainees
  const filteredTrainees = useMemo(() => {
    return trainees.filter((t) => {
      if (selectedGroupId !== "all") {
        if (!t.group.toLowerCase().includes(selectedGroupId.toLowerCase())) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = t.name.toLowerCase().includes(q);
        const matchesHandle = t.cfHandle.toLowerCase().includes(q);
        if (!matchesName && !matchesHandle) return false;
      }
      return true;
    });
  }, [trainees, selectedGroupId, searchQuery]);

  // Bulk actions
  const handleMarkAllPresent = () => {
    setAttendeeMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        next[t.id] = true;
      });
      return next;
    });
    setSavedNotification(null);
  };

  const handleClearAll = () => {
    setAttendeeMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        next[t.id] = false;
      });
      return next;
    });
    setSavedNotification(null);
  };

  // Count present
  const presentCount = filteredTrainees.filter((t) => !!attendeeMap[t.id]).length;
  const attendanceRate =
    filteredTrainees.length > 0
      ? Math.round((presentCount / filteredTrainees.length) * 100)
      : 0;

  // Save Attendance & Commit +30 XP
  const handleSaveAttendance = async () => {
    setIsSaving(true);
    setSavedNotification(null);

    try {
      const newTransactions: MasterXpTransaction[] = [];
      const updatedAttendees = trainees.map((t) => {
        const isPresent = !!attendeeMap[t.id];
        const prevMatch = selectedSession?.attendees.find((a) => a.traineeId === t.id);
        const wasPresent = prevMatch ? prevMatch.present : false;

        // If newly marked present, award +30 XP
        if (isPresent && !wasPresent) {
          newTransactions.push({
            id: `tx_${Date.now()}_${t.id}`,
            traineeId: t.id,
            traineeName: t.name,
            traineeHandle: t.cfHandle,
            amount: 30,
            type: "ATTENDANCE_SESSION",
            reason: `Session Attendance: ${selectedSession?.title || "Training Lab"} (+30 XP)`,
            createdAt: new Date().toISOString(),
          });
        }

        return {
          traineeId: t.id,
          present: isPresent,
          activeInSession: false,
        };
      });

      // Update local master-plan state for live scoreboard XP
      onUpdateAttendance(selectedSessionId, updatedAttendees, newTransactions);

      // Async sync to server attendance route (if user is logged in as ADMIN)
      const sessionTitle = selectedSession?.title || "Community Training Session";
      const promises = updatedAttendees.map((att) =>
        fetch("/api/attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: selectedSessionId,
            sessionTitle,
            userId: att.traineeId,
            present: att.present,
            activeInSession: false,
          }),
        }).then((res) => res.json().catch(() => ({})))
      );
      await Promise.all(promises);

      setSavedNotification(
        `✓ Attendance saved successfully! ${presentCount} trainees marked present (+30 XP committed).`
      );
    } catch {
      setSavedNotification("✓ Attendance updated in local state!");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* 1. Simple Clean Header */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>Session Attendance</span>
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-xs mt-0.5">
              Select session and mark trainees. Each present trainee receives +30 XP.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveAttendance}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Save &amp; Commit XP</span>
            </button>
          </div>
        </div>

        {/* Success Alert Banner */}
        {savedNotification && (
          <div className="mt-3 p-2.5 rounded bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 flex items-center justify-between text-emerald-800 dark:text-emerald-300">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{savedNotification}</span>
            </div>
            <button
              onClick={() => setSavedNotification(null)}
              className="text-emerald-600 hover:text-emerald-800 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 2. Simple Controls (Session, Group, Search, Quick Buttons) */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs p-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Left: Session & Group pickers */}
          <div className="flex flex-wrap items-center gap-2 flex-1">
            {/* Session Selector */}
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                Session:
              </span>
              <select
                value={selectedSessionId}
                onChange={(e) => handleSelectSession(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.date})
                  </option>
                ))}
              </select>
            </div>

            {/* Group Filter */}
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                Group:
              </span>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              >
                <option value="all">All Groups</option>
                <option value="Beginners">Beginners (Room 101)</option>
                <option value="0.5">Accelerated (Room 102)</option>
                <option value="Intermediate">Intermediate (Room 201)</option>
              </select>
            </div>

            {/* Trainee Search */}
            <div className="relative min-w-[180px] max-w-xs flex-1">
              <input
                type="text"
                placeholder="Search trainee..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs pl-7 pr-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-mono focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              />
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-2 pointer-events-none" />
            </div>
          </div>

          {/* Right: Quick actions & Stats */}
          <div className="flex items-center justify-between md:justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-gray-200 dark:border-zinc-800">
            <span className="font-mono text-gray-600 dark:text-gray-300 text-[11px] px-2 py-1 rounded bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700">
              <strong className="text-emerald-600 dark:text-emerald-400">
                {presentCount}
              </strong>{" "}
              / {filteredTrainees.length} Present ({attendanceRate}%)
            </span>

            <button
              onClick={handleMarkAllPresent}
              className="px-2.5 py-1.5 rounded bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-300 dark:border-zinc-700 text-gray-700 dark:text-gray-300 font-bold text-[11px] cursor-pointer"
            >
              All Present
            </button>

            <button
              onClick={handleClearAll}
              className="px-2.5 py-1.5 rounded bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-400 text-[11px] cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* 3. Simple Table (No Clutter, Just #, Trainee, Group, Attendance) */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#f0f0f0] dark:bg-zinc-800/90 text-gray-700 dark:text-gray-300 border-b border-gray-300 dark:border-zinc-700 font-bold">
                <th className="py-2.5 px-3 w-10 text-center font-mono">#</th>
                <th className="py-2.5 px-3">Trainee</th>
                <th className="py-2.5 px-3">Group &amp; Room</th>
                <th className="py-2.5 px-3 text-right">Attendance Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-zinc-800">
              {filteredTrainees.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-gray-500 dark:text-gray-400">
                    No trainees found matching the selected group or search filter.
                  </td>
                </tr>
              ) : (
                filteredTrainees.map((trainee, idx) => {
                  const isPresent = !!attendeeMap[trainee.id];

                  return (
                    <tr
                      key={trainee.id}
                      className={`hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors ${
                        isPresent
                          ? "bg-emerald-50/40 dark:bg-emerald-950/15"
                          : ""
                      }`}
                    >
                      {/* # Index */}
                      <td className="py-2.5 px-3 text-center font-mono text-gray-500">
                        {idx + 1}
                      </td>

                      {/* Trainee Name & CF Handle */}
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-gray-900 dark:text-gray-100">
                          {trainee.name}
                        </div>
                        <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                          @{trainee.cfHandle}
                        </div>
                      </td>

                      {/* Group & Room */}
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-gray-800 dark:text-gray-200">
                          {trainee.group}
                        </div>
                        <div className="text-[10px] text-gray-500 font-mono">
                          {trainee.room || "Room 101"}
                        </div>
                      </td>

                      {/* Toggle Button */}
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => togglePresent(trainee.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs transition-all cursor-pointer ${
                            isPresent
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                              : "bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-zinc-700"
                          }`}
                        >
                          {isPresent ? (
                            <>
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                              <span>Present (+30 XP)</span>
                            </>
                          ) : (
                            <span>Absent</span>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Bar */}
        <div className="bg-[#f9fafb] dark:bg-zinc-800/50 p-3 border-t border-gray-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="text-xs text-gray-600 dark:text-gray-300 font-medium">
            Showing {filteredTrainees.length} trainees ·{" "}
            <span className="text-emerald-600 dark:text-emerald-400 font-bold font-mono">
              {presentCount} Present
            </span>
          </div>

          <button
            onClick={handleSaveAttendance}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Save Attendance</span>
          </button>
        </div>
      </div>
    </div>
  );
}
