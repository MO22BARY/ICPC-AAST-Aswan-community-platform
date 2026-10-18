"use client";

import React, { useState } from "react";
import {
  TrainingRoomRecord,
  useRealtimeTrainingRooms,
} from "@/lib/rooms-store";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { getServerTimeDate } from "@/lib/server-time";
import {
  Building2,
  Plus,
  Clock,
  Calendar,
  Users,
  MapPin,
  PlayCircle,
  CheckCircle2,
  X,
  Trash2,
  Edit2,
  Zap,
  Check,
  Sparkles,
  Globe,
  Video,
  ExternalLink,
  Radio,
} from "lucide-react";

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

  // Add Room Form state
  const [roomName, setRoomName] = useState("");
  const [building, setBuilding] = useState("AASTMT Aswan Campus");
  const [days, setDays] = useState("Sun & Tue");
  const [hours, setHours] = useState("4:00 PM - 6:00 PM");
  const [assignedGroupName, setAssignedGroupName] = useState("");
  const [coachName, setCoachName] = useState("Eng. Community Coach");
  const [capacity, setCapacity] = useState(35);
  const [notes, setNotes] = useState("");
  const [isOnline, setIsOnline] = useState(false);
  const [meetingUrl, setMeetingUrl] = useState("https://meet.google.com/icpc-aswan-live");
  const [meetingPlatform, setMeetingPlatform] = useState("Google Meet");

  // "Take Session" state for a specific room
  const [activeSessionRoom, setActiveSessionRoom] = useState<TrainingRoomRecord | null>(null);
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [sessionTopic, setSessionTopic] = useState("Weekly Lab Practice & Problem Solving");
  const [attendeeMap, setAttendeeMap] = useState<Record<string, { present: boolean; active: boolean }>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);

  // Set default group when opening create form
  const handleOpenCreate = () => {
    setEditingRoomId(null);
    setRoomName("");
    setBuilding("AASTMT Aswan Campus");
    setDays("Sun & Tue");
    setHours("4:00 PM - 6:00 PM");
    setAssignedGroupName(squads[0]?.name || "Beginners (Level 0)");
    setCoachName("Eng. Coach");
    setCapacity(35);
    setNotes("");
    setIsOnline(false);
    setMeetingUrl("https://meet.google.com/icpc-aswan-live");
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
    setMeetingUrl(room.meetingUrl || "https://meet.google.com/icpc-aswan-live");
    setMeetingPlatform(room.meetingPlatform || "Google Meet");
    setIsCreatingRoom(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim() || !days.trim() || !hours.trim()) return;

    const roomPayload = {
      name: roomName.trim(),
      roomNumber: isOnline ? "Online" : roomName.replace(/\D/g, "") || "101",
      building: isOnline ? (building.includes("Virtual") ? building : `🌐 Online (${meetingPlatform})`) : building.trim(),
      days: days.trim(),
      hours: hours.trim(),
      assignedGroupId: squads.find((s) => s.name === assignedGroupName)?.id || "custom",
      assignedGroupName: assignedGroupName.trim() || "All Cohorts",
      coachName: coachName.trim(),
      capacity: Number(capacity) || 35,
      notes: notes.trim(),
      isOnline,
      meetingUrl: isOnline ? meetingUrl.trim() : undefined,
      meetingPlatform: isOnline ? meetingPlatform : undefined,
    };

    if (editingRoomId) {
      const response = await fetch(`/api/rooms/${editingRoomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(roomPayload),
      });
      if (!response.ok) {
        setFeedback("Room update failed. The database was not changed.");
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
        setFeedback("Room creation failed. The database was not changed.");
        return;
      }
      const data = await response.json();
      setFeedback(`New ${isOnline ? "online session room" : "training room"} "${roomName}" created successfully!`);
    }

    // Force browser and Next.js to fetch the freshly updated server data immediately

    setIsCreatingRoom(false);
    setEditingRoomId(null);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleDeleteRoom = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    const response = await fetch(`/api/rooms/${id}`, { method: "DELETE" });
    if (!response.ok) {
      setFeedback("Room deletion failed. The database was not changed.");
      return;
    }
    setFeedback(`Room "${name}" removed.`);
    setTimeout(() => setFeedback(null), 2500);
  };

  // Launch "Take Session" on a specific room
  const handleStartSession = (room: TrainingRoomRecord) => {
    setActiveSessionRoom(room);
    // Find trainees belonging to this room or its group
    const roomTrainees = trainees.filter(
      (t) =>
        t.room?.toLowerCase().includes(room.roomNumber.toLowerCase()) ||
        t.group?.toLowerCase().includes(room.assignedGroupName.toLowerCase()) ||
        room.assignedGroupName.toLowerCase().includes(t.group?.toLowerCase() || "")
    );

    const initialMap: Record<string, { present: boolean; active: boolean }> = {};
    (roomTrainees.length > 0 ? roomTrainees : trainees.slice(0, 10)).forEach((t) => {
      initialMap[t.id] = { present: true, active: false };
    });
    setAttendeeMap(initialMap);
  };

  const relevantTrainees = activeSessionRoom
    ? trainees.filter(
        (t) =>
          t.room?.toLowerCase().includes(activeSessionRoom.roomNumber.toLowerCase()) ||
          t.group?.toLowerCase().includes(activeSessionRoom.assignedGroupName.toLowerCase()) ||
          activeSessionRoom.assignedGroupName.toLowerCase().includes(t.group?.toLowerCase() || "")
      )
    : [];

  const displayTrainees = relevantTrainees.length > 0 ? relevantTrainees : trainees;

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
    setIsCommitting(true);

    const roomName = activeSessionRoom.name;
    try {
      // Commit against the real daily CommunitySession (resolved/created
      // server-side by date) so the XP ledger actually moves.
      const serverToday = getServerTimeDate();
      const date = `${serverToday.getFullYear()}-${String(serverToday.getMonth() + 1).padStart(2, "0")}-${String(serverToday.getDate()).padStart(2, "0")}`;

      const response = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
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
      const presentCount = Object.values(attendeeMap).filter((a) => a.present).length;

      setFeedback(
        `Session saved in ${roomName}: ${presentCount} present • +${xpAwarded} XP awarded.`
      );
    } catch (err) {
      console.error("Room session attendance error:", err);
      setFeedback(
        `Attendance could not be saved: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      setIsCommitting(false);
      setActiveSessionRoom(null);
      setTimeout(() => setFeedback(null), 5000);
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2 py-1">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-amber-500" />
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
            Training Rooms &amp; Lab Sessions ({rooms.length})
          </h2>
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
            <Radio className="w-2.5 h-2.5 animate-pulse" />
            <span>Live DB Sync</span>
          </span>
        </div>

        {!isCreatingRoom && !activeSessionRoom && (
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Training Room</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Modal / Form: Add Training Room */}
      {isCreatingRoom && (
        <form
          onSubmit={handleSaveRoom}
          className="p-4 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-gray-200 dark:border-zinc-800">
            <span className="font-bold text-xs text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-amber-500" />
              <span>{editingRoomId ? "Edit Training Room / Session" : "Add New Training Room or Online Session"}</span>
            </span>
            <button
              type="button"
              onClick={() => setIsCreatingRoom(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Session Mode Selector: On-Campus vs Online */}
          <div className="flex items-center gap-2 p-2 rounded-md bg-gray-50 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700">
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Session Mode:</span>
            <button
              type="button"
              onClick={() => {
                setIsOnline(false);
                if (building.includes("Online") || building.includes("Virtual")) {
                  setBuilding("AASTMT Aswan Campus");
                }
              }}
              className={`px-3 py-1 rounded text-xs font-bold transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center gap-1.5 ${
                !isOnline
                  ? "bg-amber-500 text-slate-950 shadow-xs"
                  : "bg-white dark:bg-zinc-800 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-zinc-700"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>🏢 On-Campus (Physical Lab)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOnline(true);
                if (!building.includes("Online") && !building.includes("Virtual")) {
                  setBuilding(`🌐 Virtual Online (${meetingPlatform})`);
                }
                if (!roomName) {
                  setRoomName("Online Session (Google Meet)");
                }
              }}
              className={`px-3 py-1 rounded text-xs font-bold transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center gap-1.5 ${
                isOnline
                  ? "bg-sky-600 text-white shadow-xs"
                  : "bg-white dark:bg-zinc-800 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-zinc-700"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>🌐 Online Session (Meet / Discord)</span>
            </button>
          </div>

          {/* If Online Session, show Meeting URL & Platform fields */}
          {isOnline && (
            <div className="p-3 rounded-md bg-sky-50 dark:bg-sky-950/30 border border-sky-300 dark:border-sky-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-sky-900 dark:text-sky-300 flex items-center gap-1">
                  <Video className="w-3.5 h-3.5 text-sky-600" />
                  <span>Meeting / Session Link (Google Meet / Zoom / Discord)</span>
                </label>
                <input
                  type="url"
                  required={isOnline}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-sky-300 dark:border-sky-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-gray-100 font-mono text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-sky-900 dark:text-sky-300">
                  Online Platform
                </label>
                <select
                  value={meetingPlatform}
                  onChange={(e) => {
                    setMeetingPlatform(e.target.value);
                    setBuilding(`🌐 Virtual Online (${e.target.value})`);
                  }}
                  className="w-full px-2.5 py-1.5 rounded border border-sky-300 dark:border-sky-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-gray-100 font-medium text-xs"
                >
                  <option value="Google Meet">Google Meet</option>
                  <option value="Discord">Discord Voice Channel</option>
                  <option value="Zoom">Zoom Meeting</option>
                  <option value="YouTube Live">YouTube Live Stream</option>
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Room Name &amp; Lab</label>
              <input
                type="text"
                required
                placeholder="e.g. Room 101 (Lab A)"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Days of the Week</label>
              <input
                type="text"
                required
                placeholder="e.g. Sun & Tue, Mon & Wed, Friday"
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Hours / Session Time</label>
              <input
                type="text"
                required
                placeholder="e.g. 4:00 PM - 6:00 PM"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Assigned Group that Attends</label>
              <select
                value={assignedGroupName}
                onChange={(e) => setAssignedGroupName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-bold"
              >
                {squads.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
                <option value="Beginners (Level 0)">Beginners (Level 0)</option>
                <option value="Level 0.5 (Accelerated)">Level 0.5 (Accelerated)</option>
                <option value="Intermediate (Level 1)">Intermediate (Level 1)</option>
                <option value="General Open Lab">General Open Lab</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Coach / Instructor Name</label>
              <input
                type="text"
                placeholder="e.g. Eng. Ahmed Maher"
                value={coachName}
                onChange={(e) => setCoachName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Building / Location</label>
              <input
                type="text"
                placeholder="e.g. Engineering Wing - Floor 1"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-gray-700 dark:text-gray-300">Curriculum Scope / Notes</label>
            <input
              type="text"
              placeholder="e.g. C++ fundamentals, basic syntax and Fast I/O"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsCreatingRoom(false)}
              className="px-3 py-1 rounded border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-300 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              {editingRoomId ? "Save Room" : "Create Room"}
            </button>
          </div>
        </form>
      )}

      {/* Interactive "Take Session" Runner in this Room */}
      {activeSessionRoom && (
        <div className="p-4 rounded-lg border-2 border-blue-500 bg-white dark:bg-zinc-900 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 border-gray-200 dark:border-zinc-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold font-mono">
                  LIVE SESSION
                </span>
                <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
                  Take Session: {activeSessionRoom.name}
                </h3>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Group: <strong className="text-gray-800 dark:text-gray-200">{activeSessionRoom.assignedGroupName}</strong> • Schedule: {activeSessionRoom.days} ({activeSessionRoom.hours})
              </p>
            </div>

            <button
              onClick={() => setActiveSessionRoom(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 self-start sm:self-center"
            >
              <X className="w-5 h-5" />
            </button>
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
            <div>
              <label className="font-semibold text-gray-600 dark:text-gray-400 block mb-1">
                Session Topic / Lab Title:
              </label>
              <input
                type="text"
                value={sessionTopic}
                onChange={(e) => setSessionTopic(e.target.value)}
                className="w-full px-2.5 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-gray-900 dark:text-gray-100 font-medium"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-600 dark:text-gray-400 block mb-1">
                Session Date:
              </label>
              <input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="w-full px-2.5 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-gray-900 dark:text-gray-100 font-mono"
              />
            </div>
          </div>

          {/* Trainees Attendance Checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-gray-700 dark:text-gray-300">
                Trainees in this Cohort ({displayTrainees.length})
              </span>
              <button
                type="button"
                onClick={markAllPresent}
                className="text-[11px] font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Mark All Present (+30 XP)
              </button>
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
                      <button
                        type="button"
                        onClick={() => togglePresent(trainee.id)}
                        className={`w-4 h-4 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                          status.present
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "border-gray-300 dark:border-zinc-700"
                        }`}
                      >
                        {status.present && <Check className="w-3 h-3" />}
                      </button>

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
                      <button
                        type="button"
                        onClick={() => toggleActive(trainee.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer ${
                          status.active
                            ? "bg-amber-400 text-amber-950 shadow-xs"
                            : "bg-gray-100 dark:bg-zinc-800 text-gray-500 hover:text-gray-700"
                        }`}
                        title="Award +5 XP bonus for active problem solving"
                      >
                        {status.active ? "★ Active (+5 XP)" : "+ Active (+5 XP)"}
                      </button>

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
              <button
                type="button"
                onClick={() => setActiveSessionRoom(null)}
                className="px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isCommitting}
                onClick={handleCommitSession}
                className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                <span>{isCommitting ? "Saving Session..." : "Save & Commit Session (+XP)"}</span>
              </button>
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
                    <button
                      onClick={() => handleOpenEdit(room)}
                      title="Edit Room"
                      className="p-1 rounded text-gray-400 hover:text-blue-600 transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteRoom(room.id, room.name)}
                      title="Delete Room"
                      className="p-1 rounded text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Group Tag & Online Badge */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-block px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60 font-mono text-[11px] font-bold">
                    {room.assignedGroupName}
                  </div>

                  {room.isOnline ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-800 font-mono text-[10px] font-extrabold">
                      <Globe className="w-3 h-3 text-sky-600" />
                      ONLINE SESSION
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-zinc-700 text-[10px]">
                      <Building2 className="w-3 h-3 text-amber-500" />
                      ON-CAMPUS
                    </span>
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
                <button
                  type="button"
                  onClick={() => handleStartSession(room)}
                  className="w-full py-2 px-3 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>Take Session in this Room »</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
