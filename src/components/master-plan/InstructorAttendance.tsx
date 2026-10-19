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
  Save,
  Check,
  Zap,
  Loader2,
} from "lucide-react";
import { getServerTimeDate } from "@/lib/server-time";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FormField } from "@/components/forms/form-field";
import { ChoiceInput } from "@/components/forms/choice-input";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { TableEmptyRow } from "@/components/feedback/empty-state";
import { type AttendanceTrainee, type TraineeAttendanceStatus } from "@/types";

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
            <FormField label="Day" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-500">
              <Input
                type="date"
                value={sessionDate}
                onChange={(event) => {
                  if (event.target.value) router.push(`/admin/attendance?date=${event.target.value}`);
                }}
                className="w-auto rounded-lg border-gray-300 bg-white py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-800"
              />
            </FormField>
            <FormField label="Group" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-500">
              <Select value={selectedGroupId} onValueChange={(value) => setSelectedGroupId(value)}>
                <SelectTrigger className="h-9 w-48 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Choose a group</SelectItem>
                  {availableGroups.map((group) => (
                    <SelectItem key={group.name} value={group.name}>
                      {group.name} ({group.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <label className="flex items-center gap-1.5 cursor-pointer select-none" title="Bootcamp sessions award +50 XP for attendance instead of +30. Can only be changed before attendance is recorded.">
              <ChoiceInput
                type="checkbox"
                checked={isBootcamp}
                onChange={handleToggleBootcamp}
                controlClassName="h-4 w-4 accent-amber-500"
              />
              <span className="font-bold text-gray-600 dark:text-gray-300">Bootcamp (+50 XP)</span>
            </label>
            <span>{presentCount} present</span>
            <span>{activeCount} active</span>
            <Button
              onClick={handleSaveAttendance}
              disabled={isSaving || selectedGroupId === "all"}
              variant="primaryBlue"
              className="rounded-lg px-4 py-2 font-bold text-xs"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save
            </Button>
          </div>
        </div>

        {/* Success Alert Banner */}
        {savedNotification && (
          <AlertBanner
            variant="success"
            onDismiss={() => setSavedNotification(null)}
            className="mt-3.5 rounded-lg border-emerald-300 bg-emerald-50 font-sans font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            {savedNotification}
          </AlertBanner>
        )}
      </div>

      {/* 3. Ultra-Clean Trainees Attendance Table */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <Table className="text-left border-collapse">
          <TableHeader>
            <TableRow className="bg-gray-50 font-bold hover:bg-gray-50 dark:bg-zinc-800/80 dark:hover:bg-zinc-800/80">
              <TableHead className="w-10 border-gray-200 py-3 text-center font-mono text-gray-700 dark:border-zinc-800 dark:text-gray-300">
                #
              </TableHead>
              <TableHead className="border-gray-200 px-4 py-3 text-gray-700 dark:border-zinc-800 dark:text-gray-300">
                Trainee
              </TableHead>
              <TableHead className="border-gray-200 py-3 text-center text-gray-700 dark:border-zinc-800 dark:text-gray-300">
                Attendance
              </TableHead>
              <TableHead className="border-gray-200 py-3 text-center text-gray-700 dark:border-zinc-800 dark:text-gray-300">
                Active
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-gray-100 dark:divide-zinc-800">
            {filteredTrainees.length === 0 ? (
              <TableEmptyRow colSpan={4} className="py-12 text-gray-400 dark:text-gray-500">
                {isLoadingData
                  ? "Loading trainees list..."
                  : "No trainees found matching the search or selected group filter."}
              </TableEmptyRow>
            ) : (
              filteredTrainees.map((trainee, idx) => {
                const status = statusMap[trainee.id] || { present: false, activeInSession: false };
                const isPresent = status.present;
                const isActive = status.activeInSession;
                return (
                  <TableRow
                    key={trainee.id}
                    className={cn(
                      "border-b-0 hover:bg-gray-50/80 dark:hover:bg-zinc-800/40",
                      isPresent
                        ? "bg-emerald-50/20 dark:bg-emerald-950/10"
                        : isActive
                        ? "bg-amber-50/20 dark:bg-amber-950/10"
                        : ""
                    )}
                  >
                    {/* # Index */}
                    <TableCell className="py-3.5 px-3 text-center font-mono text-gray-400">
                      {idx + 1}
                    </TableCell>

                    {/* Trainee Name & CF Handle */}
                    <TableCell className="py-3.5 px-4">
                      <div className="font-bold text-gray-900 dark:text-gray-100 text-xs sm:text-sm">
                        {trainee.name}
                      </div>
                      <div className="text-[11px] font-mono text-blue-600 dark:text-sky-400">
                        @{trainee.cfHandle}
                      </div>
                    </TableCell>

                    {/* Attendance Toggle Button */}
                    <TableCell className="py-3.5 px-3 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => togglePresent(trainee.id)}
                        className={cn(
                          "h-auto w-full py-2 px-3 rounded-lg text-xs transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center justify-center gap-1.5",
                          isPresent
                            ? "bg-emerald-600 font-extrabold text-white shadow-2xs hover:bg-emerald-700 hover:text-white"
                            : "border border-gray-200 bg-gray-100 font-bold text-gray-600 hover:border-emerald-400 hover:bg-emerald-50 hover:text-gray-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-300 dark:hover:bg-emerald-950/30 dark:hover:text-gray-300"
                        )}
                        title={`Click to toggle session attendance (+${isBootcamp ? 50 : 30} XP)`}
                      >
                        <Check className={`w-4 h-4 ${isPresent ? "stroke-[3]" : "opacity-40"}`} />
                        <span>{isPresent ? "Present" : "Attend"}</span>
                      </Button>
                    </TableCell>

                    {/* Active in Session Toggle Button */}
                    <TableCell className="py-3.5 px-3 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => toggleActive(trainee.id)}
                        className={cn(
                          "h-auto w-full py-2 px-3 rounded-lg text-xs transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center justify-center gap-1.5",
                          isActive
                            ? "bg-amber-500 font-extrabold text-slate-950 shadow-2xs hover:bg-amber-600 hover:text-slate-950"
                            : "border border-gray-200 bg-gray-100 font-bold text-gray-600 hover:border-amber-400 hover:bg-amber-50 hover:text-gray-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-300 dark:hover:bg-amber-950/30 dark:hover:text-gray-300"
                        )}
                        title="Click to toggle active participation (+5 XP)"
                      >
                        <Zap className={`w-4 h-4 ${isActive ? "fill-slate-950" : "text-amber-500 opacity-50"}`} />
                        <span>{isActive ? "Active" : "Make active"}</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        {/* Footer Summary with Action */}
        <div className="bg-gray-50 dark:bg-zinc-800/60 p-4 border-t border-gray-200 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-gray-600 dark:text-gray-300 font-medium">
            Showing {filteredTrainees.length} trainees •{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">{presentCount} Present</strong> •{" "}
            <strong className="text-amber-600 dark:text-amber-400">{activeCount} Active</strong> •{" "}
            <span className="text-gray-400">{absentCount} Absent</span>
          </div>

          <Button
            onClick={handleSaveAttendance}
            disabled={isSaving || selectedGroupId === "all"}
            variant="primaryBlue"
            className="rounded-xl px-5 py-2 font-bold text-xs shadow-2xs cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Attendance Now</span>
          </Button>
        </div>
      </div>

    </div>
  );
}
