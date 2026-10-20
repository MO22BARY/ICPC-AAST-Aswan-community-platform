"use client";

import React, { useRef, useState } from "react";
import {
  TrainingRoomRecord,
  useRealtimeTrainingRooms,
} from "@/lib/rooms-store";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { cairoDateString } from "@/lib/server-time";
import { AUTHORABLE_LEVELS, levelGroupLabel } from "@/lib/squad-level";
import {
  Building2,
  Plus,
  Clock,
  Calendar,
  MapPin,
  PlayCircle,
  X,
  Trash2,
  Edit2,
  Zap,
  Check,
  Globe,
  Video,
  ExternalLink,
  Radio,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";

interface AdminTrainingRoomsManagerProps {
  squads: { id: string; name: string }[];
  trainees: TraineeMasterRecord[];
}

export function AdminTrainingRoomsManager({
  squads,
  trainees,
}: AdminTrainingRoomsManagerProps) {
  const { rooms, isSyncing } = useRealtimeTrainingRooms();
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
  const [capacity, setCapacity] = useState(35);
  const [notes, setNotes] = useState("");
  const [isOnline, setIsOnline] = useState(false);
  const [meetingUrl, setMeetingUrl] = useState("");
  const [meetingPlatform, setMeetingPlatform] = useState("Google Meet");

  // "Take Session" state for a specific room
  const [activeSessionRoom, setActiveSessionRoom] = useState<TrainingRoomRecord | null>(null);
  const [sessionDate, setSessionDate] = useState(() => cairoDateString());
  const [sessionTopic, setSessionTopic] = useState("");
  const [attendeeMap, setAttendeeMap] = useState<Record<string, { present: boolean; active: boolean }>>({});
  const [feedback, setFeedbackState] = useState<{ msg: string; tone: "success" | "error" } | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setFeedback = (msg: string, tone: "success" | "error" = "success") => {
    setFeedbackState({ msg, tone });
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setFeedbackState(null), 5000);
  };
  const [isCommitting, setIsCommitting] = useState(false);

  // Set default group when opening create form
  const handleOpenCreate = () => {
    setEditingRoomId(null);
    setRoomName("");
    setBuilding("");
    setDays("");
    setHours("");
    setAssignedGroupName(squads[0]?.name || "");
    setCoachName("");
    setCapacity(35);
    setNotes("");
    setIsOnline(false);
    setMeetingUrl("");
    setMeetingPlatform("Google Meet");
    setIsCreatingRoom(true);
  };

  const handleOpenEdit = (room: TrainingRoomRecord) => {
    setEditingRoomId(room.id);
    setRoomName(room.name);
    setBuilding(room.building);
    setDays(room.days);
    setHours(room.hours);
    setAssignedGroupName(room.assignedGroupName);
    setCoachName(room.coachName);
    setCapacity(room.capacity);
    setNotes(room.notes || "");
    setIsOnline(Boolean(room.isOnline));
    setMeetingUrl(room.meetingUrl || "");
    setMeetingPlatform(room.meetingPlatform || "Google Meet");
    setIsCreatingRoom(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim() || !days.trim() || !hours.trim() || !building.trim() || !coachName.trim()) {
      setFeedback("Fill in the room name, building, days, hours and coach — none of them can be guessed for you.", "error");
      return;
    }

    // Never invent a room number: use the digits the admin typed, otherwise the
    // name itself. "Online" rooms have no physical number by definition.
    const typedRoomNumber = roomName.replace(/\D/g, "").trim();
    const assignedSquad = squads.find((s) => s.name === assignedGroupName);

    const roomPayload = {
      name: roomName.trim(),
      roomNumber: isOnline ? "Online" : typedRoomNumber || roomName.trim(),
      building: isOnline ? (building.includes("Virtual") ? building : `🌐 Online (${meetingPlatform})`) : building.trim(),
      days: days.trim(),
      hours: hours.trim(),
      assignedGroupId: assignedSquad?.id || "unassigned",
      assignedGroupName: assignedGroupName.trim() || "Unassigned",
      coachName: coachName.trim(),
      capacity: Number(capacity) || 35,
      notes: notes.trim(),
      isOnline,
      meetingUrl: isOnline && meetingUrl.trim() ? meetingUrl.trim() : undefined,
      meetingPlatform: isOnline ? meetingPlatform : undefined,
    };

    if (isOnline && !roomPayload.meetingUrl) {
      setFeedback("This room is online — paste the real meeting link before saving.", "error");
      return;
    }

    if (editingRoomId) {
      const response = await fetch(`/api/rooms/${editingRoomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(roomPayload),
      });
      if (!response.ok) {
        setFeedback("Room update failed. The database was not changed.", "error");
        return;
      }
      setFeedback(`Training session room "${roomName}" updated!`);
    } else {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(roomPayload),
      });
      if (!response.ok) {
        setFeedback("Room creation failed. The database was not changed.", "error");
        return;
      }
      setFeedback(`New ${isOnline ? "online session room" : "training room"} "${roomName}" created successfully!`);
    }

    setIsCreatingRoom(false);
    setEditingRoomId(null);
  };

  const handleDeleteRoom = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    const response = await fetch(`/api/rooms/${id}`, { method: "DELETE" });
    if (!response.ok) {
      setFeedback("Room deletion failed. The database was not changed.", "error");
      return;
    }
    setFeedback(`Room "${name}" removed.`);
  };

  // Trainees belonging to a room: matched on its room number or its cohort name.
  const rosterForRoom = (room: TrainingRoomRecord) =>
    trainees.filter(
      (t) =>
        t.room?.toLowerCase().includes(room.roomNumber.toLowerCase()) ||
        t.group?.toLowerCase().includes(room.assignedGroupName.toLowerCase()) ||
        room.assignedGroupName.toLowerCase().includes(t.group?.toLowerCase() || "")
    );

  // Launch "Take Session" on a specific room
  const handleStartSession = (room: TrainingRoomRecord) => {
    setActiveSessionRoom(room);
    setSessionDate(cairoDateString());
    setSessionTopic("");

    // Nobody starts out present — attendance is a claim the admin must make,
    // and "Mark All Present" is one click away when that is the truth.
    const roster = rosterForRoom(room);
    const initialMap: Record<string, { present: boolean; active: boolean }> = {};
    (roster.length > 0 ? roster : trainees).forEach((t) => {
      initialMap[t.id] = { present: false, active: false };
    });
    setAttendeeMap(initialMap);
  };

  const relevantTrainees = activeSessionRoom ? rosterForRoom(activeSessionRoom) : [];

  const displayTrainees =
    relevantTrainees.length > 0 ? relevantTrainees : trainees;

  const togglePresent = (id: string) => {
    setAttendeeMap((prev) => ({
      ...prev,
      [id]: {
        present: !prev[id]?.present,
        active: !prev[id]?.present ? prev[id]?.active ?? false : false,
      },
    }));
  };

  const toggleActive = (id: string) => {
    setAttendeeMap((prev) => ({
      ...prev,
      [id]: {
        present: true,
        active: !prev[id]?.active,
      },
    }));
  };

  const markAllPresent = () => {
    const updated: Record<string, { present: boolean; active: boolean }> = {};
    displayTrainees.forEach((t) => {
      updated[t.id] = { present: true, active: attendeeMap[t.id]?.active || false };
    });
    setAttendeeMap(updated);
  };

  const handleCommitSession = async () => {
    if (!activeSessionRoom) return;
    const roomName = activeSessionRoom.name;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
      setFeedback("Pick the Cairo calendar day this attendance belongs to.", "error");
      return;
    }
    if (sessionDate > cairoDateString()) {
      setFeedback("Attendance cannot be recorded for a future date.", "error");
      return;
    }
    const presentCount = Object.values(attendeeMap).filter((a) => a.present).length;
    if (presentCount === 0) {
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
          records: Object.entries(attendeeMap).map(([userId, status]) => ({
            userId,
            present: status.present,
            activeInSession: status.active,
          })),
        }),
      });
      const responseBody = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(responseBody.error || "Attendance request failed.");
      }

      const results: Array<{ delta: number }> = responseBody.data || [];
      const xpAwarded = results.reduce((sum, record) => sum + record.delta, 0);

      setFeedback(
        `Session saved in ${roomName} on ${sessionDate}: ${presentCount} present • +${xpAwarded} XP awarded.`
      );
    } catch (err) {
      console.error("Room session attendance error:", err);
      setFeedback(
        `Attendance could not be saved: ${err instanceof Error ? err.message : "Unknown error"}`,
        "error"
      );
    } finally {
      setIsCommitting(false);
      setActiveSessionRoom(null);
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Top Header */}
      <SectionHeader
        icon={Building2}
        title={
          <>
            Training Rooms &amp; Lab Sessions ({rooms.length})
            <StatusPill
              color="emerald"
              tone="tinted"
              icon={<Radio className="h-2.5 w-2.5 animate-pulse" />}
              className="dark:border-emerald-800"
            >
              Live DB Sync
            </StatusPill>
          </>
        }
        actions={
          !isCreatingRoom && !activeSessionRoom && (
            <Button variant="primaryBlue" size="sm" onClick={handleOpenCreate}>
              <Plus className="h-3.5 w-3.5" />
              Add Training Room
            </Button>
          )
        }
      />

      {feedback && (
        <AlertBanner variant={feedback.tone} onDismiss={() => setFeedbackState(null)}>
          {feedback.msg}
        </AlertBanner>
      )}

      {/* Modal / Form: Add Training Room */}
      {isCreatingRoom && (
        <EditorPanel
          title={editingRoomId ? "Edit Training Room / Session" : "Add New Training Room or Online Session"}
          accent="amber"
          onClose={() => setIsCreatingRoom(false)}
        >
          <Form onSubmit={handleSaveRoom} className="space-y-3 text-xs">
            {/* Session Mode Selector: On-Campus vs Online */}
            <div className="flex items-center gap-2 p-2 rounded-md bg-gray-50 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700">
              <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Session Mode:</span>
              <SegmentedToggle<boolean>
                ariaLabel="Session mode"
                tone="outlined"
                value={isOnline}
                onChange={(online) => setIsOnline(online)}
                options={[
                  {
                    value: false,
                    activeClassName: "bg-amber-500 text-slate-950 shadow-xs",
                    icon: <Building2 className="w-3.5 h-3.5" />,
                    label: "🏢 On-Campus (Physical Lab)",
                  },
                  {
                    value: true,
                    activeClassName: "bg-sky-600 text-white shadow-xs",
                    icon: <Globe className="w-3.5 h-3.5" />,
                    label: "🌐 Online Session (Meet / Discord)",
                  },
                ]}
              />
            </div>

            {/* If Online Session, show Meeting URL & Platform fields */}
            {isOnline && (
              <div className="grid grid-cols-1 gap-3 rounded-md border border-sky-300 bg-sky-50 p-3 text-xs dark:border-sky-800 dark:bg-sky-950/30 sm:grid-cols-2">
                <FormField
                  label="Meeting / Session Link (Google Meet / Zoom / Discord)"
                  labelClassName="text-sky-900 dark:text-sky-300"
                >
                  <Input
                    type="url"
                    required={isOnline}
                    placeholder="https://meet.google.com/abc-defg-hij"
                    value={meetingUrl}
                    onChange={(e) => setMeetingUrl(e.target.value)}
                    className="border-sky-300 bg-white font-mono text-xs dark:border-sky-700 dark:bg-zinc-900"
                  />
                </FormField>

                <FormField label="Online Platform" labelClassName="text-sky-900 dark:text-sky-300">
                  <Select
                    value={meetingPlatform}
                    onValueChange={(v) => {
                      setMeetingPlatform(v);
                      setBuilding(`🌐 Virtual Online (${v})`);
                    }}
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
              <FormField label="Room Name & Lab">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Room 101 (Lab A)"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                />
              </FormField>

              <FormField label="Days of the Week">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Sun & Tue, Mon & Wed, Friday"
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                />
              </FormField>

              <FormField label="Hours / Session Time">
                <Input
                  type="text"
                  required
                  placeholder="e.g. 4:00 PM - 6:00 PM"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
              </FormField>

              <FormField label="Assigned Group that Attends">
                <Select value={assignedGroupName} onValueChange={setAssignedGroupName}>
                  <SelectTrigger className="h-9 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {squads.map((s) => (
                      <SelectItem key={s.id} value={s.name}>
                        {s.name}
                      </SelectItem>
                    ))}
                    {AUTHORABLE_LEVELS.map((level) => (
                      <SelectItem key={level} value={levelGroupLabel(level)}>
                        {levelGroupLabel(level)}
                      </SelectItem>
                    ))}
                    <SelectItem value="General Open Lab">General Open Lab</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Coach / Instructor Name">
                <Input
                  type="text"
                  placeholder="e.g. Eng. Ahmed Maher"
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                />
              </FormField>

              <FormField label="Building / Location">
                <Input
                  type="text"
                  placeholder="e.g. Engineering Wing - Floor 1"
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                />
              </FormField>
            </div>

            <FormField label="Curriculum Scope / Notes" className="text-xs">
              <Input
                type="text"
                placeholder="e.g. C++ fundamentals, basic syntax and Fast I/O"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>

            <EditorActions
              onCancel={() => setIsCreatingRoom(false)}
              submitLabel={editingRoomId ? "Save Room" : "Create Room"}
              className="border-t border-gray-100 pt-2 dark:border-zinc-800"
            />
          </Form>
        </EditorPanel>
      )}

      {/* Interactive "Take Session" Runner in this Room */}
      {activeSessionRoom && (
        <div className="p-4 rounded-lg border-2 border-blue-500 bg-white dark:bg-zinc-900 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 border-gray-200 dark:border-zinc-800">
            <div>
              <div className="flex items-center gap-2">
                <StatusPill color="blue" tone="solid" className="shrink-0">
                  LIVE SESSION
                </StatusPill>
                <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
                  Take Session: {activeSessionRoom.name}
                </h3>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Group: <strong className="text-gray-800 dark:text-gray-200">{activeSessionRoom.assignedGroupName}</strong> • Schedule: {activeSessionRoom.days} ({activeSessionRoom.hours})
              </p>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setActiveSessionRoom(null)}
              className="h-7 w-7 self-start text-gray-400 hover:bg-gray-100 hover:text-gray-600 sm:self-center dark:hover:bg-zinc-800 dark:hover:text-gray-200"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Session Details Inputs */}
          {activeSessionRoom.isOnline && activeSessionRoom.meetingUrl && (
            <div className="p-3 rounded-md bg-sky-50 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-sky-900 dark:text-sky-300 font-bold">
                <Globe className="w-4 h-4 text-sky-600" />
                <span>🌐 Online Virtual Session Room Active ({activeSessionRoom.meetingPlatform || "Google Meet"})</span>
              </div>
              <a
                href={activeSessionRoom.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs transition-colors"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Open Live Meeting Link ↗</span>
              </a>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-gray-50 dark:bg-zinc-800/40 p-3 rounded-md">
            <FormField
              label="Session Topic / Lab Title:"
              labelClassName="text-gray-600 dark:text-gray-400"
            >
              <Input
                type="text"
                value={sessionTopic}
                onChange={(e) => setSessionTopic(e.target.value)}
                placeholder="Titles the session only if this day has none yet"
                className="border-gray-300 bg-white text-xs font-medium dark:border-zinc-700 dark:bg-zinc-900"
              />
            </FormField>

            <FormField label="Session Date:" labelClassName="text-gray-600 dark:text-gray-400">
              <Input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="border-gray-300 bg-white font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
              />
            </FormField>
          </div>

          {/* Trainees Attendance Checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-gray-700 dark:text-gray-300">
                Trainees in this Cohort ({displayTrainees.length})
              </span>
              <Button
                type="button"
                variant="link"
                onClick={markAllPresent}
                className="h-auto cursor-pointer px-0 py-0 text-[11px] font-bold text-blue-600 underline-offset-0 hover:underline dark:text-sky-400"
              >
                Mark All Present (+30 XP)
              </Button>
            </div>

            <div className="divide-y divide-gray-100 dark:divide-zinc-800 border rounded-md overflow-hidden max-h-72 overflow-y-auto">
              {displayTrainees.map((trainee) => {
                const status = attendeeMap[trainee.id] || { present: false, active: false };

                return (
                  <div
                    key={trainee.id}
                    className={`p-2.5 flex items-center justify-between text-xs transition-colors ${
                      status.present
                        ? "bg-emerald-50/40 dark:bg-emerald-950/20"
                        : "bg-white dark:bg-zinc-900"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => togglePresent(trainee.id)}
                        className={`h-4 w-4 cursor-pointer rounded border transition-colors hover:text-white ${
                          status.present
                            ? "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-600"
                            : "border-gray-300 hover:bg-transparent dark:border-zinc-700"
                        }`}
                      >
                        {status.present && <Check className="w-3 h-3" />}
                      </Button>

                      <div className="truncate">
                        <span className="font-bold text-gray-900 dark:text-gray-100">
                          {trainee.name}
                        </span>
                        <span className="text-[11px] font-mono text-gray-400 ml-1.5">
                          @{trainee.cfHandle}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleActive(trainee.id)}
                        title="Award +5 XP bonus for active problem solving"
                        className={`h-auto cursor-pointer rounded px-2 py-0.5 font-mono text-[10px] font-bold transition-[color,background-color,border-color,box-shadow,transform] ${
                          status.active
                            ? "bg-amber-400 text-amber-950 shadow-xs hover:bg-amber-400 hover:text-amber-950"
                            : "bg-gray-100 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:bg-zinc-800 dark:hover:bg-zinc-800"
                        }`}
                      >
                        {status.active ? "★ Active (+5 XP)" : "+ Active (+5 XP)"}
                      </Button>

                      <span
                        className={`font-mono text-[11px] font-bold ${
                          status.present
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-gray-400"
                        }`}
                      >
                        {status.present ? `+${30 + (status.active ? 5 : 0)} XP` : "Absent"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Commit Session Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-zinc-800">
            <span className="text-xs font-mono text-gray-500">
              Present: {Object.values(attendeeMap).filter((a) => a.present).length} of{" "}
              {displayTrainees.length} trainees
            </span>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActiveSessionRoom(null)}
                className="h-auto cursor-pointer rounded border border-gray-300 bg-transparent px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-transparent hover:text-gray-600 dark:border-zinc-700 dark:text-gray-300 dark:hover:text-gray-300"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primaryBlue"
                size="sm"
                disabled={isCommitting}
                onClick={handleCommitSession}
                className="h-auto cursor-pointer gap-1.5 rounded bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 hover:text-white"
              >
                <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                <span>{isCommitting ? "Saving Session..." : "Save & Commit Session (+XP)"}</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Rooms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {rooms.map((room) => {
          return (
            <div
              key={room.id}
              className="p-4 rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs space-y-3 hover:border-amber-400/60 transition-[color,background-color,border-color,box-shadow,transform] flex flex-col justify-between"
            >
              <div className="space-y-2">
                {/* Header row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">
                      {room.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenEdit(room)}
                      title="Edit Room"
                      className="h-7 w-7 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-zinc-800"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteRoom(room.id, room.name)}
                      title="Delete Room"
                      className="h-7 w-7 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Group Tag & Online Badge */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusPill color="amber" className="text-[11px]">
                    {room.assignedGroupName}
                  </StatusPill>

                  {room.isOnline ? (
                    <StatusPill
                      color="sky"
                      icon={<Globe className="h-3 w-3 text-sky-600" />}
                    >
                      ONLINE SESSION
                    </StatusPill>
                  ) : (
                    <StatusPill
                      color="slate"
                      icon={<Building2 className="h-3 w-3 text-amber-500" />}
                    >
                      ON-CAMPUS
                    </StatusPill>
                  )}
                </div>

                {/* Day & Hours Schedule */}
                <div className="space-y-1 text-xs text-gray-600 dark:text-gray-400 pt-1">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
                    <span>{room.days}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{room.hours}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                    {room.isOnline ? (
                      <Video className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    )}
                    <span className="truncate">{room.building}</span>
                  </div>

                  {room.isOnline && room.meetingUrl && (
                    <div className="pt-1">
                      <a
                        href={room.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Join Meeting Link ({room.meetingPlatform || "Meet"})</span>
                      </a>
                    </div>
                  )}
                </div>

                {room.notes && (
                  <p className="text-[11px] text-gray-500 line-clamp-2 pt-1 border-t border-gray-100 dark:border-zinc-800">
                    {room.notes}
                  </p>
                )}
              </div>

              {/* Take Session Button */}
              <div className="pt-3 border-t border-gray-100 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="primaryBlue"
                  size="sm"
                  onClick={() => handleStartSession(room)}
                  className="w-full"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>Take Session in this Room »</span>
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
