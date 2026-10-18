// src/components/master-plan/InstructorAttendance.tsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  MasterPlanSession,
  MasterXpTransaction,
  TrainingGroup,
  TraineeMasterRecord,
} from "@/lib/master-plan-data";
import {
  CheckCircle2,
  Save,
  Check,
  Zap,
  Loader2,
  X,
} from "lucide-react";
import { getServerTimeDate } from "@/lib/server-time";

export interface TraineeAttendanceStatus {
  present: boolean;
  activeInSession: boolean;
}

interface InstructorAttendanceProps {
  sessions?: MasterPlanSession[];
  trainees?: AttendanceTrainee[];
  groups?: TrainingGroup[];
  selectedDate?: string;
  onUpdateAttendance?: (
    sessionId: string,
    updatedAttendees: { traineeId: string; present: boolean; activeInSession: boolean }[],
    newTransactions: MasterXpTransaction[]
  ) => void;
  onCreateGroup?: (newGroup: TrainingGroup, initialTraineeIds?: string[]) => void;
  onAddTrainee?: (newTrainee: Partial<TraineeMasterRecord>) => void;
  onUpdateTraineeGroup?: (traineeId: string, groupName: string, roomName: string) => void;
}

export interface AttendanceTrainee {
  id: string;
  name: string;
  email: string;
  cfHandle?: string | null;
  group: string;
}

interface DisplayTrainee {
  id: string;
  name: string;
  cfHandle: string;
  group: string;
  email?: string;
}

