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
import { getRankTier } from "@/lib/codeforces-data";
import {
  CheckCircle2,
  Users,
  Save,
  ShieldCheck,
  Check,
  Building2,
  MapPin,
  UserPlus,
  FolderPlus,
  Search,
  X,
  Sparkles,
  Zap,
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
  onCreateGroup,
  onAddTrainee,
  onUpdateTraineeGroup,
}: InstructorAttendanceProps) {
  // Active session
  const [selectedSessionId, setSelectedSessionId] = useState(sessions[0]?.id || "sess_1");
  const selectedSession = sessions.find((s) => s.id === selectedSessionId) || sessions[0];

  // Room / Group filter: "all" or specific group id
  const [selectedGroupId, setSelectedGroupId] = useState<string>("all");
  const [traineeSearch, setTraineeSearch] = useState("");

  // Modals state
  const [isMakeGroupModalOpen, setIsMakeGroupModalOpen] = useState(false);
  const [isAddTraineeModalOpen, setIsAddTraineeModalOpen] = useState(false);

  // New Group Form State
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupRoom, setNewGroupRoom] = useState("");
  const [newGroupInstructor, setNewGroupInstructor] = useState("");
  const [newGroupTargetLevel, setNewGroupTargetLevel] = useState<number>(0);

  // Add Trainee Modal State
  const [addTraineeTab, setAddTraineeTab] = useState<"register" | "assign">("register");
  const [addTraineeTargetGroupId, setAddTraineeTargetGroupId] = useState<string>(
    groups[0]?.id || "grp_beginner"
  );
  // Register Form
  const [regName, setRegName] = useState("");
  const [regHandle, setRegHandle] = useState("");
  const [regRating, setRegRating] = useState<number>(1200);

  // Existing search
  const [assignSearch, setAssignSearch] = useState("");

  // Local attendance state initialized from session
  const [attendeeMap, setAttendeeMap] = useState<
    Record<string, { present: boolean; activeInSession: boolean }>
  >(() => {
    const map: Record<string, { present: boolean; activeInSession: boolean }> = {};
    trainees.forEach((t) => {
      const match = selectedSession?.attendees.find((a) => a.traineeId === t.id);
      map[t.id] = {
        present: match ? match.present : false,
        activeInSession: match ? match.activeInSession : false,
      };
    });
    return map;
  });

  const [savedNotification, setSavedNotification] = useState<string | null>(null);

  // When session selector changes, reload map
  const handleSelectSession = (id: string) => {
    setSelectedSessionId(id);
    const targetSession = sessions.find((s) => s.id === id);
    const map: Record<string, { present: boolean; activeInSession: boolean }> = {};
    trainees.forEach((t) => {
      const match = targetSession?.attendees.find((a) => a.traineeId === t.id);
      map[t.id] = {
        present: match ? match.present : false,
        activeInSession: match ? match.activeInSession : false,
      };
    });
    setAttendeeMap(map);
    setSavedNotification(null);
  };

  const togglePresent = (traineeId: string) => {
    setAttendeeMap((prev) => ({
      ...prev,
      [traineeId]: {
        ...prev[traineeId],
        present: !prev[traineeId]?.present,
      },
    }));
  };

  const toggleActive = (traineeId: string) => {
    setAttendeeMap((prev) => ({
      ...prev,
      [traineeId]: {
        ...prev[traineeId],
        activeInSession: !prev[traineeId]?.activeInSession,
      },
    }));
  };

  // Active group object
  const activeGroupObj = useMemo(() => {
    if (selectedGroupId === "all") return null;
    return groups.find((g) => g.id === selectedGroupId) || null;
  }, [selectedGroupId, groups]);

  // Trainees filtered by selected group and search
  const displayedTrainees = useMemo(() => {
    let list = [...trainees];

    if (selectedGroupId !== "all" && activeGroupObj) {
      list = list.filter((t) => {
        const matchRoom = t.room && t.room.toLowerCase().includes(activeGroupObj.room.toLowerCase());
        const matchGroup = t.group && t.group.toLowerCase().includes(activeGroupObj.name.toLowerCase());
        const matchLevel = t.level === activeGroupObj.level;
        return matchRoom || matchGroup || matchLevel;
      });
    }

    if (traineeSearch.trim()) {
      const q = traineeSearch.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.cfHandle.toLowerCase().includes(q) ||
          t.group.toLowerCase().includes(q) ||
          (t.room && t.room.toLowerCase().includes(q))
      );
    }

    return list;
  }, [trainees, selectedGroupId, activeGroupObj, traineeSearch]);

  const roomPresentCount = displayedTrainees.filter((t) => attendeeMap[t.id]?.present).length;
  const roomTotalCount = displayedTrainees.length;

  // Mark all in current view present
  const handleMarkAllInViewPresent = () => {
    setAttendeeMap((prev) => {
      const updated = { ...prev };
      displayedTrainees.forEach((t) => {
        updated[t.id] = {
          present: true,
          activeInSession: prev[t.id]?.activeInSession ?? false,
        };
      });
      return updated;
    });
  };

  // Mark all in current view absent
  const handleMarkAllInViewAbsent = () => {
    setAttendeeMap((prev) => {
      const updated = { ...prev };
      displayedTrainees.forEach((t) => {
        updated[t.id] = {
          present: false,
          activeInSession: false,
        };
      });
      return updated;
    });
  };

  // Execute Save Attendance & XP Transactions
  const handleSaveAttendance = () => {
    const newTransactions: MasterXpTransaction[] = [];
    const attendeesPayload: { traineeId: string; present: boolean; activeInSession: boolean }[] = [];

    let addedCount = 0;
    let deductedCount = 0;

    trainees.forEach((t) => {
      const current = attendeeMap[t.id] ?? { present: false, activeInSession: false };
      const previous = selectedSession?.attendees.find((a) => a.traineeId === t.id) ?? {
        present: false,
        activeInSession: false,
      };

      attendeesPayload.push({
        traineeId: t.id,
        present: current.present,
        activeInSession: current.activeInSession,
      });

      // Newly marked present: +30 XP
      if (current.present && !previous.present) {
        newTransactions.push({
          id: `tx_${Date.now()}_${t.id}_att`,
          traineeId: t.id,
          traineeName: t.name,
          traineeHandle: t.cfHandle,
          amount: 30,
          type: "ATTENDANCE_SESSION",
          reason: `Attendance (+30 XP) confirmed for ${selectedSession.title} (${t.room || t.group})`,
          createdAt: new Date().toISOString(),
        });
        addedCount++;
      }

      // Reverted to absent: -30 XP deduction
      if (!current.present && previous.present) {
        newTransactions.push({
          id: `tx_${Date.now()}_${t.id}_abs`,
          traineeId: t.id,
          traineeName: t.name,
          traineeHandle: t.cfHandle,
          amount: -30,
          type: "ATTENDANCE_SESSION",
          reason: `Attendance revoked (-30 XP) for ${selectedSession.title}`,
          createdAt: new Date().toISOString(),
        });
        deductedCount++;
      }

      // Newly marked active: +5 XP
      if (current.activeInSession && !previous.activeInSession) {
        newTransactions.push({
          id: `tx_${Date.now()}_${t.id}_act`,
          traineeId: t.id,
          traineeName: t.name,
          traineeHandle: t.cfHandle,
          amount: 5,
          type: "ATTENDANCE_ACTIVE",
          reason: `Active contribution bonus (+5 XP) in ${selectedSession.title}`,
          createdAt: new Date().toISOString(),
        });
      }
    });

    onUpdateAttendance(selectedSession.id, attendeesPayload, newTransactions);

    setSavedNotification(
      `✓ Attendance Saved: ${addedCount} granted (+30 XP), ${deductedCount} revoked (-30 XP). Audited in XP Ledger.`
    );

    setTimeout(() => {
      setSavedNotification(null);
    }, 5000);
  };

  // Submit Make New Group
  const handleCreateGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim() || !newGroupRoom.trim()) return;

    const newGrp: TrainingGroup = {
      id: `grp_${Date.now()}`,
      name: newGroupName.trim(),
      room: newGroupRoom.trim(),
      instructor: newGroupInstructor.trim() || "Eng. Coach",
      schedule: "Weekly",
      description: `Training in ${newGroupRoom.trim()}`,
      capacity: 25,
      level: newGroupTargetLevel,
    };

    if (onCreateGroup) {
      onCreateGroup(newGrp);
    }

    setSelectedGroupId(newGrp.id);
    setNewGroupName("");
    setNewGroupRoom("");
    setNewGroupInstructor("");
    setIsMakeGroupModalOpen(false);
  };

  // Submit Register New Trainee
  const handleRegisterNewTraineeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regHandle.trim()) return;

    const targetGroup = groups.find((g) => g.id === addTraineeTargetGroupId) || groups[0];

    if (onAddTrainee) {
      onAddTrainee({
        name: regName.trim(),
        cfHandle: regHandle.trim(),
        email: `${regHandle.trim().toLowerCase()}@aastmt.edu`,
        group: targetGroup.name,
        room: targetGroup.room,
        level: targetGroup.level ?? 0,
        cfRating: Number(regRating) || 1200,
        cfRank: getRankTier(Number(regRating) || 1200).title,
      });
    }

    setRegName("");
    setRegHandle("");
    setIsAddTraineeModalOpen(false);
  };

  // Assign existing trainee to target group/room
  const handleAssignExistingTrainee = (traineeId: string, targetGroupId: string) => {
    const targetGroup = groups.find((g) => g.id === targetGroupId);
    if (!targetGroup) return;

    if (onUpdateTraineeGroup) {
      onUpdateTraineeGroup(traineeId, targetGroup.name, targetGroup.room);
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Top Header Card: Simplified & Clean */}
      <div className="rounded-lg border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 shadow-xs space-y-3.5">
        {/* Title Bar & Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-zinc-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-sky-400" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                Attendance & Training Groups
              </h3>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Select room / level to mark attendance (+30 XP for Present, +5 XP for Active).
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsMakeGroupModalOpen(true)}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-800 dark:text-gray-200 rounded text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <FolderPlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Make Group</span>
            </button>

            <button
              onClick={() => {
                if (activeGroupObj) setAddTraineeTargetGroupId(activeGroupObj.id);
                setIsAddTraineeModalOpen(true);
              }}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-800 dark:text-gray-200 rounded text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Add Trainee</span>
            </button>

            <button
              onClick={handleSaveAttendance}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save & Commit XP</span>
            </button>
          </div>
        </div>

        {/* Saved Alert Notification */}
        {savedNotification && (
          <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-mono">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedNotification}</span>
          </div>
        )}

        {/* 3 COMMUNITY GROUPS / ROOMS TABS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* All Trainees Tab */}
          <button
            type="button"
            onClick={() => setSelectedGroupId("all")}
            className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
              selectedGroupId === "all"
                ? "border-blue-600 dark:border-sky-500 bg-blue-50/70 dark:bg-sky-950/40 ring-1 ring-blue-500"
                : "border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/50 hover:border-gray-300"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-gray-900 dark:text-gray-100">
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                All Trainees
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-200 dark:bg-zinc-800">
                {trainees.length}
              </span>
            </div>
            <div className="text-[10px] text-gray-500 mt-1 font-mono">
              {Object.values(attendeeMap).filter((a) => a.present).length} / {trainees.length} Present
            </div>
          </button>

          {/* Group 1: Beginners (Level 0) */}
          {groups.map((grp) => {
            const traineesInGroup = trainees.filter(
              (t) =>
                (t.room && t.room.toLowerCase().includes(grp.room.toLowerCase())) ||
                (t.group && t.group.toLowerCase().includes(grp.name.toLowerCase())) ||
                t.level === grp.level
            );
            const presentInGroup = traineesInGroup.filter((t) => attendeeMap[t.id]?.present).length;
            const isSelected = selectedGroupId === grp.id;

            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => setSelectedGroupId(grp.id)}
                className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                  isSelected
                    ? "border-blue-600 dark:border-sky-500 bg-blue-50/70 dark:bg-sky-950/40 ring-1 ring-blue-500"
                    : "border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/50 hover:border-gray-300"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-gray-900 dark:text-gray-100">
                  <span className="truncate flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-amber-500 shrink-0" />
                    {grp.name}
                  </span>
                  <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300">
                    {traineesInGroup.length}
                  </span>
                </div>
                <div className="text-[11px] text-gray-500 truncate mt-0.5">
                  📍 {grp.room}
                </div>
                <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                  {presentInGroup} / {traineesInGroup.length} Present
                </div>
              </button>
            );
          })}
        </div>

        {/* Simplified Action Strip: Session, Mark All, Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {/* Session Select */}
            <select
              value={selectedSessionId}
              onChange={(e) => handleSelectSession(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-medium"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.room || s.group})
                </option>
              ))}
            </select>

            {/* Mark All Present */}
            <button
              type="button"
              onClick={handleMarkAllInViewPresent}
              className="px-2.5 py-1.5 bg-green-50 hover:bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300 border border-green-200 dark:border-green-800 rounded text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Mark Present ({displayedTrainees.length})</span>
            </button>

            {/* Clear / Mark Absent */}
            <button
              type="button"
              onClick={handleMarkAllInViewAbsent}
              className="px-2.5 py-1.5 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 text-gray-700 dark:text-gray-300 rounded text-xs font-semibold cursor-pointer transition-colors"
            >
              Clear Absent
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search trainees..."
              value={traineeSearch}
              onChange={(e) => setTraineeSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Simplified Clean Attendance Table */}
      <div className="rounded-lg border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f0f0f0] dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-b border-gray-300 dark:border-zinc-700 font-bold">
                <th className="py-2.5 px-3 w-10 text-center font-mono">#</th>
                <th className="py-2.5 px-3">Trainee / Codeforces Handle</th>
                <th className="py-2.5 px-3">Group & Room</th>
                <th className="py-2.5 px-3 text-center font-mono w-24">Total XP</th>
                <th className="py-2.5 px-3 text-center w-36">Attendance (+30 XP)</th>
                <th className="py-2.5 px-3 text-center w-32">Active (+5 XP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-zinc-800">
              {displayedTrainees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500 text-xs">
                    No trainees found in this group.
                  </td>
                </tr>
              ) : (
                displayedTrainees.map((trainee, idx) => {
                  const tier = getRankTier(trainee.cfRating);
                  const isPresent = attendeeMap[trainee.id]?.present ?? false;
                  const isActive = attendeeMap[trainee.id]?.activeInSession ?? false;

                  return (
                    <tr
                      key={trainee.id}
                      className={`hover:bg-blue-50/40 dark:hover:bg-zinc-800/40 transition-colors ${
                        isPresent ? "bg-green-50/20 dark:bg-green-950/10" : ""
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center font-mono text-gray-400">
                        {idx + 1}
                      </td>

                      {/* Trainee & Handle */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold font-mono text-white shrink-0"
                            style={{ backgroundColor: tier.colorHex }}
                          >
                            {trainee.cfHandle.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold font-mono leading-none">
                              <span style={{ color: tier.colorHex }}>{trainee.cfHandle}</span>
                            </div>
                            <div className="text-[11px] text-gray-500 mt-0.5">
                              {trainee.name}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Group & Room with Quick Switcher */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-800 dark:text-gray-200">
                            {trainee.group}
                          </span>
                          <span className="text-[10px] text-gray-500 font-mono">
                            • 📍 {trainee.room}
                          </span>

                          {/* Quick room change dropdown */}
                          {onUpdateTraineeGroup && (
                            <select
                              value={
                                groups.find(
                                  (g) => g.room === trainee.room || g.name === trainee.group
                                )?.id || groups[0]?.id
                              }
                              onChange={(e) => {
                                const target = groups.find((g) => g.id === e.target.value);
                                if (target) {
                                  onUpdateTraineeGroup(trainee.id, target.name, target.room);
                                }
                              }}
                              className="text-[10px] py-0.5 px-1 rounded border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-600 dark:text-gray-300 font-mono cursor-pointer ml-1"
                              title="Switch Room / Level"
                            >
                              {groups.map((g) => (
                                <option key={g.id} value={g.id}>
                                  → {g.room} ({g.name})
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>

                      {/* Total XP */}
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-blue-700 dark:text-sky-400">
                        {trainee.totalXp} XP
                      </td>

                      {/* Present Toggle */}
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => togglePresent(trainee.id)}
                          className={`px-3 py-1 rounded text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                            isPresent
                              ? "bg-green-600 text-white shadow-xs"
                              : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-zinc-700 hover:border-green-500"
                          }`}
                        >
                          {isPresent ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>Attended (+30)</span>
                            </>
                          ) : (
                            <span>Absent</span>
                          )}
                        </button>
                      </td>

                      {/* Active Toggle */}
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleActive(trainee.id)}
                          disabled={!isPresent}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                            !isPresent
                              ? "opacity-30 cursor-not-allowed bg-gray-100 text-gray-400"
                              : isActive
                              ? "bg-amber-500 text-white shadow-xs"
                              : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-zinc-700"
                          }`}
                        >
                          {isActive ? "Active (+5)" : "+5 Active"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================
       * MODAL 1: MAKE GROUP & ROOM (Simplified)
       * ======================================================== */}
      {isMakeGroupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-4 py-3 border-b border-gray-200 dark:border-zinc-800 flex items-center justify-between bg-gray-50 dark:bg-zinc-950">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-emerald-600" />
                <h4 className="text-xs font-bold text-gray-900 dark:text-gray-100">
                  Create Training Group & Room
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsMakeGroupModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateGroupSubmit} className="p-4 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Group / Level Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Level 0.5 (Group B)"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Room / Lab Location *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Room 104 (Lab D)"
                  value={newGroupRoom}
                  onChange={(e) => setNewGroupRoom(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Coach / Instructor
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Eng. Coach"
                    value={newGroupInstructor}
                    onChange={(e) => setNewGroupInstructor(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Target Tier
                  </label>
                  <select
                    value={newGroupTargetLevel}
                    onChange={(e) => setNewGroupTargetLevel(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    <option value={0}>Beginners (Level 0)</option>
                    <option value={0.5}>Level 0.5 (Accelerated)</option>
                    <option value={1}>Intermediate (Level 1)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsMakeGroupModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold cursor-pointer"
                >
                  Save Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
       * MODAL 2: ADD TRAINEE (Simplified)
       * ======================================================== */}
      {isAddTraineeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-4 py-3 border-b border-gray-200 dark:border-zinc-800 flex items-center justify-between bg-gray-50 dark:bg-zinc-950">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-indigo-600" />
                <h4 className="text-xs font-bold text-gray-900 dark:text-gray-100">
                  Add Trainee
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsAddTraineeModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Room / Group */}
            <div className="px-4 py-2.5 bg-indigo-50/50 dark:bg-indigo-950/20 border-b border-indigo-100 dark:border-indigo-900/40">
              <label className="block text-[11px] font-bold text-indigo-900 dark:text-indigo-300 mb-1">
                Target Room & Group:
              </label>
              <select
                value={addTraineeTargetGroupId}
                onChange={(e) => setAddTraineeTargetGroupId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-zinc-900 font-semibold"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    📍 {g.room} — {g.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Sub-tabs */}
            <div className="flex border-b border-gray-200 dark:border-zinc-800 text-xs">
              <button
                type="button"
                onClick={() => setAddTraineeTab("register")}
                className={`flex-1 py-2 font-bold text-center border-b-2 cursor-pointer ${
                  addTraineeTab === "register"
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-indigo-50/30"
                    : "border-transparent text-gray-500"
                }`}
              >
                + Register New Trainee
              </button>
              <button
                type="button"
                onClick={() => setAddTraineeTab("assign")}
                className={`flex-1 py-2 font-bold text-center border-b-2 cursor-pointer ${
                  addTraineeTab === "assign"
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-indigo-50/30"
                    : "border-transparent text-gray-500"
                }`}
              >
                Move Existing ({trainees.length})
              </button>
            </div>

            {/* TAB: REGISTER NEW */}
            {addTraineeTab === "register" && (
              <form onSubmit={handleRegisterNewTraineeSubmit} className="p-4 space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hossam Mahmoud"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Codeforces Handle *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. hossam_cf"
                      value={regHandle}
                      onChange={(e) => setRegHandle(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Initial Rating
                    </label>
                    <input
                      type="number"
                      placeholder="1200"
                      value={regRating}
                      onChange={(e) => setRegRating(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setIsAddTraineeModalOpen(false)}
                    className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-bold cursor-pointer"
                  >
                    Add Trainee
                  </button>
                </div>
              </form>
            )}

            {/* TAB: ASSIGN EXISTING */}
            {addTraineeTab === "assign" && (
              <div className="p-4 space-y-2.5 max-h-64 overflow-y-auto">
                <input
                  type="text"
                  placeholder="Search trainee to move..."
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  className="w-full px-3 py-1 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />

                <div className="space-y-1 divide-y divide-gray-100 dark:divide-zinc-800">
                  {trainees
                    .filter((t) => {
                      if (!assignSearch.trim()) return true;
                      const q = assignSearch.toLowerCase();
                      return t.name.toLowerCase().includes(q) || t.cfHandle.toLowerCase().includes(q);
                    })
                    .map((t) => {
                      const targetGroup = groups.find((g) => g.id === addTraineeTargetGroupId);
                      const isAlreadyInTarget = Boolean(
                        t.room && targetGroup?.room && t.room.toLowerCase() === targetGroup.room.toLowerCase()
                      );

                      return (
                        <div key={t.id} className="pt-1.5 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold font-mono">{t.cfHandle}</span>
                            <span className="text-[11px] text-gray-500 ml-1">({t.name})</span>
                            <div className="text-[10px] text-gray-400">Current: {t.room || t.group}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAssignExistingTrainee(t.id, addTraineeTargetGroupId)}
                            disabled={isAlreadyInTarget}
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                              isAlreadyInTarget
                                ? "bg-gray-100 dark:bg-zinc-800 text-gray-400"
                                : "bg-indigo-600 hover:bg-indigo-700 text-white"
                            }`}
                          >
                            {isAlreadyInTarget ? "In Room" : "Move"}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
