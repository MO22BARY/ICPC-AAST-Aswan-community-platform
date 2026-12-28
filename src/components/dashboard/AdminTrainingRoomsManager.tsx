"use client";

import React, { useEffect, useState } from "react";
import { TrainingRoomRecord, useTrainingRooms } from "@/lib/rooms-store";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { cairoDateString } from "@/lib/server-time";
import { AUTHORABLE_LEVELS, levelGroupLabel, NO_GROUP_ID, OPEN_LAB } from "@/lib/squad-level";
import { apiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import {
  Building2,
  Plus,
  Clock,
  MapPin,
  PlayCircle,
  Trash2,
  Edit2,
  Check,
  Globe,
  GraduationCap,
  Users,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import type { AttendanceDay } from "@/lib/attendance-day";
import { attendanceRecords } from "@/lib/attendance-records";
import { EmptyState } from "@/components/feedback/empty-state";
import { LoadFailed } from "@/components/feedback/load-failed";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { RowAction, SettingsList, SettingsPanel, SettingsRow } from "@/components/layout/settings-list";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";

const FIELD_LABELS: Record<string, string> = {
  name: "Room name",
  building: "Place",
  days: "Days",
  hours: "Hours",
  coachName: "Coach",
  notes: "Notes",
  meetingUrl: "Meeting link",
};

// Older rows stored the location with a leading globe/building emoji.
function stripLocationGlyph(value: string) {
  return value.replace(/[🌐🏢]\s*/g, "").trim();
}

interface AdminTrainingRoomsManagerProps {
  squads: { id: string; name: string }[];
  trainees: TraineeMasterRecord[];
}

export function AdminTrainingRoomsManager({
  squads,
  trainees,
}: AdminTrainingRoomsManagerProps) {
  const { rooms, failed: roomsFailed, refetch } = useTrainingRooms();
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);

  // Add Room Form state — every field starts empty so nothing invented by the
  // form reaches the database; the inputs carry the examples instead.
  const [roomName, setRoomName] = useState("");
  const [building, setBuilding] = useState("");
  const [days, setDays] = useState("");
  const [hours, setHours] = useState("");
  const [assignedGroupName, setAssignedGroupName] = useState("");
  const [coachName, setCoachName] = useState("");
  const [notes, setNotes] = useState("");
  const [isOnline, setIsOnline] = useState(false);
  const [meetingUrl, setMeetingUrl] = useState("");
  const [meetingPlatform, setMeetingPlatform] = useState("Google Meet");

  // "Take Session" state for a specific room
  const [activeSessionRoom, setActiveSessionRoom] = useState<TrainingRoomRecord | null>(null);
  const [sessionDate, setSessionDate] = useState(() => cairoDateString());
  const [sessionTopic, setSessionTopic] = useState("");
  const [attendeeMap, setAttendeeMap] = useState<Record<string, boolean>>({});
  /** Who the chosen day already has as present; null until that is known. */
  const [savedPresent, setSavedPresent] = useState<Set<string> | null>(null);
  const [isBootcampDay, setIsBootcampDay] = useState(false);
  const [feedback, setFeedbackState] = useState<{ msg: string; tone: "success" | "error" } | null>(null);
  const setFeedback = (msg: string, tone: "success" | "error" = "success") => {
    setFeedbackState({ msg, tone });
  };
  const [isCommitting, setIsCommitting] = useState(false);
  const [isSavingRoom, setIsSavingRoom] = useState(false);
  const [deletingRoomId, setDeletingRoomId] = useState<string | null>(null);

  // A room is for one group, for a whole level, or for everybody.
  const groupNames = squads.map((s) => s.name);
  const audiences = [
    ...groupNames,
    ...[...AUTHORABLE_LEVELS.map(levelGroupLabel), OPEN_LAB].filter((name) => !groupNames.includes(name)),
  ];

  // Set default group when opening create form
  const handleOpenCreate = () => {
    setEditingRoomId(null);
    setRoomName("");
    setBuilding("");
    setDays("");
    setHours("");
    setAssignedGroupName(audiences[0]);
    setCoachName("");
    setNotes("");
    setIsOnline(false);
    setMeetingUrl("");
    setMeetingPlatform("Google Meet");
    setIsCreatingRoom(true);
  };

  const handleOpenEdit = (room: TrainingRoomRecord) => {
    setEditingRoomId(room.id);
    setRoomName(room.name);
    setBuilding(stripLocationGlyph(room.building));
    setDays(room.days);
    setHours(room.hours);
    setAssignedGroupName(room.assignedGroupName);
    setCoachName(room.coachName);
    setNotes(room.notes || "");
    setIsOnline(Boolean(room.isOnline));
    setMeetingUrl(room.meetingUrl || "");
    setMeetingPlatform(room.meetingPlatform || "Google Meet");
    setIsCreatingRoom(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingRoom) return;
    if (!roomName.trim() || !days.trim() || !hours.trim() || !coachName.trim() || (!isOnline && !building.trim())) {
      setFeedback("Fill in the name, days, hours, coach and place.", "error");
      return;
    }
    if (!audiences.includes(assignedGroupName)) {
      setFeedback("Choose who this room is for.", "error");
      return;
    }

    // Never invent a room number: use the digits the admin typed, otherwise the
    // name itself. "Online" rooms have no physical number by definition.
    const typedRoomNumber = roomName.replace(/\D/g, "").trim();
    const assignedSquad = squads.find((s) => s.name === assignedGroupName);

    const roomPayload = {
      name: roomName.trim(),
      roomNumber: isOnline ? "Online" : typedRoomNumber || roomName.trim(),
      building: isOnline ? `Virtual Online (${meetingPlatform})` : building.trim(),
      days: days.trim(),
      hours: hours.trim(),
      assignedGroupId: assignedSquad?.id ?? NO_GROUP_ID,
      assignedGroupName,
      coachName: coachName.trim(),
      notes: notes.trim(),
      isOnline,
      // null and not "nothing sent": a room that is no longer online drops its old link.
      meetingUrl: isOnline ? meetingUrl.trim() || null : null,
      meetingPlatform: isOnline ? meetingPlatform : null,
    };

    if (isOnline && !roomPayload.meetingUrl) {
      setFeedback("This room is online — paste the real meeting link before saving.", "error");
      return;
    }

    setIsSavingRoom(true);
    try {
      const endpoint = editingRoomId ? `/api/rooms/${editingRoomId}` : "/api/rooms";
      let response: Response;
      try {
        response = await fetch(endpoint, {
          method: editingRoomId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(roomPayload),
        });
      } catch {
        setFeedback("Network error. The room was not saved.", "error");
        return;
      }

      if (!response.ok) {
        setFeedback(
          apiErrorMessage(
            await response.json().catch(() => ({})),
            editingRoomId
              ? "Room update failed. The database was not changed."
              : "Room creation failed. The database was not changed.",
            FIELD_LABELS
          ),
          "error"
        );
        return;
      }

      setFeedback(
        editingRoomId
          ? `Training session room "${roomName}" updated!`
          : `New ${isOnline ? "online session room" : "training room"} "${roomName}" created successfully!`
      );
      refetch();
      setIsCreatingRoom(false);
      setEditingRoomId(null);
    } finally {
      setIsSavingRoom(false);
    }
  };

  const handleDeleteRoom = async (id: string, name: string) => {
    if (deletingRoomId) return;
    if (!(await confirmAction({ title: `Delete ${name}?`, action: "Delete room" }))) return;

    setDeletingRoomId(id);
    try {
      const response = await fetch(`/api/rooms/${id}`, { method: "DELETE" });
      if (!response.ok) {
        setFeedback(
          apiErrorMessage(
            await response.json().catch(() => ({})),
            "Room deletion failed. The database was not changed."
          ),
          "error"
        );
        return;
      }
      refetch();
      setFeedback(`Room "${name}" removed.`);
    } catch {
      setFeedback("Network error. The room was not deleted.", "error");
    } finally {
      setDeletingRoomId(null);
    }
  };

  // The trainees of a room: its group, a whole level, or everybody for an open lab. A room whose
  // group was deleted is for nobody until it gets a new one.
  const rosterForRoom = (room: TrainingRoomRecord) => {
    const group = squads.find((s) => s.id === room.assignedGroupId)?.name;
    if (group) return trainees.filter((t) => t.group === group);
    if (room.assignedGroupName === OPEN_LAB) return trainees;
    const level = AUTHORABLE_LEVELS.find((l) => levelGroupLabel(l) === room.assignedGroupName);
    return level === undefined ? [] : trainees.filter((t) => t.level === level);
  };

  // Launch "Take Session" on a specific room
  const handleStartSession = (room: TrainingRoomRecord) => {
    setActiveSessionRoom(room);
    setSessionDate(cairoDateString());
    setSessionTopic("");
  };

  const displayTrainees = activeSessionRoom ? rosterForRoom(activeSessionRoom) : [];

  // The list opens with what the day already has, and saving sends what was changed from there.
  const sessionRoomId = activeSessionRoom?.id;
  useEffect(() => {
    if (!sessionRoomId || !sessionDate) return;
    let current = true;
    setSavedPresent(null);
    setAttendeeMap({});
    fetch(`/api/attendance?date=${sessionDate}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const { present, isBootcamp }: AttendanceDay = await response.json();
        if (!current) return;
        setIsBootcampDay(isBootcamp);
        setSavedPresent(new Set(present));
        setAttendeeMap(Object.fromEntries(present.map((id) => [id, true])));
      })
      .catch(() => {
        if (current) {
          setFeedbackState({ msg: "Could not read the attendance of that day. Choose the day again.", tone: "error" });
        }
      });
    return () => {
      current = false;
    };
  }, [sessionRoomId, sessionDate]);

  const presentCount = displayTrainees.filter((t) => attendeeMap[t.id]).length;

  const togglePresent = (id: string) => {
    setAttendeeMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const markAllPresent = () => {
    setAttendeeMap(Object.fromEntries(displayTrainees.map((t) => [t.id, true])));
  };

  const handleCommitSession = async () => {
    if (!activeSessionRoom) return;
    const sessionRoomName = activeSessionRoom.name;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
      setFeedback("Pick the Cairo calendar day this attendance belongs to.", "error");
      return;
    }
    if (sessionDate > cairoDateString()) {
      setFeedback("Attendance cannot be recorded for a future date.", "error");
      return;
    }
    if (!savedPresent) return;
    if (presentCount === 0 && !displayTrainees.some((t) => savedPresent.has(t.id))) {
      setFeedback("No trainee is marked present — nothing to save.", "error");
      return;
    }

    setIsCommitting(true);
    try {
      // Commit against the real daily CommunitySession (resolved/created
      // server-side by date) so the XP ledger actually moves.
      const response = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: sessionDate,
          title: sessionTopic.trim() || undefined,
          records: attendanceRecords(
            displayTrainees.map((t) => t.id),
            (id) => attendeeMap[id] === true,
            (id) => savedPresent.has(id)
          ),
        }),
      });
      const responseBody = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFeedback(apiErrorMessage(responseBody, "Attendance could not be saved. Please try again."), "error");
        return;
      }

      const results: Array<{ delta: number }> = responseBody.data || [];
      const failed: unknown[] = responseBody.failed || [];
      const xpAwarded = results.reduce((sum, record) => sum + record.delta, 0);

      if (failed.length > 0) {
        setFeedback(
          responseBody.message ||
            `Attendance saved for only ${results.length} of ${results.length + failed.length} trainees.`,
          "error"
        );
        return;
      }

      setFeedback(
        `Session saved in ${sessionRoomName} on ${sessionDate}: ${xpAwarded < 0 ? xpAwarded : `+${xpAwarded}`} XP.`
      );
      setActiveSessionRoom(null);
    } catch {
      setFeedback("Network error. The attendance was not saved.", "error");
    } finally {
      setIsCommitting(false);
    }
  };

  return (
    <SettingsPanel>
      <SectionHeader
        icon={Building2}
        title="Rooms"
        subtitle="Where and when each group trains."
        actions={
          !isCreatingRoom && !activeSessionRoom ? (
            <Button variant="primaryBlue" size="sm" onClick={handleOpenCreate}>
              <Plus className="h-3.5 w-3.5" />
              Add room
            </Button>
          ) : null
        }
      />

      {feedback && (
        <Toast variant={feedback.tone} onDismiss={() => setFeedbackState(null)}>
          {feedback.msg}
        </Toast>
      )}

      {isCreatingRoom && (
        <EditorPanel
          key={editingRoomId ?? "new"}
          title={editingRoomId ? "Edit room" : "New room"}
          onClose={() => setIsCreatingRoom(false)}
        >
          <Form onSubmit={handleSaveRoom} className="space-y-3 text-xs">
            <div className="flex">
              <SegmentedToggle<boolean>
                ariaLabel="Session mode"
                tone="outlined"
                value={isOnline}
                onChange={(online) => {
                  setIsOnline(online);
                  // An online room has no place, so its stand-in is not carried to a lab.
                  if (!online && building.startsWith("Virtual")) setBuilding("");
                }}
                options={[
                  {
                    value: false,
                    activeClassName: "bg-amber-500 text-gray-950",
                    icon: <Building2 className="w-3.5 h-3.5" />,
                    label: "On campus",
                  },
                  {
                    value: true,
                    activeClassName: "bg-sky-600 text-white",
                    icon: <Globe className="w-3.5 h-3.5" />,
                    label: "Online",
                  },
                ]}
              />
            </div>

            {isOnline && (
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <FormField label="Meeting link">
                  <Input
                    type="url"
                    required={isOnline}
                    placeholder="https://meet.google.com/abc-defg-hij"
                    value={meetingUrl}
                    onChange={(e) => setMeetingUrl(e.target.value)}
                    className="font-mono text-xs"
                  />
                </FormField>

                <FormField label="Platform">
                  <Select
                    value={meetingPlatform}
                    onValueChange={setMeetingPlatform}
                  >
                    <SelectTrigger className="h-9 text-xs font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Google Meet">Google Meet</SelectItem>
                      <SelectItem value="Discord">Discord Voice Channel</SelectItem>
                      <SelectItem value="Zoom">Zoom Meeting</SelectItem>
                      <SelectItem value="YouTube Live">YouTube Live Stream</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <FormField label="Room name">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Room 101 (Lab A)"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                />
              </FormField>

              <FormField label="Days">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Sun & Tue, Mon & Wed, Friday"
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                />
              </FormField>

              <FormField label="Hours">
                <Input
                  type="text"
                  required
                  placeholder="e.g. 4:00 PM - 6:00 PM"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
              </FormField>

              <FormField label="Group">
                <Select value={assignedGroupName} onValueChange={setAssignedGroupName}>
                  <SelectTrigger className="h-9 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {audiences.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Coach">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Eng. Ahmed Maher"
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                />
              </FormField>

              {!isOnline && (
                <FormField label="Place">
                  <Input
                    type="text"
                    required
                    placeholder="e.g. Engineering Wing - Floor 1"
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                  />
                </FormField>
              )}
            </div>

            <FormField label="Notes" className="text-xs">
              <Input
                type="text"
                placeholder="e.g. C++ fundamentals, basic syntax and Fast I/O"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>

            <EditorActions
              onCancel={() => setIsCreatingRoom(false)}
              submitLabel={editingRoomId ? "Save changes" : "Create room"}
              busy={isSavingRoom}
            />
          </Form>
        </EditorPanel>
      )}

      {activeSessionRoom && (
        <EditorPanel
          key={activeSessionRoom.id}
          title={`Session in ${activeSessionRoom.name}`}
          onClose={() => setActiveSessionRoom(null)}
        >
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600 dark:text-gray-400">
            <strong className="text-gray-900 dark:text-gray-100">{activeSessionRoom.assignedGroupName}</strong>
            <span>
              {activeSessionRoom.days} · {activeSessionRoom.hours}
            </span>
            {activeSessionRoom.isOnline && activeSessionRoom.meetingUrl && (
              <a
                href={activeSessionRoom.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cf-nav-tab inline-flex items-center gap-1 font-bold text-sky-700 hover:underline dark:text-sky-400"
              >
                <Video className="h-3.5 w-3.5" />
                Open the meeting
              </a>
            )}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <FormField
              label="Topic"
              hint="Used when this day has no session yet."
            >
              <Input
                type="text"
                value={sessionTopic}
                onChange={(e) => setSessionTopic(e.target.value)}
                placeholder="e.g. Binary search"
                className="text-xs font-medium"
              />
            </FormField>

            <FormField label="Date">
              <Input
                type="date"
                value={sessionDate}
                max={cairoDateString()}
                onChange={(e) => setSessionDate(e.target.value)}
                className="font-mono text-xs"
              />
            </FormField>
          </div>

          {/* Trainees Attendance Checklist */}
          {displayTrainees.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Nobody trains in this room yet"
              hint="Edit the room and choose its group, or put trainees in that group first."
            />
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-gray-700 dark:text-gray-300">
                  Trainees
                </span>
                <Button
                  type="button"
                  variant="link"
                  onClick={markAllPresent}
                  className="h-auto cursor-pointer px-0 py-0 text-[11px] font-bold text-sky-600 underline-offset-0 hover:underline dark:text-sky-400"
                >
                  Mark all present
                </Button>
              </div>

              <div className="max-h-80 divide-y divide-gray-200 overflow-y-auto dark:divide-zinc-800">
                {displayTrainees.map((trainee) => {
                  const isPresent = attendeeMap[trainee.id] === true;

                  // The whole row ticks, so a coach can do it with a thumb.
                  return (
                    <button
                      key={trainee.id}
                      type="button"
                      role="checkbox"
                      aria-checked={isPresent}
                      onClick={() => togglePresent(trainee.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 p-2.5 text-left text-xs transition-colors",
                        isPresent && "bg-emerald-500/10"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                            isPresent
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-gray-300 dark:border-zinc-700"
                          )}
                        >
                          {isPresent && <Check className="h-3 w-3" />}
                        </span>

                        <span className="truncate">
                          <span className="font-bold text-gray-900 dark:text-gray-100">{trainee.name}</span>
                          {trainee.cfHandle && (
                            <span className="ml-1.5 font-mono text-[11px] text-gray-500 dark:text-gray-400">
                              @{trainee.cfHandle}
                            </span>
                          )}
                        </span>
                      </span>

                      <span
                        className={cn(
                          "font-mono text-[11px] font-bold",
                          isPresent ? "text-emerald-700 dark:text-emerald-400" : "text-gray-500 dark:text-gray-400"
                        )}
                      >
                        {isPresent ? "Present" : "Absent"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Commit Session Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono text-gray-500 dark:text-zinc-400">
              {savedPresent
                ? `${presentCount} of ${displayTrainees.length} present, +${isBootcampDay ? "50 XP (bootcamp)" : "30 XP"} each`
                : "Reading that day..."}
            </span>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveSessionRoom(null)}
                className="border-gray-300 text-xs font-medium text-gray-600 dark:border-zinc-700 dark:text-gray-300 dark:hover:text-accent-foreground"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primaryBlue"
                size="sm"
                disabled={isCommitting || !savedPresent || displayTrainees.length === 0}
                onClick={handleCommitSession}
              >
                <span>{isCommitting ? "Saving..." : "Save session"}</span>
              </Button>
            </div>
          </div>
        </EditorPanel>
      )}

      {roomsFailed ? (
        <LoadFailed what="The rooms" onRetry={refetch} />
      ) : !rooms ? (
        <EmptyState icon={Building2} title="Loading rooms" />
      ) : rooms.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No rooms yet"
          hint="Add a lab room or an online session with Add room."
        />
      ) : (
        <SettingsList>
          {rooms.map((room) => (
            <SettingsRow
              key={room.id}
              title={room.name}
              badges={
                <>
                  <StatusPill color="amber">{room.assignedGroupName}</StatusPill>
                  {room.isOnline && (
                    <StatusPill color="sky" icon={<Globe className="h-3 w-3" />}>
                      Online
                    </StatusPill>
                  )}
                </>
              }
              meta={
                <>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {room.days} · {room.hours}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {room.coachName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {room.isOnline ? (
                      <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    {room.isOnline && room.meetingUrl ? (
                      <a
                        href={room.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cf-nav-tab font-semibold text-sky-700 hover:underline dark:text-sky-400"
                      >
                        {room.meetingPlatform || "Meeting link"}
                      </a>
                    ) : (
                      stripLocationGlyph(room.building)
                    )}
                  </span>
                </>
              }
              actions={
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleStartSession(room)}
                    aria-label={`Take session in ${room.name}`}
                    className="mr-1"
                  >
                    <PlayCircle className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    <span className="hidden sm:inline">Take session</span>
                  </Button>
                  <RowAction icon={Edit2} label={`Edit ${room.name}`} onClick={() => handleOpenEdit(room)} />
                  <RowAction
                    icon={Trash2}
                    label={`Delete ${room.name}`}
                    tone="danger"
                    disabled={deletingRoomId !== null}
                    onClick={() => handleDeleteRoom(room.id, room.name)}
                  />
                </>
              }
            >
              {room.notes && (
                <p dir="auto" className="mt-1 line-clamp-2 text-left text-xs text-gray-500 dark:text-gray-400">
                  {room.notes}
                </p>
              )}
            </SettingsRow>
          ))}
        </SettingsList>
      )}
    </SettingsPanel>
  );
}