export function InstructorAttendance({
  sessions = [],
  trainees: initialTrainees = [],
  groups: initialGroups = [],
  selectedDate,
  onUpdateAttendance,
  onCreateGroup,
}: InstructorAttendanceProps) {
  // 1. Live database groups & trainees state
  const [dbSquads, setDbSquads] = useState<{ id: string; name: string }[]>([]);
  const [dbTrainees, setDbTrainees] = useState<DisplayTrainee[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Fetch real squads and users from API
  useEffect(() => {
    let isMounted = true;
    async function fetchRealData() {
      setIsLoadingData(true);
      try {
        const [squadsRes, usersRes] = await Promise.all([
          fetch("/api/squads").then((r) => r.json()).catch(() => ({ squads: [] })),
          fetch("/api/users?role=TRAINEE").then((r) => r.json()).catch(() => ({ users: [] })),
        ]);

        if (!isMounted) return;

        const squadsList: { id: string; name: string }[] = squadsRes.squads || [];
        if (squadsList.length > 0) {
          setDbSquads(squadsList);
        }

        const usersList = (usersRes.users || []).filter(
          (user: any) => user.role === "TRAINEE"
        ) as any[];
        if (usersList.length > 0) {
          const formatted: DisplayTrainee[] = usersList.map((u) => ({
            id: u.id,
            name: u.name || "Trainee",
            cfHandle: u.cfHandle || "",
            group: u.squad?.name || "Unassigned",
            email: u.email,
          }));
          setDbTrainees(formatted);
        } else if (initialTrainees.length > 0) {
          const formatted: DisplayTrainee[] = initialTrainees.map((t) => ({
            id: t.id,
            name: t.name,
            cfHandle: t.cfHandle || "",
            group: t.group || "Unassigned",
            email: t.email,
          }));
          setDbTrainees(formatted);
        }
      } catch (err) {
        console.error("Error loading squads/users for attendance:", err);
      } finally {
        if (isMounted) setIsLoadingData(false);
      }
    }

    fetchRealData();
    return () => {
      isMounted = false;
    };
  }, [initialTrainees]);

  // Combine available trainees list
  const activeTraineesList: DisplayTrainee[] = useMemo(() => {
    if (dbTrainees.length > 0) return dbTrainees;
    if (initialTrainees.length > 0) {
      return initialTrainees.map((t) => ({
        id: t.id,
        name: t.name,
        cfHandle: t.cfHandle || "",
        group: t.group || "Unassigned",
        email: t.email,
      }));
    }
    return [];
  }, [dbTrainees, initialTrainees]);

  // Dynamic available groups: strictly the real created squads
  const availableGroups = useMemo(() => {
    const list: { name: string; count: number }[] = [];
    if (dbSquads.length > 0) {
      dbSquads.forEach((s) => {
        const count = activeTraineesList.filter((t) => t.group === s.name).length;
        list.push({ name: s.name, count });
      });
      // Trainees with unassigned or other group
      const otherCount = activeTraineesList.filter(
        (t) => !dbSquads.some((s) => s.name === t.group)
      ).length;
      if (otherCount > 0) {
        list.push({ name: "Other", count: otherCount });
      }
    } else {
      // Derive distinct groups from active trainees
      const set = new Set<string>();
      activeTraineesList.forEach((t) => set.add(t.group));
      set.forEach((g) => {
        const count = activeTraineesList.filter((t) => t.group === g).length;
        list.push({ name: g, count });
      });
    }
    return list;
  }, [dbSquads, activeTraineesList]);

  // 2. Filter & Search State
  const [selectedGroupId, setSelectedGroupId] = useState<string>("all");

  // 3. Session info state (defaults to today in UTC+3)
  const todayUtc3Date = useMemo(() => {
    const d = getServerTimeDate();
    const pad = (n: number) => n.toString().padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);

  const sessionDate = selectedDate || sessions[0]?.date || todayUtc3Date;
  const router = useRouter();

  const sessionId = useMemo(() => {
    return sessions[0]?.id || "";
  }, [sessions]);

  // Bootcamp tier is persisted server-side on the session record
  const [isBootcamp, setIsBootcamp] = useState(sessions[0]?.isBootcamp === true);
  useEffect(() => {
    setIsBootcamp(sessions[0]?.isBootcamp === true);
  }, [sessions]);

  const handleToggleBootcamp = async () => {
    const next = !isBootcamp;
    try {
      const response = await fetch("/api/attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, isBootcamp: next }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Failed to update the session.");
      }
      setIsBootcamp(next);
      setSavedNotification(
        next
          ? "Session marked as Bootcamp — present trainees earn +50 XP."
          : "Session is a regular training session again — present trainees earn +30 XP."
      );
      router.refresh();
    } catch (err) {
      setSavedNotification(
        err instanceof Error ? err.message : "The session could not be updated."
      );
    }
  };

  // 4. Trainee Status Map (traineeId -> { present, activeInSession })
  const [statusMap, setStatusMap] = useState<Record<string, TraineeAttendanceStatus>>({});

  // Subscribe to live Firestore attendance document
  useEffect(() => {
    const persisted = sessions[0]?.attendees ?? [];
    if (persisted.length > 0) {
      setStatusMap(
        Object.fromEntries(
          persisted.map((attendee) => [
            attendee.traineeId,
            { present: attendee.present, activeInSession: attendee.activeInSession },
          ])
        )
      );
    }
  }, [sessions]);

  // Initialize status map when active trainees change
  useEffect(() => {
    setStatusMap((prev) => {
      const next = { ...prev };
      activeTraineesList.forEach((t) => {
        if (!next[t.id]) {
          next[t.id] = { present: false, activeInSession: false };
        }
      });
      return next;
    });
  }, [activeTraineesList]);

  // Toggle present
  const togglePresent = (traineeId: string) => {
    setStatusMap((prev) => {
      const current = prev[traineeId] || { present: false, activeInSession: false };
      const nextPresent = !current.present;
      return {
        ...prev,
        [traineeId]: {
          present: nextPresent,
          activeInSession: nextPresent ? current.activeInSession : false,
        },
      };
    });
  };

  // Toggle active in session
  const toggleActive = (traineeId: string) => {
    setStatusMap((prev) => {
      const current = prev[traineeId] || { present: false, activeInSession: false };
      const nextActive = !current.activeInSession;
      return {
        ...prev,
        [traineeId]: {
          present: nextActive ? true : current.present,
          activeInSession: nextActive,
        },
      };
    });
  };

  // Filtered trainees list
  const filteredTrainees = useMemo(() => {
    return activeTraineesList.filter((t) => {
      // Group filter
      if (selectedGroupId !== "all") {
        if (selectedGroupId === "Other") {
          const isInSquads = dbSquads.some((s) => s.name === t.group);
          if (isInSquads) return false;
        } else if (t.group !== selectedGroupId) {
          return false;
        }
      }
      return true;
    });
  }, [activeTraineesList, selectedGroupId, dbSquads]);

  // Metrics
  const presentCount = filteredTrainees.filter((t) => statusMap[t.id]?.present).length;
  const activeCount = filteredTrainees.filter((t) => statusMap[t.id]?.activeInSession).length;
  const absentCount = filteredTrainees.length - presentCount;

  // Save attendance
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotification, setSavedNotification] = useState<string | null>(null);

  const handleSaveAttendance = async () => {
    if (selectedGroupId === "all") {
      setSavedNotification("Select a group before saving attendance.");
      return;
    }
    setIsSaving(true);
    setSavedNotification(null);

    try {
      const payloadAttendees = filteredTrainees.map((t) => {
        const st = statusMap[t.id] || { present: false, activeInSession: false };
        return {
          traineeId: t.id,
          present: st.present,
          activeInSession: st.activeInSession,
        };
      });

      const response = await fetch("/api/attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            records: payloadAttendees.map((att) => ({
              userId: att.traineeId,
              present: att.present,
              activeInSession: att.activeInSession,
            })),
          }),
      });
      const responseBody = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(responseBody.error || "Attendance request failed.");
      }

      // Notify parent if provided — with the REAL ledger rows the server just
      // wrote, never fabricated +30/+5 previews (a repeat save of the same
      // state awards nothing and must show nothing).
      if (onUpdateAttendance) {
        const serverRows: Array<{
          attendance: { userId: string };
          transactions: Array<{
            id: string;
            amount: number;
            type: string;
            reason: string;
            createdAt: string;
          }>;
        }> = responseBody.data || [];

        const newTransactions: MasterXpTransaction[] = [];
        serverRows.forEach((row) => {
          const trainee = activeTraineesList.find((t) => t.id === row.attendance.userId);
          (row.transactions || []).forEach((tx) => {
            newTransactions.push({
              id: tx.id,
              traineeId: row.attendance.userId,
              traineeName: trainee?.name || "",
              traineeHandle: trainee?.cfHandle || "",
              amount: tx.amount,
              type: tx.type as MasterXpTransaction["type"],
              reason: tx.reason,
              createdAt: new Date(tx.createdAt).toISOString(),
            });
          });
        });
        onUpdateAttendance(sessionId, payloadAttendees, newTransactions);
      }

      router.refresh();
      setSavedNotification(`Attendance saved successfully! (${presentCount} Present • ${activeCount} Active).`);
    } catch (err) {
      console.error("Save attendance error:", err);
      setSavedNotification(`Attendance could not be saved: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setIsSaving(false);
    }
  };

  if (!sessionId) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 dark:border-zinc-700 p-8 text-center text-sm text-muted-foreground">
        No community sessions are available for attendance.
      </div>
    );
  }

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Simple attendance controls */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-bold text-gray-500">Day</span>
              <input
                type="date"
                value={sessionDate}
                onChange={(event) => {
                  if (event.target.value) router.push(`/admin/attendance?date=${event.target.value}`);
                }}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-mono dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-bold text-gray-500">Group</span>
              <select
                value={selectedGroupId}
                onChange={(event) => setSelectedGroupId(event.target.value)}
                className="min-w-48 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-800"
              >
                <option value="all">Choose a group</option>
                {availableGroups.map((group) => (
                  <option key={group.name} value={group.name}>
                    {group.name} ({group.count})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <label className="flex items-center gap-1.5 cursor-pointer select-none" title="Bootcamp sessions award +50 XP for attendance instead of +30. Can only be changed before attendance is recorded.">
              <input
                type="checkbox"
                checked={isBootcamp}
                onChange={handleToggleBootcamp}
                className="h-4 w-4 accent-amber-500"
              />
              <span className="font-bold text-gray-600 dark:text-gray-300">Bootcamp (+50 XP)</span>
            </label>
            <span>{presentCount} present</span>
            <span>{activeCount} active</span>
            <button
              onClick={handleSaveAttendance}
              disabled={isSaving || selectedGroupId === "all"}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save
            </button>
          </div>
        </div>

        {/* Success Alert Banner */}
        {savedNotification && (
          <div className="mt-3.5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 flex items-center justify-between text-emerald-900 dark:text-emerald-200 text-xs font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{savedNotification}</span>
            </div>
            <button
              onClick={() => setSavedNotification(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:opacity-75 p-0.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* 3. Ultra-Clean Trainees Attendance Table */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-zinc-800/80 text-gray-700 dark:text-gray-300 border-b border-gray-200 dark:border-zinc-800 font-bold">
                <th className="py-3 px-3 w-10 text-center font-mono">#</th>
                <th className="py-3 px-4">Trainee</th>
                <th className="py-3 px-3 text-center">Attendance</th>
                <th className="py-3 px-3 text-center">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
              {filteredTrainees.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-gray-400 dark:text-gray-500 text-xs">
                    {isLoadingData
                      ? "Loading trainees list..."
                      : "No trainees found matching the search or selected group filter."}
                  </td>
                </tr>
              ) : (
                filteredTrainees.map((trainee, idx) => {
                  const status = statusMap[trainee.id] || { present: false, activeInSession: false };
                  const isPresent = status.present;
                  const isActive = status.activeInSession;
                  return (
                    <tr
                      key={trainee.id}
                      className={`hover:bg-gray-50/80 dark:hover:bg-zinc-800/40 transition-colors ${
                        isPresent
                          ? "bg-emerald-50/20 dark:bg-emerald-950/10"
                          : isActive
                          ? "bg-amber-50/20 dark:bg-amber-950/10"
                          : ""
                      }`}
                    >
                      {/* # Index */}
                      <td className="py-3.5 px-3 text-center font-mono text-gray-400">
                        {idx + 1}
                      </td>

                      {/* Trainee Name & CF Handle */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-gray-900 dark:text-gray-100 text-xs sm:text-sm">
                          {trainee.name}
                        </div>
                        <div className="text-[11px] font-mono text-blue-600 dark:text-sky-400">
                          @{trainee.cfHandle}
                        </div>
                      </td>

                      {/* Attendance Toggle Button */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => togglePresent(trainee.id)}
                          className={`w-full py-2 px-3 rounded-lg font-bold text-xs transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center justify-center gap-1.5 ${
                            isPresent
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs font-extrabold"
                              : "bg-gray-100 dark:bg-zinc-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-zinc-700 hover:border-emerald-400"
                          }`}
                          title={`Click to toggle session attendance (+${isBootcamp ? 50 : 30} XP)`}
                        >
                          <Check className={`w-4 h-4 ${isPresent ? "stroke-[3]" : "opacity-40"}`} />
                          <span>{isPresent ? "Present" : "Attend"}</span>
                        </button>
                      </td>

                      {/* Active in Session Toggle Button */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleActive(trainee.id)}
                          className={`w-full py-2 px-3 rounded-lg font-bold text-xs transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center justify-center gap-1.5 ${
                            isActive
                              ? "bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-2xs font-extrabold"
                              : "bg-gray-100 dark:bg-zinc-800 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-zinc-700 hover:border-amber-400"
                          }`}
                          title="Click to toggle active participation (+5 XP)"
                        >
                          <Zap className={`w-4 h-4 ${isActive ? "fill-slate-950" : "text-amber-500 opacity-50"}`} />
                          <span>{isActive ? "Active" : "Make active"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary with Action */}
        <div className="bg-gray-50 dark:bg-zinc-800/60 p-4 border-t border-gray-200 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-gray-600 dark:text-gray-300 font-medium">
            Showing {filteredTrainees.length} trainees •{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">{presentCount} Present</strong> •{" "}
            <strong className="text-amber-600 dark:text-amber-400">{activeCount} Active</strong> •{" "}
            <span className="text-gray-400">{absentCount} Absent</span>
          </div>

          <button
            onClick={handleSaveAttendance}
            disabled={isSaving || selectedGroupId === "all"}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Attendance Now</span>
          </button>
        </div>
      </div>

    </div>
  );
}
