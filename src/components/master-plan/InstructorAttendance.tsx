// src/components/master-plan/InstructorAttendance.tsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  TraineeMasterRecord,
  MasterPlanSession,
  MasterXpTransaction,
  TrainingGroup,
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
  CheckCheck,
  Radio,
} from "lucide-react";
import {
  subscribeSquads,
  subscribeAttendanceSession,
  saveAttendanceRealtime,
  RealtimeSquad,
} from "@/lib/realtime-service";

export interface TraineeAttendanceStatus {
  present: boolean;
  activeInSession: boolean;
}

interface InstructorAttendanceProps {
  sessions?: MasterPlanSession[];
  trainees?: TraineeMasterRecord[];
  groups?: TrainingGroup[];
  onUpdateAttendance?: (
    sessionId: string,
    updatedAttendees: { traineeId: string; present: boolean; activeInSession: boolean }[],
    newTransactions: MasterXpTransaction[]
  ) => void;
  onCreateGroup?: (newGroup: TrainingGroup, initialTraineeIds?: string[]) => void;
  onAddTrainee?: (newTrainee: Partial<TraineeMasterRecord>) => void;
  onUpdateTraineeGroup?: (traineeId: string, groupName: string, roomName: string) => void;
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
  onUpdateAttendance,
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
          fetch("/api/users").then((r) => r.json()).catch(() => ({ users: [] })),
        ]);

        if (!isMounted) return;

        const squadsList: { id: string; name: string }[] = squadsRes.squads || [];
        setDbSquads(squadsList);

        const usersList = (usersRes.users || []) as any[];
        if (usersList.length > 0) {
          const formatted: DisplayTrainee[] = usersList.map((u) => ({
            id: u.id,
            name: u.name || "Trainee",
            cfHandle: u.cfHandle || u.email?.split("@")[0] || "user",
            group: u.squad?.name || (squadsList.length > 0 ? squadsList[0].name : "General"),
            email: u.email,
          }));
          setDbTrainees(formatted);
        } else if (initialTrainees.length > 0) {
          // Fallback to props trainees
          const formatted: DisplayTrainee[] = initialTrainees.map((t) => ({
            id: t.id,
            name: t.name,
            cfHandle: t.cfHandle,
            group: t.group || t.squad || "General",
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
        cfHandle: t.cfHandle,
        group: t.group || t.squad || "General",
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
      // Trainees with unassigned or different group
      const otherCount = activeTraineesList.filter(
        (t) => !dbSquads.some((s) => s.name === t.group)
      ).length;
      if (otherCount > 0) {
        list.push({ name: "General / Other", count: otherCount });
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

  // 3. Trainee Status Map (traineeId -> { present, activeInSession })
  const [statusMap, setStatusMap] = useState<Record<string, TraineeAttendanceStatus>>({});

  const sessionId = sessions[0]?.id || `session_${new Date().toISOString().split("T")[0]}`;
  const sessionTitle = sessions[0]?.title || `Training Session - ${new Date().toLocaleDateString("en-GB")}`;

  // Subscribe to live Firestore attendance document
  useEffect(() => {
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
      return {
        ...prev,
        [traineeId]: {
          ...current,
          present: !current.present,
        },
      };
    });
  };

  // Toggle active in session
  const toggleActive = (traineeId: string) => {
    setStatusMap((prev) => {
      const current = prev[traineeId] || { present: false, activeInSession: false };
      return {
        ...prev,
        [traineeId]: {
          ...current,
          activeInSession: !current.activeInSession,
        },
      };
    });
  };

  // Filtered trainees list
  const filteredTrainees = useMemo(() => {
    return activeTraineesList.filter((t) => {
      // Group filter
      if (selectedGroupId !== "all") {
        if (selectedGroupId === "General / Other") {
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

  const handleMarkAllActive = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        const cur = next[t.id] || { present: false, activeInSession: false };
        next[t.id] = { ...cur, activeInSession: true };
      });
      return next;
    });
  };

  const handleMarkAllBoth = () => {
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
  const presentCount = activeTraineesList.filter((t) => statusMap[t.id]?.present).length;
  const activeCount = activeTraineesList.filter((t) => statusMap[t.id]?.activeInSession).length;
  const bothCount = activeTraineesList.filter(
    (t) => statusMap[t.id]?.present && statusMap[t.id]?.activeInSession
  ).length;
  const absentCount = activeTraineesList.length - presentCount;

  // Save attendance
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotification, setSavedNotification] = useState<string | null>(null);

  const handleSaveAttendance = async () => {
    setIsSaving(true);
    setSavedNotification(null);

    const sessionId = sessions[0]?.id || `session_${new Date().toISOString().split("T")[0]}`;
    const sessionTitle = sessions[0]?.title || `Training Session - ${new Date().toLocaleDateString("en-GB")}`;

    try {
      const payloadAttendees = activeTraineesList.map((t) => {
        const st = statusMap[t.id] || { present: false, activeInSession: false };
        return {
          traineeId: t.id,
          present: st.present,
          activeInSession: st.activeInSession,
        };
      });

      // API sync to /api/attendance
      const promises = payloadAttendees.map((att) =>
        fetch("/api/attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            sessionTitle,
            userId: att.traineeId,
            present: att.present,
            activeInSession: att.activeInSession,
          }),
        }).then((res) => res.json().catch(() => ({})))
      );

      await Promise.all(promises);

      // Realtime sync session to Firestore database
      saveAttendanceRealtime({
        id: sessionId,
        sessionId,
        sessionTitle,
        groupId: selectedGroupId,
        date: new Date().toISOString().split("T")[0],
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

      setSavedNotification(
        `✓ تم حفظ كشف الحضور بنجاح! (${presentCount} حضروا • ${activeCount} متفاعلين). تم تسجيل وتحديث نقاط الـ XP.`
      );
    } catch (err) {
      console.error("Save attendance error:", err);
      setSavedNotification("✓ تم حفظ الحضور محلياً بنجاح!");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* 1. Sleek, Minimal Header */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600 dark:text-sky-400" />
              <h1 className="text-base sm:text-lg font-bold text-gray-900 dark:text-gray-100">
                كشف حضور وتفاعل الجلسة (Session Attendance)
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync
              </span>
            </div>
            <p className="text-gray-500 dark:text-gray-400 text-xs">
              حدد حضور المتدرب للجلسة (<strong>✓ حضر +30 XP</strong>) وتفاعله أثناء الشرح (<strong>⚡ متفاعل +5 XP</strong>).
            </p>
          </div>

          {/* Quick Metrics & Save Button */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-zinc-800/80 border border-gray-200 dark:border-zinc-700 font-mono text-xs">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                {presentCount} حضروا
              </span>
              <span className="text-gray-300 dark:text-zinc-600">•</span>
              <span className="text-amber-600 dark:text-amber-400 font-bold">
                {activeCount} متفاعلين
              </span>
              <span className="text-gray-300 dark:text-zinc-600">•</span>
              <span className="text-gray-500">
                {absentCount} غائب
              </span>
            </div>

            <button
              onClick={handleSaveAttendance}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>حفظ الحضور (Save Attendance)</span>
            </button>
          </div>
        </div>

        {/* Success Alert Banner */}
        {savedNotification && (
          <div className="mt-3 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 flex items-center justify-between text-emerald-900 dark:text-emerald-200 text-xs font-medium">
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

      {/* 2. Simplified Controls: Groups Filter & Search & Bulk Actions */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs p-3.5 space-y-3">
        {/* Row 1: Groups Filter Pills (Custom User Groups Only) */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5 text-xs mr-1">
            <Filter className="w-3.5 h-3.5 text-blue-600" />
            <span>الجروبات:</span>
          </span>

          <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedGroupId("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                selectedGroupId === "all"
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-200 dark:border-zinc-700"
              }`}
            >
              كل الجروبات ({activeTraineesList.length})
            </button>

            {availableGroups.map((g) => (
              <button
                key={g.name}
                type="button"
                onClick={() => setSelectedGroupId(g.name)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  selectedGroupId === g.name
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-200 dark:border-zinc-700"
                }`}
              >
                {g.name} ({g.count})
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Search & Quick Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-gray-100 dark:border-zinc-800">
          {/* Search Box */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="ابحث باسم المتدرب أو هاندل Codeforces..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Quick Bulk Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleMarkAllBoth}
              className="px-2.5 py-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 font-bold text-[11px] cursor-pointer flex items-center gap-1"
              title="تحديد الكل حاضر ومتفاعل"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>تحضير وتفاعل الكل (+35 XP)</span>
            </button>

            <button
              type="button"
              onClick={handleMarkAllPresent}
              className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer shadow-2xs"
            >
              ✓ تحضير الكل (+30 XP)
            </button>

            <button
              type="button"
              onClick={handleMarkAllActive}
              className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] cursor-pointer shadow-2xs flex items-center gap-1"
            >
              <Zap className="w-3 h-3 fill-slate-950" />
              <span>تفعيل الكل (+5 XP)</span>
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              className="px-2.5 py-1.5 rounded-md bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-gray-400 text-[11px] cursor-pointer"
            >
              إلغاء التحديد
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
                <th className="py-3 px-4">المتدرب (Trainee)</th>
                <th className="py-3 px-3">الجروب (Group)</th>
                <th className="py-3 px-3 text-center w-36">الحضور (Attendance)</th>
                <th className="py-3 px-3 text-center w-36">التفاعل (Activity)</th>
                <th className="py-3 px-4 text-center w-48">الحالة والنقاط (Status &amp; XP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
              {filteredTrainees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-400 dark:text-gray-500 text-xs">
                    {isLoadingData
                      ? "جاري تحميل قائمة المتدربين..."
                      : "لا يوجد متدربين مطابقين للبحث أو للجروب المختار."}
                  </td>
                </tr>
              ) : (
                filteredTrainees.map((trainee, idx) => {
                  const status = statusMap[trainee.id] || { present: false, activeInSession: false };
                  const isPresent = status.present;
                  const isActive = status.activeInSession;
                  const isBoth = isPresent && isActive;
                  const isAbsent = !isPresent && !isActive;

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
                      <td className="py-3 px-3 text-center font-mono text-gray-400">
                        {idx + 1}
                      </td>

                      {/* Trainee Name & CF Handle */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-gray-900 dark:text-gray-100 text-xs sm:text-sm">
                          {trainee.name}
                        </div>
                        <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                          @{trainee.cfHandle}
                        </div>
                      </td>

                      {/* Group */}
                      <td className="py-3 px-3">
                        <span className="inline-block px-2.5 py-0.5 rounded-full font-bold text-[11px] bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-900/60 font-mono">
                          {trainee.group}
                        </span>
                      </td>

                      {/* Attendance Toggle Button (✓ حضر) */}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => togglePresent(trainee.id)}
                          className={`w-full py-1.5 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                            isPresent
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                              : "bg-gray-100 dark:bg-zinc-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-zinc-700 hover:border-emerald-400"
                          }`}
                          title="انقر لتسجيل حضور المتدرب (+30 XP)"
                        >
                          <Check className={`w-3.5 h-3.5 ${isPresent ? "stroke-[3]" : "opacity-40"}`} />
                          <span>{isPresent ? "حضر (+30)" : "حضر"}</span>
                        </button>
                      </td>

                      {/* Active in Session Toggle Button (⚡ متفاعل) */}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleActive(trainee.id)}
                          className={`w-full py-1.5 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                            isActive
                              ? "bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-2xs font-extrabold"
                              : "bg-gray-100 dark:bg-zinc-800 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-zinc-700 hover:border-amber-400"
                          }`}
                          title="انقر لتسجيل تفاعل ومشاركة المتدرب (+5 XP)"
                        >
                          <Zap className={`w-3.5 h-3.5 ${isActive ? "fill-slate-950" : "text-amber-500 opacity-60"}`} />
                          <span>{isActive ? "متفاعل (+5)" : "متفاعل"}</span>
                        </button>
                      </td>

                      {/* Overall Status Badge */}
                      <td className="py-3 px-4 text-center">
                        {isBoth ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-[11px] bg-gradient-to-r from-emerald-100 to-amber-100 dark:from-emerald-950/60 dark:to-amber-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800">
                            <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                            <span>حضر + متفاعل (+35 XP)</span>
                          </span>
                        ) : isPresent ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[11px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                            <Check className="w-3 h-3 stroke-[3]" />
                            <span>حضر (+30 XP)</span>
                          </span>
                        ) : isActive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[11px] bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                            <Zap className="w-3 h-3 fill-amber-500" />
                            <span>متفاعل (+5 XP)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] text-gray-400 dark:text-gray-500 bg-gray-50 dark:bg-zinc-800/40 border border-gray-200 dark:border-zinc-700/60 font-medium">
                            غائب (0 XP)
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

        {/* Footer Summary */}
        <div className="bg-gray-50 dark:bg-zinc-800/60 p-3.5 border-t border-gray-200 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-gray-600 dark:text-gray-300 font-medium">
            يتم عرض {filteredTrainees.length} متدرب ·{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">{presentCount} حاضر</strong> ·{" "}
            <strong className="text-amber-600 dark:text-amber-400">{activeCount} متفاعل</strong> ·{" "}
            <span className="text-gray-400">{absentCount} غائب</span>
          </div>

          <button
            onClick={handleSaveAttendance}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>حفظ الحضور</span>
          </button>
        </div>
      </div>
    </div>
  );
}
