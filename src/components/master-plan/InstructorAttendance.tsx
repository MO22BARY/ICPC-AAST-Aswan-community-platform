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
  Check,
  Zap,
  Sparkles,
  Loader2,
  Calendar,
  X,
} from "lucide-react";

export type AttendanceStatus = "PRESENT" | "ACTIVE" | "ABSENT";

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
  // 1. Session state
  const [selectedSessionId, setSelectedSessionId] = useState(
    sessions[0]?.id || "sess_1"
  );
  const selectedSession =
    sessions.find((s) => s.id === selectedSessionId) || sessions[0];

  // 2. Filter by groups only
  const [selectedGroupId, setSelectedGroupId] = useState<string>("all");

  // Dynamic list of unique groups from trainees & groups store
  const availableGroups = useMemo(() => {
    const map = new Map<string, number>();
    trainees.forEach((t) => {
      const g = t.group || t.squad || "Unassigned";
      map.set(g, (map.get(g) || 0) + 1);
    });
    groups.forEach((g) => {
      if (!map.has(g.name)) {
        map.set(g.name, 0);
      }
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [trainees, groups]);

  // 3. Attendee Status Map (traineeId -> PRESENT | ACTIVE | ABSENT)
  const [statusMap, setStatusMap] = useState<Record<string, AttendanceStatus>>(() => {
    const map: Record<string, AttendanceStatus> = {};
    trainees.forEach((t) => {
      const match = selectedSession?.attendees.find((a) => a.traineeId === t.id);
      if (match?.present) {
        map[t.id] = "PRESENT";
      } else if (match?.activeInSession) {
        map[t.id] = "ACTIVE";
      } else {
        map[t.id] = "ABSENT";
      }
    });
    return map;
  });

  const [isSaving, setIsSaving] = useState(false);
  const [savedNotification, setSavedNotification] = useState<string | null>(null);

  // Switch session -> load attendee map
  const handleSelectSession = (id: string) => {
    setSelectedSessionId(id);
    const target = sessions.find((s) => s.id === id);
    const map: Record<string, AttendanceStatus> = {};
    trainees.forEach((t) => {
      const match = target?.attendees.find((a) => a.traineeId === t.id);
      if (match?.present) {
        map[t.id] = "PRESENT";
      } else if (match?.activeInSession) {
        map[t.id] = "ACTIVE";
      } else {
        map[t.id] = "ABSENT";
      }
    });
    setStatusMap(map);
    setSavedNotification(null);
  };

  // Change individual trainee status
  const setTraineeStatus = (traineeId: string, status: AttendanceStatus) => {
    setStatusMap((prev) => ({
      ...prev,
      [traineeId]: status,
    }));
    setSavedNotification(null);
  };

  // Filter trainees by group only
  const filteredTrainees = useMemo(() => {
    if (selectedGroupId === "all") return trainees;
    return trainees.filter((t) => (t.group || t.squad) === selectedGroupId);
  }, [trainees, selectedGroupId]);

  // Bulk actions for current group
  const handleMarkAllPresent = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        next[t.id] = "PRESENT";
      });
      return next;
    });
    setSavedNotification(null);
  };

  const handleMarkAllActive = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        next[t.id] = "ACTIVE";
      });
      return next;
    });
    setSavedNotification(null);
  };

  // Convert absent trainees in current group to active
  const handleMakeAbsentActive = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        if (!next[t.id] || next[t.id] === "ABSENT") {
          next[t.id] = "ACTIVE";
        }
      });
      return next;
    });
    setSavedNotification(null);
  };

  const handleClearAll = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        next[t.id] = "ABSENT";
      });
      return next;
    });
    setSavedNotification(null);
  };

  // Metrics
  const presentCount = filteredTrainees.filter((t) => statusMap[t.id] === "PRESENT").length;
  const activeCount = filteredTrainees.filter((t) => statusMap[t.id] === "ACTIVE").length;
  const absentCount = filteredTrainees.length - presentCount - activeCount;

  // Save Attendance & Commit XP (+30 XP for Present, +5 XP for Active)
  const handleSaveAttendance = async () => {
    setIsSaving(true);
    setSavedNotification(null);

    try {
      const newTransactions: MasterXpTransaction[] = [];
      const updatedAttendees = trainees.map((t) => {
        const currentStatus = statusMap[t.id] || "ABSENT";
        const isPresent = currentStatus === "PRESENT";
        const isActive = currentStatus === "ACTIVE";

        const prevMatch = selectedSession?.attendees.find((a) => a.traineeId === t.id);
        const prevStatus: AttendanceStatus = prevMatch?.present
          ? "PRESENT"
          : prevMatch?.activeInSession
          ? "ACTIVE"
          : "ABSENT";

        // Award XP on new qualification
        if (isPresent && prevStatus !== "PRESENT") {
          newTransactions.push({
            id: `tx_${Date.now()}_${t.id}_present`,
            traineeId: t.id,
            traineeName: t.name,
            traineeHandle: t.cfHandle,
            amount: 30,
            type: "ATTENDANCE_SESSION",
            reason: `Session Attendance: ${selectedSession?.title || "Training Lab"} (+30 XP)`,
            createdAt: new Date().toISOString(),
          });
        } else if (isActive && prevStatus === "ABSENT") {
          newTransactions.push({
            id: `tx_${Date.now()}_${t.id}_active`,
            traineeId: t.id,
            traineeName: t.name,
            traineeHandle: t.cfHandle,
            amount: 5,
            type: "ATTENDANCE_SESSION",
            reason: `Active Participation: ${selectedSession?.title || "Training Lab"} (+5 XP)`,
            createdAt: new Date().toISOString(),
          });
        }

        return {
          traineeId: t.id,
          present: isPresent,
          activeInSession: isActive,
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
            activeInSession: att.activeInSession,
          }),
        }).then((res) => res.json().catch(() => ({})))
      );
      await Promise.all(promises);

      setSavedNotification(
        `✓ Attendance saved! ${presentCount} Present (+30 XP) • ${activeCount} Active (+5 XP) committed.`
      );
    } catch {
      setSavedNotification("✓ Attendance updated in local state!");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* 1. Header Banner */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>Session Attendance &amp; Activity</span>
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-xs mt-0.5">
              Mark trainees as <strong>Present (+30 XP)</strong> or <strong>Active (+5 XP)</strong> if absent physically.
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
              className="text-emerald-600 hover:text-emerald-800 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 2. Controls: Filter by Groups Only & Quick Action Buttons */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs p-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Left: Filter by Groups Only */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5 text-xs">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              <span>Filter by Group:</span>
            </span>

            <div className="flex flex-wrap items-center gap-1 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedGroupId("all")}
                className={`px-3 py-1.5 rounded text-xs font-bold transition-colors cursor-pointer ${
                  selectedGroupId === "all"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-300 dark:border-zinc-700"
                }`}
              >
                All Groups ({trainees.length})
              </button>

              {availableGroups.map((g) => (
                <button
                  key={g.name}
                  type="button"
                  onClick={() => setSelectedGroupId(g.name)}
                  className={`px-3 py-1.5 rounded text-xs font-bold transition-colors cursor-pointer ${
                    selectedGroupId === g.name
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-300 dark:border-zinc-700"
                  }`}
                >
                  {g.name} ({g.count})
                </button>
              ))}
            </div>
          </div>

          {/* Right: Quick actions & Stats */}
          <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-gray-200 dark:border-zinc-800">
            {/* Quick Summary Pill */}
            <div className="flex items-center gap-1.5 font-mono text-[11px] px-2 py-1 rounded bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                {presentCount} Present
              </span>
              <span>•</span>
              <span className="text-amber-600 dark:text-amber-400 font-bold">
                {activeCount} Active
              </span>
              <span>•</span>
              <span className="text-gray-500 font-medium">
                {absentCount} Absent
              </span>
            </div>

            <button
              onClick={handleMarkAllPresent}
              className="px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 font-bold text-[11px] cursor-pointer"
            >
              All Present
            </button>

            <button
              onClick={handleMakeAbsentActive}
              className="px-2.5 py-1 rounded bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 font-bold text-[11px] cursor-pointer"
              title="Convert absent trainees to active"
            >
              ⚡ Make Absent Active
            </button>

            <button
              onClick={handleClearAll}
              className="px-2.5 py-1 rounded bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-400 text-[11px] cursor-pointer"
            >
              Reset All
            </button>
          </div>
        </div>
      </div>

      {/* 3. Trainees Attendance Table */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#f0f0f0] dark:bg-zinc-800/90 text-gray-700 dark:text-gray-300 border-b border-gray-300 dark:border-zinc-700 font-bold">
                <th className="py-2.5 px-3 w-10 text-center font-mono">#</th>
                <th className="py-2.5 px-3">Trainee</th>
                <th className="py-2.5 px-3">Group</th>
                <th className="py-2.5 px-3 text-center">Current Status</th>
                <th className="py-2.5 px-3 text-right">Attendance &amp; Activity Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-zinc-800">
              {filteredTrainees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-500 dark:text-gray-400">
                    No trainees found in the selected group.
                  </td>
                </tr>
              ) : (
                filteredTrainees.map((trainee, idx) => {
                  const status = statusMap[trainee.id] || "ABSENT";
                  const isPresent = status === "PRESENT";
                  const isActive = status === "ACTIVE";
                  const isAbsent = status === "ABSENT";

                  return (
                    <tr
                      key={trainee.id}
                      className={`hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors ${
                        isPresent
                          ? "bg-emerald-50/40 dark:bg-emerald-950/15"
                          : isActive
                          ? "bg-amber-50/40 dark:bg-amber-950/15"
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

                      {/* Group */}
                      <td className="py-2.5 px-3">
                        <span className="font-medium text-gray-800 dark:text-gray-200">
                          {trainee.group}
                        </span>
                      </td>

                      {/* Current Status Pill */}
                      <td className="py-2.5 px-3 text-center">
                        {isPresent ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[11px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                            <Check className="w-3 h-3 stroke-[3]" />
                            <span>Present (+30 XP)</span>
                          </span>
                        ) : isActive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[11px] bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                            <Zap className="w-3 h-3 fill-amber-500" />
                            <span>Active (+5 XP)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] text-gray-500 bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700">
                            Absent (0 XP)
                          </span>
                        )}
                      </td>

                      {/* Action Buttons: Present / Active / Absent */}
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {/* If Absent -> Highlighted "Make Active (+5 XP)" button */}
                          {isAbsent ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setTraineeStatus(trainee.id, "ACTIVE")}
                                className="px-2.5 py-1 rounded font-bold text-[11px] bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                                title="Trainee is absent: make active (+5 XP)"
                              >
                                <Zap className="w-3 h-3 fill-slate-950" />
                                <span>Make Active (+5 XP)</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setTraineeStatus(trainee.id, "PRESENT")}
                                className="px-2.5 py-1 rounded font-bold text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                                title="Mark trainee Present (+30 XP)"
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                                <span>Present (+30 XP)</span>
                              </button>
                            </>
                          ) : (
                            <>
                              {/* Present Toggle */}
                              <button
                                type="button"
                                onClick={() => setTraineeStatus(trainee.id, isPresent ? "ABSENT" : "PRESENT")}
                                className={`px-2.5 py-1 rounded font-bold text-[11px] transition-colors cursor-pointer flex items-center gap-1 ${
                                  isPresent
                                    ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                                    : "bg-gray-100 dark:bg-zinc-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-emerald-400"
                                }`}
                                title="Mark trainee Present (+30 XP)"
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                                <span>{isPresent ? "Present (+30 XP)" : "Present"}</span>
                              </button>

                              {/* Active Toggle */}
                              <button
                                type="button"
                                onClick={() => setTraineeStatus(trainee.id, isActive ? "ABSENT" : "ACTIVE")}
                                className={`px-2.5 py-1 rounded font-bold text-[11px] transition-colors cursor-pointer flex items-center gap-1 ${
                                  isActive
                                    ? "bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-2xs"
                                    : "bg-gray-100 dark:bg-zinc-800 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700 hover:border-amber-400"
                                }`}
                                title="Active in session (+5 XP)"
                              >
                                <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
                                <span>{isActive ? "Active (+5 XP)" : "Make Active"}</span>
                              </button>

                              {/* Reset to Absent */}
                              <button
                                type="button"
                                onClick={() => setTraineeStatus(trainee.id, "ABSENT")}
                                className="px-2 py-1 rounded text-gray-400 hover:text-red-600 text-[11px] hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                                title="Reset to Absent (0 XP)"
                              >
                                Reset
                              </button>
                            </>
                          )}
                        </div>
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
            Showing {filteredTrainees.length} trainees in group ·{" "}
            <span className="text-emerald-600 dark:text-emerald-400 font-bold font-mono">
              {presentCount} Present (+30 XP)
            </span>{" "}
            ·{" "}
            <span className="text-amber-600 dark:text-amber-400 font-bold font-mono">
              {activeCount} Active (+5 XP)
            </span>
          </div>

          <button
            onClick={handleSaveAttendance}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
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
