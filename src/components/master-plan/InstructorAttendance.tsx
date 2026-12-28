// src/components/master-plan/InstructorAttendance.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Check, Loader2 } from "lucide-react";
import { apiErrorMessage } from "@/lib/api-error";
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
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { TableEmptyRow } from "@/components/feedback/empty-state";
import { attendanceRecords } from "@/lib/attendance-records";
import { type AttendanceTrainee } from "@/types";

interface InstructorAttendanceProps {
  /** The Cairo day on screen, and the last one that may be asked for, as YYYY-MM-DD. */
  date: string;
  today: string;
  trainees: AttendanceTrainee[];
  /** Group names, in the order they were created. */
  groups: string[];
  /** Who the day already has as present. */
  present: string[];
  isBootcamp: boolean;
  /** Something is saved for the day already, so what it pays can no longer change. */
  recorded: boolean;
}

// The years a date box passes through while one is typed: 0002, 0020, 0202, then 2026.
const OLDEST_DAY = "2020-01-01";

/** One day of attendance. The page gives it the day as its key, so another day starts clean. */
export function InstructorAttendance({
  date,
  today,
  trainees,
  groups,
  present,
  isBootcamp: savedBootcamp,
  recorded,
}: InstructorAttendanceProps) {
  const router = useRouter();
  const [day, setDay] = useState(date);
  const [selectedGroup, setSelectedGroup] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [notification, setNotification] = useState<{ text: string; ok: boolean } | null>(null);
  const showNotification = (text: string, ok = true) => setNotification({ text, ok });

  // Groups that have trainees; whoever has no group is listed last, under his own heading.
  const availableGroups = useMemo(() => {
    const counts = new Map<string, number>(groups.map((name) => [name, 0]));
    trainees.forEach((t) => counts.set(t.group, (counts.get(t.group) ?? 0) + 1));
    return [...counts].filter(([, count]) => count > 0);
  }, [groups, trainees]);

  // The bootcamp tier is kept by the server, on the day's session.
  const [isBootcamp, setIsBootcamp] = useState(savedBootcamp);
  useEffect(() => setIsBootcamp(savedBootcamp), [savedBootcamp]);

  const handleToggleBootcamp = async () => {
    const next = !isBootcamp;
    setIsBootcamp(next);
    const refuse = (text: string) => {
      setIsBootcamp(!next);
      showNotification(text, false);
    };
    try {
      const response = await fetch("/api/attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, isBootcamp: next }),
      });
      if (!response.ok) {
        refuse(apiErrorMessage(await response.json().catch(() => null), "The day could not be updated."));
        return;
      }
      showNotification(
        next
          ? "This day is a bootcamp: present trainees earn +50 XP."
          : "This day is a regular session again: present trainees earn +30 XP."
      );
      router.refresh();
    } catch {
      refuse("Network error. The day was not changed.");
    }
  };

  // What the database has, and on top of it only the ticks changed here: saving one group must
  // not wipe what was ticked in the groups that are not saved yet.
  const [saved, setSaved] = useState(() => new Set(present));
  useEffect(() => setSaved(new Set(present)), [present]);
  const [edits, setEdits] = useState<Record<string, boolean>>({});
  useEffect(() => {
    setEdits((current) =>
      Object.fromEntries(Object.entries(current).filter(([id, value]) => value !== saved.has(id)))
    );
  }, [saved]);
  const isPresent = (id: string) => edits[id] ?? saved.has(id);

  // Everybody in the chosen group. The search only narrows what is shown of it: whoever was
  // ticked under an earlier search is still part of the save.
  const groupTrainees = useMemo(
    () => (selectedGroup === "all" ? trainees : trainees.filter((t) => t.group === selectedGroup)),
    [trainees, selectedGroup]
  );

  const filteredTrainees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groupTrainees;
    return groupTrainees.filter((t) =>
      [t.name, t.cfHandle, t.group].some((text) => text.toLowerCase().includes(q))
    );
  }, [groupTrainees, searchQuery]);

  const setAllFiltered = (value: boolean) =>
    setEdits((current) => ({ ...current, ...Object.fromEntries(filteredTrainees.map((t) => [t.id, value])) }));

  // Metrics
  const presentCount = groupTrainees.filter((t) => isPresent(t.id)).length;
  const absentCount = groupTrainees.length - presentCount;
  // The date box runs ahead of the ticks while the page of the picked day is being read.
  const dayAllowed = day >= OLDEST_DAY && day <= today;
  const waiting = trainees.filter((t) => isPresent(t.id) !== saved.has(t.id)).length;

  const openDay = async (picked: string) => {
    setDay(picked);
    if (picked < OLDEST_DAY || picked > today || picked === date) return;
    const leave =
      waiting === 0 ||
      (await confirmAction({
        title: "Open another day without saving?",
        body: `${waiting} ${waiting === 1 ? "change" : "changes"} on this day will be lost.`,
        action: "Open the other day",
      }));
    if (leave) router.push(`/admin/attendance?date=${picked}`);
    else setDay(date);
  };

  // Save attendance
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveAttendance = async () => {
    setIsSaving(true);
    setNotification(null);

    try {
      const response = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          records: attendanceRecords(groupTrainees.map((t) => t.id), isPresent, (id) => saved.has(id)),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        showNotification(apiErrorMessage(body, "Attendance could not be saved. Please try again."), false);
        return;
      }

      router.refresh();
      // A chunked save can be partly applied, so report the server's counts
      // rather than the tick counts still on screen.
      if (body?.failed?.length) {
        showNotification(body.message, false);
        return;
      }
      const changed = groupTrainees.filter((t) => isPresent(t.id) !== saved.has(t.id)).map((t) => t.id);
      setSaved((before) => {
        const next = new Set(before);
        for (const id of changed) if (!next.delete(id)) next.add(id);
        return next;
      });
      // No count of who is present: a colleague may have saved others since this list was opened.
      showNotification(
        `Attendance saved for this group. ${changed.length} ${changed.length === 1 ? "change" : "changes"}.`
      );
    } catch {
      showNotification("Network error. The attendance was not saved.", false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Simple attendance controls */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <FormField label="Day" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-400">
              <Input
                type="date"
                value={day}
                max={today}
                title="Attendance is recorded for a day that has already been held."
                onChange={(event) => openDay(event.target.value)}
                className="w-auto rounded-lg border-gray-300 bg-white py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-800"
              />
            </FormField>
            <FormField label="Group" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-400">
              <Select value={selectedGroup} onValueChange={setSelectedGroup}>
                <SelectTrigger className="h-9 w-48 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Choose a group</SelectItem>
                  {availableGroups.map(([name, count]) => (
                    <SelectItem key={name} value={name}>
                      {name} ({count})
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
            {recorded ? (
              <span title="What a day pays is settled by its first save.">
                {isBootcamp ? "Bootcamp day, +50 XP" : "Regular day, +30 XP"}
              </span>
            ) : (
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
                    className="h-7 px-2 text-[11px] text-gray-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    Clear
                  </Button>
                )}
              </div>
            )}
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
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
              <TableEmptyRow colSpan={3} className="py-12 text-gray-500 dark:text-gray-400">
                No trainee matches this group and search.
              </TableEmptyRow>
            ) : (
              filteredTrainees.map((trainee, idx) => {
                const here = isPresent(trainee.id);
                return (
                  <TableRow
                    key={trainee.id}
                    className={cn(
                      "border-b-0 hover:bg-gray-50/80 dark:hover:bg-zinc-800/40",
                      here && "bg-emerald-50/20 dark:bg-emerald-950/10"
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
                        <div className="text-[11px] font-mono text-gray-500 dark:text-zinc-400">
                          Not linked
                        </div>
                      )}
                    </TableCell>

                    {/* Attendance Toggle Button */}
                    <TableCell className="py-3 px-4 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        aria-pressed={here}
                        aria-label={`${here ? "Present" : "Attend"}: ${trainee.name}`}
                        onClick={() => setEdits((current) => ({ ...current, [trainee.id]: !here }))}
                        className={cn(
                          "ml-auto h-auto min-w-[104px] py-1.5 px-3.5 rounded-full text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5",
                          here
                            ? "bg-emerald-600 font-extrabold text-white shadow-sm hover:bg-emerald-700 hover:text-white"
                            : "border border-gray-200 bg-gray-100 font-bold text-gray-600 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-300 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-300"
                        )}
                        title={`Click to toggle session attendance (+${isBootcamp ? 50 : 30} XP)`}
                      >
                        <Check className={`w-3.5 h-3.5 ${here ? "stroke-[3]" : "opacity-45"}`} />
                        <span>{here ? "Present" : "Attend"}</span>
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
            Showing {filteredTrainees.length} {filteredTrainees.length === 1 ? "trainee" : "trainees"} •{" "}
            <strong className="text-emerald-700 dark:text-emerald-400">{presentCount} Present</strong> •{" "}
            <span className="text-gray-500 dark:text-gray-400">{absentCount} Absent</span>
            {waiting > 0 && (
              <span className="text-amber-700 dark:text-amber-400"> • {waiting} not saved yet</span>
            )}
          </div>

          <Button
            onClick={handleSaveAttendance}
            disabled={isSaving || day !== date || selectedGroup === "all"}
            variant="primaryBlue"
            className="rounded-xl px-5 py-2 font-bold text-xs cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>
              {!dayAllowed
                ? "Choose a day up to today"
                : day !== date
                  ? "Opening that day..."
                  : selectedGroup === "all"
                    ? "Choose a group to save"
                    : "Save Attendance Now"}
            </span>
          </Button>
        </div>
      </div>

    </div>
  );
}
