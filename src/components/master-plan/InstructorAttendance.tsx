// src/components/master-plan/InstructorAttendance.tsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { MasterPlanSession } from "@/lib/master-plan-data";
import { Save, Check, Loader2, CalendarX } from "lucide-react";
import { cairoDateString } from "@/lib/server-time";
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
import { SearchInput } from "@/components/forms/search-input";
import { Toast } from "@/components/feedback/toast";
import { EmptyState, TableEmptyRow } from "@/components/feedback/empty-state";
import { type AttendanceTrainee } from "@/types";

interface InstructorAttendanceProps {
  sessions?: MasterPlanSession[];
  trainees?: AttendanceTrainee[];
  selectedDate?: string;
  /** Only admins may flip the bootcamp tier (it changes the XP of a session). */
  canEditSession?: boolean;
}

interface DisplayTrainee {
  id: string;
  name: string;
  cfHandle: string;
  group: string;
  email?: string;
}

// Filter key for trainees whose squad is missing or outside the created squads.
// Not a real squad name, so it can never collide with one in the picker.
const UNASSIGNED_GROUP_KEY = "__unassigned__";

export function InstructorAttendance({
  sessions = [],
  trainees: initialTrainees = [],
  selectedDate,
  canEditSession = false,
}: InstructorAttendanceProps) {
  // 1. Live database groups & trainees state
  const [dbSquads, setDbSquads] = useState<{ id: string; name: string }[]>([]);
  const [dbTrainees, setDbTrainees] = useState<DisplayTrainee[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Fetch real squads and users from API
  useEffect(() => {
    // The server page hands this component the whole roster, so re-fetching every
    // trainee (emails included) from the client would be a second full request per
    // page view. The API path only runs when no roster came down.
    if (initialTrainees.length > 0) return;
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

        // /api/users?role=TRAINEE already answers with everyone who trains here,
        // including staff the owner put in a group, so no filtering happens here.
        const usersList = (usersRes.users || []) as any[];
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
    const list: { key: string; name: string; count: number }[] = [];
    if (dbSquads.length > 0) {
      dbSquads.forEach((s) => {
        const count = activeTraineesList.filter((t) => t.group === s.name).length;
        list.push({ key: s.name, name: s.name, count });
      });
      // Trainees with unassigned or other group
      const otherCount = activeTraineesList.filter(
        (t) => !dbSquads.some((s) => s.name === t.group)
      ).length;
      if (otherCount > 0) {
        list.push({ key: UNASSIGNED_GROUP_KEY, name: "Other", count: otherCount });
      }
    } else {
      // Derive distinct groups from active trainees
      const set = new Set<string>();
      activeTraineesList.forEach((t) => set.add(t.group));
      set.forEach((g) => {
        const count = activeTraineesList.filter((t) => t.group === g).length;
        list.push({ key: g, name: g, count });
      });
    }
    return list;
  }, [dbSquads, activeTraineesList]);

  // 2. Filter & Search State
  const [selectedGroupKey, setSelectedGroupKey] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // 3. Session info state (defaults to today on the Cairo lab clock)
  const todayLabDate = useMemo(() => cairoDateString(), []);

  const sessionDate = selectedDate || sessions[0]?.date || todayLabDate;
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
      showNotification(
        next
          ? "Session marked as Bootcamp — present trainees earn +50 XP."
          : "Session is a regular training session again — present trainees earn +30 XP."
      );
      router.refresh();
    } catch (err) {
      showNotification(
        err instanceof Error ? err.message : "The session could not be updated.",
        false
      );
    }
  };

  // 4. Who is present, keyed by trainee id
  const [presentMap, setPresentMap] = useState<Record<string, boolean>>({});

  // Persisted ticks for this session. Assign unconditionally: an empty day must
  // clear the previous day's ticks, not keep them on screen.
  useEffect(() => {
    const persisted = sessions[0]?.attendees ?? [];
    setPresentMap(
      Object.fromEntries(persisted.map((attendee) => [attendee.traineeId, attendee.present]))
    );
  }, [sessions]);

  // Make sure every known trainee has an entry before the first toggle.
  useEffect(() => {
    setPresentMap((prev) => {
      const next = { ...prev };
      activeTraineesList.forEach((t) => {
        if (next[t.id] === undefined) next[t.id] = false;
      });
      return next;
    });
  }, [activeTraineesList]);

  const togglePresent = (traineeId: string) => {
    setPresentMap((prev) => ({ ...prev, [traineeId]: !prev[traineeId] }));
  };

  // Everybody in the chosen group. The search only narrows what is shown of it: whoever was
  // ticked under an earlier search is still part of the save.
  const groupTrainees = useMemo(() => {
    if (selectedGroupKey === "all") return activeTraineesList;
    if (selectedGroupKey === UNASSIGNED_GROUP_KEY) {
      return activeTraineesList.filter((t) => !dbSquads.some((s) => s.name === t.group));
    }
    return activeTraineesList.filter((t) => t.group === selectedGroupKey);
  }, [activeTraineesList, selectedGroupKey, dbSquads]);

  const filteredTrainees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groupTrainees;
    return groupTrainees.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.cfHandle.toLowerCase().includes(q) ||
        t.group.toLowerCase().includes(q)
    );
  }, [groupTrainees, searchQuery]);

  const setAllFiltered = (present: boolean) => {
    setPresentMap((prev) => {
      const next = { ...prev };
      filteredTrainees.forEach((t) => {
        next[t.id] = present;
      });
      return next;
    });
  };

  // Metrics
  const presentCount = groupTrainees.filter((t) => presentMap[t.id]).length;
  const absentCount = groupTrainees.length - presentCount;

  // Save attendance
  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<{ text: string; ok: boolean } | null>(
    null
  );
  const showNotification = (text: string, ok = true) => setNotification({ text, ok });

  const handleSaveAttendance = async () => {
    if (selectedGroupKey === "all") {
      showNotification("Select a group before saving attendance.", false);
      return;
    }
    setIsSaving(true);
    setNotification(null);

    try {
      const response = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          records: groupTrainees.map((t) => ({
            userId: t.id,
            present: presentMap[t.id] === true,
          })),
        }),
      });
      const responseBody = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(responseBody.error || "Attendance request failed.");
      }

      router.refresh();
      // A chunked save can be partly applied, so report the server's counts
      // rather than the tick counts still on screen.
      if (responseBody.failed?.length) {
        showNotification(responseBody.message, false);
      } else {
        showNotification(`Attendance saved for this group. ${presentCount} present.`);
      }
    } catch (err) {
      console.error("Save attendance error:", err);
      showNotification(
        `Attendance could not be saved: ${err instanceof Error ? err.message : "Unknown error"}`,
        false
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!sessionId) {
    return (
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <EmptyState
          icon={CalendarX}
          title="No community sessions are available for attendance."
          hint="Create a training session in Community Settings to start recording attendance."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Simple attendance controls */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <FormField label="Day" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-400">
              <Input
                type="date"
                value={sessionDate}
                max={todayLabDate}
                title="Attendance is recorded for a day that has already been held."
                onChange={(event) => {
                  if (event.target.value) router.push(`/admin/attendance?date=${event.target.value}`);
                }}
                className="w-auto rounded-lg border-gray-300 bg-white py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-800"
              />
            </FormField>
            <FormField label="Group" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-400">
              <Select value={selectedGroupKey} onValueChange={(value) => setSelectedGroupKey(value)}>
                <SelectTrigger className="h-9 w-48 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Choose a group</SelectItem>
                  {availableGroups.map((group) => (
                    <SelectItem key={group.key} value={group.key}>
                      {group.name} ({group.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Search" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-400">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Name or handle..."
                className="w-48 sm:w-56"
                inputClassName="h-9 rounded-lg text-xs"
              />
            </FormField>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
            {canEditSession && (
              <label className="flex items-center gap-1.5 cursor-pointer select-none" title="Bootcamp sessions award +50 XP for attendance instead of +30.">
                <ChoiceInput
                  type="checkbox"
                  checked={isBootcamp}
                  onChange={handleToggleBootcamp}
                  controlClassName="h-4 w-4 accent-amber-500"
                />
                <span className="font-bold text-gray-600 dark:text-gray-300">Bootcamp (+50 XP)</span>
              </label>
            )}
            {filteredTrainees.length > 0 && (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAllFiltered(true)}
                  className="h-7 px-2.5 text-[11px] font-semibold"
                >
                  Mark all
                </Button>
                {presentCount > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setAllFiltered(false)}
                    className="h-7 px-2 text-[11px] text-gray-500 hover:text-red-600 dark:text-zinc-400"
                  >
                    Clear
                  </Button>
                )}
              </div>
            )}
            <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              {presentCount} / {groupTrainees.length} present
            </span>
          </div>
        </div>

        {notification && (
          <Toast
            variant={notification.ok ? "success" : "error"}
            onDismiss={() => setNotification(null)}>
            {notification.text}
          </Toast>
        )}
      </div>

      {/* Trainees Attendance Table — table scrolls inside a bounded box while
       *  the summary and Save Attendance button stay pinned and visible below. */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="max-h-[60vh] overflow-y-auto">
          <Table className="text-left border-collapse">
          <TableHeader>
            <TableRow className="bg-gray-50 font-bold hover:bg-gray-50 dark:bg-zinc-800/80 dark:hover:bg-zinc-800/80">
              <TableHead className="w-10 border-gray-200 py-3 text-center font-mono text-gray-700 dark:border-zinc-800 dark:text-gray-300">
                #
              </TableHead>
              <TableHead className="border-gray-200 px-4 py-3 text-gray-700 dark:border-zinc-800 dark:text-gray-300">
                Trainee
              </TableHead>
              <TableHead className="w-36 border-gray-200 px-4 py-3 text-right text-gray-700 dark:border-zinc-800 dark:text-gray-300">
                Attendance
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-gray-100 dark:divide-zinc-800">
            {filteredTrainees.length === 0 ? (
              <TableEmptyRow colSpan={3} className="py-12 text-gray-500 dark:text-gray-500">
                {isLoadingData
                  ? "Loading trainees list..."
                  : "No trainees found matching the search or selected group filter."}
              </TableEmptyRow>
            ) : (
              filteredTrainees.map((trainee, idx) => {
                const isPresent = presentMap[trainee.id] === true;
                return (
                  <TableRow
                    key={trainee.id}
                    className={cn(
                      "border-b-0 hover:bg-gray-50/80 dark:hover:bg-zinc-800/40",
                      isPresent && "bg-emerald-50/20 dark:bg-emerald-950/10"
                    )}
                  >
                    {/* # Index */}
                    <TableCell className="py-3.5 px-3 text-center font-mono text-gray-500 dark:text-gray-400">
                      {idx + 1}
                    </TableCell>

                    {/* Trainee Name & CF Handle */}
                    <TableCell className="py-3.5 px-4">
                      <div className="font-bold text-gray-900 dark:text-gray-100 text-xs sm:text-sm">
                        {trainee.name}
                      </div>
                      {trainee.cfHandle ? (
                        <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                          @{trainee.cfHandle}
                        </div>
                      ) : (
                        <div className="text-[11px] font-mono text-gray-500 dark:text-zinc-500">
                          Not linked
                        </div>
                      )}
                    </TableCell>

                    {/* Attendance Toggle Button */}
                    <TableCell className="py-3 px-4 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => togglePresent(trainee.id)}
                        className={cn(
                          "ml-auto h-auto min-w-[104px] py-1.5 px-3.5 rounded-full text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5",
                          isPresent
                            ? "bg-emerald-600 font-extrabold text-white shadow-sm hover:bg-emerald-700 hover:text-white"
                            : "border border-gray-200 bg-gray-100 font-bold text-gray-600 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-300 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-300"
                        )}
                        title={`Click to toggle session attendance (+${isBootcamp ? 50 : 30} XP)`}
                      >
                        <Check className={`w-3.5 h-3.5 ${isPresent ? "stroke-[3]" : "opacity-45"}`} />
                        <span>{isPresent ? "Present" : "Attend"}</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
          </Table>
        </div>

        {/* Footer Summary with Action */}
        <div className="bg-gray-50 dark:bg-zinc-800/60 p-4 border-t border-gray-200 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-gray-600 dark:text-gray-300 font-medium">
            Showing {filteredTrainees.length} trainees •{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">{presentCount} Present</strong> •{" "}
            <span className="text-gray-500 dark:text-gray-400">{absentCount} Absent</span>
          </div>

          <Button
            onClick={handleSaveAttendance}
            disabled={isSaving || selectedGroupKey === "all"}
            variant="primaryBlue"
            className="rounded-xl px-5 py-2 font-bold text-xs cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{selectedGroupKey === "all" ? "Choose a group to save" : "Save Attendance Now"}</span>
          </Button>
        </div>
      </div>

    </div>
  );
}
