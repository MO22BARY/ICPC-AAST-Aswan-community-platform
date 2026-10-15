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
  Users,
  Save,
  Check,
  Zap,
  Loader2,
  Calendar,
  X,
  Search,
  Filter,
  RotateCcw,
  Plus,
  Clock,
  QrCode,
} from "lucide-react";
import {
  subscribeSquads,
  subscribeAttendanceSession,
  saveAttendanceRealtime,
  saveSquadRealtime,
  RealtimeSquad,
} from "@/lib/realtime-service";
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
  const [isFirestoreConnected, setIsFirestoreConnected] = useState(true);

  // Subscribe to live Firestore squads
  useEffect(() => {
    const unsubSquads = subscribeSquads((liveSquads) => {
      if (liveSquads && liveSquads.length > 0) {
        setDbSquads(liveSquads.map((s) => ({ id: s.id, name: s.name })));
      }
      setIsFirestoreConnected(true);
    });

    return () => unsubSquads();
  }, []);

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
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [attendanceMode, setAttendanceMode] = useState<"manual" | "qr">("manual");
  const [qrScanValue, setQrScanValue] = useState("");
  const [qrScanMessage, setQrScanMessage] = useState<string | null>(null);

  // 3. Session info state (defaults to today in UTC+3)
  const todayUtc3Date = useMemo(() => {
    const d = getServerTimeDate();
    const pad = (n: number) => n.toString().padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);

  const sessionDate = selectedDate || sessions[0]?.date || todayUtc3Date;
  const sessionTitle = sessions[0]?.title || "";
  const router = useRouter();

  const sessionId = useMemo(() => {
    return sessions[0]?.id || "";
  }, [sessions]);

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

  useEffect(() => {
    if (!sessionId) return;
    const unsubAttendance = subscribeAttendanceSession(sessionId, (liveSession) => {
      if (liveSession && liveSession.statusMap) {
        setStatusMap((prev) => ({
          ...prev,
          ...liveSession.statusMap,
        }));
      }
    });

    return () => unsubAttendance();
  }, [sessionId]);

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
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const nameMatch = t.name.toLowerCase().includes(q);
        const handleMatch = t.cfHandle.toLowerCase().includes(q);
        const emailMatch = t.email?.toLowerCase().includes(q);
        if (!nameMatch && !handleMatch && !emailMatch) return false;
      }
      return true;
    });
  }, [activeTraineesList, selectedGroupId, searchQuery, dbSquads]);

  const handleQrScan = (event: React.FormEvent) => {
    event.preventDefault();
    if (selectedGroupId === "all") {
      setQrScanMessage("Select a group before scanning attendance.");
      return;
    }
    const value = qrScanValue.trim().toLowerCase();
    if (!value) return;

    const trainee = filteredTrainees.find(
      (candidate) =>
        candidate.id.toLowerCase() === value ||
        candidate.cfHandle.toLowerCase() === value ||
        candidate.email?.toLowerCase() === value
    );

    if (!trainee) {
      setQrScanMessage("No trainee in the selected group matches this QR value.");
      return;
    }

    setStatusMap((prev) => ({
      ...prev,
      [trainee.id]: { present: true, activeInSession: prev[trainee.id]?.activeInSession ?? false },
    }));
    setQrScanValue("");
    setQrScanMessage(`${trainee.name} marked present.`);
  };

  // Bulk actions for visible trainees
  const handleMarkAllPresent = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        const cur = next[t.id] || { present: false, activeInSession: false };
        next[t.id] = { ...cur, present: true };
      });
      return next;
    });
  };

  const handleMarkAllActiveAndPresent = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        next[t.id] = { present: true, activeInSession: true };
      });
      return next;
    });
  };

  const handleResetAll = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        next[t.id] = { present: false, activeInSession: false };
      });
      return next;
    });
  };

  // Metrics
  const presentCount = filteredTrainees.filter((t) => statusMap[t.id]?.present).length;
  const activeCount = filteredTrainees.filter((t) => statusMap[t.id]?.activeInSession).length;
  const absentCount = filteredTrainees.length - presentCount;

  // Add Group Modal state
  const [isAddGroupModalOpen, setIsAddGroupModalOpen] = useState(false);
  const [newGroupNameInput, setNewGroupNameInput] = useState("");
  const [isCreatingGroupLoading, setIsCreatingGroupLoading] = useState(false);

  const handleQuickCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupNameInput.trim();
    if (!trimmed) return;

    setIsCreatingGroupLoading(true);
    try {
      const id = `grp_${Date.now()}`;
      const newSquad: RealtimeSquad = {
        id,
        name: trimmed,
        description: `Training cohort created by instructor`,
        level: trimmed,
        sessionMode: "PHYSICAL",
        memberCount: 0,
        createdAt: new Date().toISOString(),
      };

      // 1. Save to Firestore realtime
      await saveSquadRealtime(newSquad);

      // 2. Save via API
      await fetch("/api/squads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, description: newSquad.description }),
      }).catch(() => ({}));

      // Update local squads
      setDbSquads((prev) => [...prev, { id, name: trimmed }]);
      setSelectedGroupId(trimmed);
      setNewGroupNameInput("");
      setIsAddGroupModalOpen(false);
    } catch (err) {
      console.error("Error creating quick squad:", err);
    } finally {
      setIsCreatingGroupLoading(false);
    }
  };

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
            mode: attendanceMode,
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

      // Realtime sync session to Firestore database
      await saveAttendanceRealtime({
        id: sessionId,
        sessionId,
        sessionTitle,
        groupId: selectedGroupId,
        date: sessionDate,
        statusMap,
        metrics: {
          present: presentCount,
          active: activeCount,
          absent: absentCount,
        },
      }).catch((err) => {
        console.warn("Firestore realtime sync note for attendance:", err);
      });

      // Notify parent if provided
      if (onUpdateAttendance) {
        const newTransactions: MasterXpTransaction[] = [];
        payloadAttendees.forEach((att) => {
          if (att.present) {
            newTransactions.push({
              id: `tx_${Date.now()}_${att.traineeId}_present`,
              traineeId: att.traineeId,
              traineeName: activeTraineesList.find((t) => t.id === att.traineeId)?.name || "",
              traineeHandle: activeTraineesList.find((t) => t.id === att.traineeId)?.cfHandle || "",
              amount: 30,
              type: "ATTENDANCE_SESSION",
              reason: `Session Attendance: ${sessionTitle} (+30 XP)`,
              createdAt: new Date().toISOString(),
            });
          }
          if (att.activeInSession) {
            newTransactions.push({
              id: `tx_${Date.now()}_${att.traineeId}_active`,
              traineeId: att.traineeId,
              traineeName: activeTraineesList.find((t) => t.id === att.traineeId)?.name || "",
              traineeHandle: activeTraineesList.find((t) => t.id === att.traineeId)?.cfHandle || "",
              amount: 5,
              type: "ATTENDANCE_SESSION",
              reason: `Active Participation: ${sessionTitle} (+5 XP)`,
              createdAt: new Date().toISOString(),
            });
          }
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
      {/* 1. Sleek, Simple Header with Session Info & Metrics */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600 dark:text-sky-400" />
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-gray-100">
                Attendance &amp; Participation Manager
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Cloud Sync
              </span>
            </div>

            {/* Inline editable session title and date */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1 rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 p-1">
                <button
                  type="button"
                  onClick={() => setAttendanceMode("manual")}
                  className={`rounded-md px-2.5 py-1.5 font-bold ${attendanceMode === "manual" ? "bg-blue-600 text-white" : "text-gray-500"}`}
                >
                  Manual
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceMode("qr")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-bold ${attendanceMode === "qr" ? "bg-amber-500 text-slate-950" : "text-gray-500"}`}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  QR
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">Session Title:</span>
                <input
                  type="text"
                  value={sessionTitle}
                  readOnly
                  className="px-2.5 py-1 text-xs rounded-md border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-semibold focus:outline-hidden focus:ring-1 focus:ring-blue-500 w-64 sm:w-72"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-blue-500" />
                  Date (UTC+3):
                </span>
                <input
                  type="date"
                  value={sessionDate}
                  onChange={(event) => {
                    const nextDate = event.target.value;
                    if (nextDate) router.push(`/admin/attendance?date=${nextDate}`);
                  }}
                  className="px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-mono focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {attendanceMode === "qr" && (
                <form
                  onSubmit={handleQrScan}
                  className="rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-950/20"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <QrCode className="h-5 w-5 text-amber-600" />
                    <div className="flex-1">
                      <p className="font-bold text-amber-900 dark:text-amber-200">QR attendance</p>
                      <p className="text-[11px] text-amber-800 dark:text-amber-300">
                        Select a group, focus this field, then scan a trainee QR code containing their ID, handle, or email.
                      </p>
                    </div>
                    <input
                      autoFocus
                      value={qrScanValue}
                      onChange={(event) => {
                        setQrScanValue(event.target.value);
                        setQrScanMessage(null);
                      }}
                      placeholder="Scan trainee QR value"
                      className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs dark:border-amber-800 dark:bg-zinc-900"
                    />
                    <button type="submit" className="rounded-lg bg-amber-500 px-3 py-2 font-bold text-slate-950">
                      Mark present
                    </button>
                  </div>
                  {qrScanMessage && <p className="mt-2 text-xs font-semibold text-amber-800 dark:text-amber-200">{qrScanMessage}</p>}
                </form>
              )}
            </div>
          </div>

          {/* Metrics & Save Button */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-50 dark:bg-zinc-800/80 border border-gray-200 dark:border-zinc-700 font-mono text-xs">
              <div className="text-center px-1">
                <div className="text-[10px] text-gray-400 font-sans">Total</div>
                <div className="font-bold text-gray-700 dark:text-gray-300">{filteredTrainees.length}</div>
              </div>
              <span className="text-gray-300 dark:text-zinc-600">|</span>
              <div className="text-center px-1">
                <div className="text-[10px] text-emerald-600 font-sans">Present</div>
                <div className="font-bold text-emerald-600 dark:text-emerald-400">{presentCount}</div>
              </div>
              <span className="text-gray-300 dark:text-zinc-600">|</span>
              <div className="text-center px-1">
                <div className="text-[10px] text-amber-600 font-sans">Active</div>
                <div className="font-bold text-amber-600 dark:text-amber-400">{activeCount}</div>
              </div>
              <span className="text-gray-300 dark:text-zinc-600">|</span>
              <div className="text-center px-1">
                <div className="text-[10px] text-gray-400 font-sans">Absent</div>
                <div className="font-bold text-gray-500">{absentCount}</div>
              </div>
            </div>

            <button
              onClick={handleSaveAttendance}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save Attendance</span>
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

      {/* 2. Simplified Controls: Only Custom Groups & Search & Fast Bulk Actions */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs p-3.5 space-y-3">
        {/* Row 1: Groups Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5 text-xs mr-1">
              <Filter className="w-3.5 h-3.5 text-blue-600" />
              <span>Filter by Group:</span>
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedGroupId("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  selectedGroupId === "all"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-200 dark:border-zinc-700"
                }`}
              >
                All Trainees ({activeTraineesList.length})
              </button>

              {availableGroups.map((g) => (
                <button
                  key={g.name}
                  type="button"
                  onClick={() => setSelectedGroupId(g.name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                    selectedGroupId === g.name
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-200 dark:border-zinc-700"
                  }`}
                >
                  <span>{g.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      selectedGroupId === g.name
                        ? "bg-blue-700 text-white"
                        : "bg-gray-200 dark:bg-zinc-700 text-gray-600 dark:text-gray-400"
                    }`}
                  >
                    {g.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick "+ New Group" Button */}
          <button
            type="button"
            onClick={() => setIsAddGroupModalOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-blue-600 dark:text-sky-400 border border-gray-200 dark:border-zinc-700 text-xs font-bold cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Add New Group</span>
          </button>
        </div>

        {/* Row 2: Search & Quick Bulk Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2.5 border-t border-gray-100 dark:border-zinc-800">
          {/* Search Box */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search trainee by name, handle, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Quick Bulk Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleMarkAllPresent}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer shadow-2xs flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>✓ Mark All Present (+30 XP)</span>
            </button>

            <button
              type="button"
              onClick={handleMarkAllActiveAndPresent}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs cursor-pointer shadow-2xs flex items-center gap-1"
            >
              <Zap className="w-3.5 h-3.5 fill-slate-950" />
              <span>⚡ Mark All Active (+35 XP)</span>
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              className="px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-gray-400 text-xs font-semibold cursor-pointer flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Selection</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Ultra-Clean Trainees Attendance Table */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-zinc-800/80 text-gray-700 dark:text-gray-300 border-b border-gray-200 dark:border-zinc-800 font-bold">
                <th className="py-3 px-3 w-10 text-center font-mono">#</th>
                <th className="py-3 px-4">Trainee</th>
                <th className="py-3 px-3">Group</th>
                <th className="py-3 px-3 text-center w-44">Session Attendance (+30 XP)</th>
                <th className="py-3 px-3 text-center w-44">Active Engagement (+5 XP)</th>
                <th className="py-3 px-4 text-center w-52">Status &amp; Earned XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
              {filteredTrainees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400 dark:text-gray-500 text-xs">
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
                  const isBoth = isPresent && isActive;

                  return (
                    <tr
                      key={trainee.id}
                      className={`hover:bg-gray-50/80 dark:hover:bg-zinc-800/40 transition-colors ${
                        isBoth
                          ? "bg-emerald-50/40 dark:bg-emerald-950/20"
                          : isPresent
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

                      {/* Group */}
                      <td className="py-3.5 px-3">
                        <span className="inline-block px-2.5 py-0.5 rounded-full font-bold text-[11px] bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-900/60 font-mono">
                          {trainee.group}
                        </span>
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
                          title="Click to toggle session attendance (+30 XP)"
                        >
                          <Check className={`w-4 h-4 ${isPresent ? "stroke-[3]" : "opacity-40"}`} />
                          <span>{isPresent ? "✓ Present (+30 XP)" : "Mark Present"}</span>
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
                          <span>{isActive ? "⚡ Active (+5 XP)" : "Mark Active"}</span>
                        </button>
                      </td>

                      {/* Overall Status Badge */}
                      <td className="py-3.5 px-4 text-center">
                        {isBoth ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-[11px] bg-gradient-to-r from-emerald-100 to-amber-100 dark:from-emerald-950/60 dark:to-amber-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800 shadow-2xs">
                            <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                            <span>Present + Active (+35 XP)</span>
                          </span>
                        ) : isPresent ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold text-[11px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Present (+30 XP)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] text-gray-400 dark:text-gray-500 bg-gray-50 dark:bg-zinc-800/40 border border-gray-200 dark:border-zinc-700/60 font-medium">
                            Absent (0 XP)
                          </span>
                        )}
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
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Attendance Now</span>
          </button>
        </div>
      </div>

      {/* Quick Add Group Modal */}
      {isAddGroupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-xl border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-blue-600" />
                <span>Add New Training Group</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddGroupModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickCreateGroup} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Group Name (e.g., Level 1, Level 2, Level 3):
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Level 1"
                  value={newGroupNameInput}
                  onChange={(e) => setNewGroupNameInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddGroupModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingGroupLoading || !newGroupNameInput.trim()}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-2xs"
                >
                  {isCreatingGroupLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Create Group</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
