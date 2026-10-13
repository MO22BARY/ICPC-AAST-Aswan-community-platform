// src/components/dashboard/AdminGroupsManager.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Plus,
  UserPlus,
  Trash2,
  CheckCircle2,
  X,
  Building2,
  GraduationCap,
  Sparkles,
  AlertCircle,
  Search,
  Edit2,
  Loader2,
  Radio,
} from "lucide-react";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import {
  subscribeSquads,
  saveSquadRealtime,
  deleteSquadRealtime,
} from "@/lib/realtime-service";

export interface SquadRecord {
  id: string;
  name: string;
  description?: string | null;
  memberCount: number;
}

interface AdminGroupsManagerProps {
  initialSquads: SquadRecord[];
  allUsers: any[];
  trainees: TraineeMasterRecord[];
}

export function AdminGroupsManager({
  initialSquads,
  allUsers,
  trainees,
}: AdminGroupsManagerProps) {
  const router = useRouter();
  const [squads, setSquads] = useState<SquadRecord[]>(initialSquads);
  const [isRealtimeActive, setIsRealtimeActive] = useState(true);

  // Subscribe to real-time Firestore database updates
  useEffect(() => {
    const unsubscribe = subscribeSquads(
      (liveSquads) => {
        if (liveSquads && liveSquads.length > 0) {
          setSquads((prev) => {
            const mapped: SquadRecord[] = liveSquads.map((s) => {
              const existing = prev.find((old) => old.id === s.id);
              return {
                id: s.id,
                name: s.name,
                description: s.description || null,
                memberCount: existing?.memberCount || s.memberCount || 0,
              };
            });
            const map = new Map<string, SquadRecord>();
            prev.forEach((p) => map.set(p.id, p));
            mapped.forEach((m) => map.set(m.id, { ...map.get(m.id), ...m }));
            return Array.from(map.values());
          });
        }
        setIsRealtimeActive(true);
      },
      () => setIsRealtimeActive(false)
    );

    return () => unsubscribe();
  }, []);
  const [userList, setUserList] = useState<any[]>(allUsers);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDescription, setNewGroupDescription] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Edit Group state
  const [editingSquad, setEditingSquad] = useState<SquadRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingSquadId, setDeletingSquadId] = useState<string | null>(null);

  // "Add Trainee to Group" Modal state
  const [targetSquad, setTargetSquad] = useState<SquadRecord | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [traineeSearch, setTraineeSearch] = useState("");
  const [isSubmittingTrainee, setIsSubmittingTrainee] = useState(false);

  // Create new group
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    try {
      const res = await fetch("/api/squads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newGroupName.trim(),
          description: newGroupDescription.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error?.name?._errors?.[0] || data.error || "Failed to create group.");
        return;
      }

      const created: SquadRecord = {
        id: data.squad.id,
        name: data.squad.name,
        description: data.squad.description,
        memberCount: 0,
      };

      // Realtime sync to Firestore database
      saveSquadRealtime({
        id: created.id,
        name: created.name,
        description: created.description || "",
        memberCount: 0,
      }).catch(() => {});

      setSquads((prev) => [created, ...prev]);
      setIsCreatingGroup(false);
      setNewGroupName("");
      setNewGroupDescription("");
      router.refresh();
      setFeedback(`Group "${created.name}" created and synced live!`);
      setTimeout(() => setFeedback(null), 3000);
    } catch {
      alert("Network error creating group.");
    }
  };

  // Open Edit Group modal
  const handleOpenEdit = (squad: SquadRecord) => {
    setEditingSquad(squad);
    setEditName(squad.name);
    setEditDescription(squad.description || "");
  };

  // Save Edited Group
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSquad || !editName.trim()) return;

    setIsSavingEdit(true);
    try {
      const res = await fetch(`/api/squads/${editingSquad.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error?.name?._errors?.[0] || data.error || "Failed to update group.");
        setIsSavingEdit(false);
        return;
      }

      const updatedName = editName.trim();
      const updatedDesc = editDescription.trim() || null;

      // Realtime sync to Firestore
      saveSquadRealtime({
        id: editingSquad.id,
        name: updatedName,
        description: updatedDesc || "",
        memberCount: editingSquad.memberCount,
      }).catch(() => {});

      setSquads((prev) =>
        prev.map((s) =>
          s.id === editingSquad.id ? { ...s, name: updatedName, description: updatedDesc } : s
        )
      );

      // Update squad name in trainee userList
      setUserList((prev) =>
        prev.map((u) =>
          u.squadId === editingSquad.id
            ? { ...u, squad: { ...(u.squad || {}), name: updatedName } }
            : u
        )
      );

      router.refresh();
      setFeedback(`Group "${updatedName}" updated and synced live!`);
      setEditingSquad(null);
      setTimeout(() => setFeedback(null), 3500);
    } catch {
      alert("Network error updating group.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Delete Group
  const handleDeleteGroup = async (squad: SquadRecord) => {
    if (
      !confirm(
        `Are you sure you want to remove the group "${squad.name}"? Enrolled trainees will remain in the community as unassigned.`
      )
    ) {
      return;
    }

    setDeletingSquadId(squad.id);
    try {
      const res = await fetch(`/api/squads/${squad.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Failed to delete group.");
        setDeletingSquadId(null);
        return;
      }

      // Realtime sync deletion to Firestore
      deleteSquadRealtime(squad.id).catch(() => {});

      setSquads((prev) => prev.filter((s) => s.id !== squad.id));
      setUserList((prev) =>
        prev.map((u) =>
          u.squadId === squad.id ? { ...u, squadId: null, squad: null } : u
        )
      );

      router.refresh();
      setFeedback(`Group "${squad.name}" removed and synced live.`);
      setTimeout(() => setFeedback(null), 3500);
    } catch {
      alert("Network error deleting group.");
    } finally {
      setDeletingSquadId(null);
    }
  };

  // Add trainee to squad
  const handleAssignTrainee = async () => {
    if (!targetSquad || !selectedUserId) return;
    setIsSubmittingTrainee(true);

    try {
      const res = await fetch(`/api/users/${selectedUserId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squadId: targetSquad.id,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to add trainee to group.");
        setIsSubmittingTrainee(false);
        return;
      }

      // Update local state
      setUserList((prev) =>
        prev.map((u) =>
          u.id === selectedUserId
            ? { ...u, squadId: targetSquad.id, squad: { id: targetSquad.id, name: targetSquad.name } }
            : u
        )
      );

      // Increment member count
      setSquads((prev) =>
        prev.map((s) => (s.id === targetSquad.id ? { ...s, memberCount: s.memberCount + 1 } : s))
      );

      const assignedUser = userList.find((u) => u.id === selectedUserId);
      router.refresh();
      setFeedback(
        `Added ${assignedUser?.name || "Trainee"} to "${targetSquad.name}" successfully!`
      );
      setTargetSquad(null);
      setSelectedUserId("");
      setTraineeSearch("");
      setTimeout(() => setFeedback(null), 3500);
    } catch {
      alert("Network error assigning trainee.");
    } finally {
      setIsSubmittingTrainee(false);
    }
  };

  // Remove trainee from squad
  const handleRemoveTrainee = async (userId: string, userName: string, squadId: string) => {
    if (!confirm(`Remove ${userName} from this group?`)) return;

    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squadId: null,
        }),
      });

      if (res.ok) {
        setUserList((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, squadId: null, squad: null } : u))
        );
        setSquads((prev) =>
          prev.map((s) => (s.id === squadId ? { ...s, memberCount: Math.max(0, s.memberCount - 1) } : s))
        );
        router.refresh();
        setFeedback(`Removed ${userName} from group.`);
        setTimeout(() => setFeedback(null), 2500);
      }
    } catch {
      alert("Network error removing trainee.");
    }
  };

  // Filter candidates for Add Trainee modal
  const candidateTrainees = userList.filter((u) => {
    if (u.role === "ADMIN") return false;
    if (targetSquad && u.squadId === targetSquad.id) return false;
    if (!traineeSearch.trim()) return true;
    const q = traineeSearch.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.cfHandle && u.cfHandle.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4 font-sans">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2 py-1">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
            Training Groups &amp; Cohorts ({squads.length})
          </h2>
        </div>

        {!isCreatingGroup && (
          <button
            onClick={() => setIsCreatingGroup(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Group</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Create Group Form */}
      {isCreatingGroup && (
        <form
          onSubmit={handleCreateGroup}
          className="p-4 rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-zinc-900 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-gray-200 dark:border-zinc-800">
            <span className="font-bold text-xs text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>Create New Training Group</span>
            </span>
            <button
              type="button"
              onClick={() => setIsCreatingGroup(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                Group Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Beginners (Level 0), Dynamic Programming Squad"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                Curriculum Focus / Description
              </label>
              <input
                type="text"
                placeholder="e.g. Fundamentals of C++, basic loops and math"
                value={newGroupDescription}
                onChange={(e) => setNewGroupDescription(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsCreatingGroup(false)}
              className="px-3 py-1 rounded border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-300 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              Save Group
            </button>
          </div>
        </form>
      )}

      {/* Edit Group Form */}
      {editingSquad && (
        <form
          onSubmit={handleSaveEdit}
          className="p-4 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-gray-200 dark:border-zinc-800">
            <span className="font-bold text-xs text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
              <Edit2 className="w-4 h-4 text-amber-500" />
              <span>Edit Training Group: {editingSquad.name}</span>
            </span>
            <button
              type="button"
              onClick={() => setEditingSquad(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                Group Name
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                Curriculum Focus / Description
              </label>
              <input
                type="text"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setEditingSquad(null)}
              className="px-3 py-1 rounded border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-300 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingEdit}
              className="px-3.5 py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSavingEdit ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Modal: Add Trainee to Target Group */}
      {targetSquad && (
        <div className="p-4 rounded-lg border-2 border-blue-500 bg-white dark:bg-zinc-900 shadow-md space-y-3">
          <div className="flex items-center justify-between border-b pb-2 border-gray-200 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <h3 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100">
                Add Trainee to &quot;{targetSquad.name}&quot;
              </h3>
            </div>
            <button
              onClick={() => setTargetSquad(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search trainee by name, email, or handle..."
              value={traineeSearch}
              onChange={(e) => setTraineeSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
            />
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 dark:divide-zinc-800 border rounded-md">
            {candidateTrainees.length === 0 ? (
              <div className="p-4 text-center text-xs text-gray-400">
                No eligible trainees found matching your search.
              </div>
            ) : (
              candidateTrainees.map((trainee) => {
                const isSelected = selectedUserId === trainee.id;

                return (
                  <div
                    key={trainee.id}
                    onClick={() => setSelectedUserId(trainee.id)}
                    className={`p-2.5 flex items-center justify-between text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-blue-50 dark:bg-blue-950/40 border-l-4 border-blue-600"
                        : "hover:bg-gray-50 dark:hover:bg-zinc-800/50"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-gray-900 dark:text-gray-100">
                        {trainee.name}
                      </div>
                      <div className="text-[11px] font-mono text-gray-500">
                        {trainee.email} {trainee.cfHandle ? `• @${trainee.cfHandle}` : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {trainee.squad?.name ? (
                        <span className="text-[10px] text-gray-400">
                          Current: {trainee.squad.name}
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-600 font-bold">Unassigned</span>
                      )}
                      <input
                        type="radio"
                        checked={isSelected}
                        onChange={() => setSelectedUserId(trainee.id)}
                        className="cursor-pointer text-blue-600"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setTargetSquad(null)}
              className="px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-300 text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedUserId || isSubmittingTrainee}
              onClick={handleAssignTrainee}
              className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
            >
              {isSubmittingTrainee ? "Adding..." : "Add to Group"}
            </button>
          </div>
        </div>
      )}

      {/* Groups List & Trainee Members */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {squads.map((squad) => {
          // Trainees belonging to this group
          const squadMembers = userList.filter(
            (u) => u.squadId === squad.id || u.squad?.id === squad.id
          );

          return (
            <div
              key={squad.id}
              className="p-4 rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs space-y-3"
            >
              {/* Group Title Bar */}
              <div className="flex items-center justify-between gap-2 border-b pb-2.5 border-gray-100 dark:border-zinc-800">
                <div>
                  <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">
                    {squad.name}
                  </h3>
                  <p className="text-[11px] text-gray-500 line-clamp-1">
                    {squad.description || "Training group curriculum & problem sheets."}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-900/60">
                    {squadMembers.length} Trainees
                  </span>

                  <button
                    onClick={() => {
                      setTargetSquad(squad);
                      setSelectedUserId("");
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer"
                    title="Add trainee to this group"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>+ Add</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenEdit(squad)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-gray-700 dark:text-gray-200 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-gray-300 dark:border-zinc-700 text-xs font-semibold transition-colors cursor-pointer"
                    title="Edit Group Name & Description"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-amber-500" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    disabled={deletingSquadId === squad.id}
                    onClick={() => handleDeleteGroup(squad)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    title="Remove Group"
                  >
                    {deletingSquadId === squad.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    <span>Remove</span>
                  </button>
                </div>
              </div>

              {/* Members List */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
                  Enrolled Trainees ({squadMembers.length}):
                </span>

                {squadMembers.length === 0 ? (
                  <p className="text-xs text-gray-400 italic py-2 text-center bg-gray-50/50 dark:bg-zinc-800/30 rounded border border-dashed border-gray-200 dark:border-zinc-800">
                    No trainees assigned to this group yet. Click &quot;+ Add Trainee&quot; to enroll members.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-zinc-800/60 max-h-48 overflow-y-auto">
                    {squadMembers.map((member) => (
                      <div
                        key={member.id}
                        className="py-1.5 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <GraduationCap className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="font-bold text-gray-900 dark:text-gray-100 truncate">
                            {member.name}
                          </span>
                          <span className="text-[10px] font-mono text-gray-400 truncate">
                            {member.cfHandle ? `@${member.cfHandle}` : member.email}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveTrainee(member.id, member.name, squad.id)}
                          className="text-gray-400 hover:text-red-600 p-1 rounded transition-colors cursor-pointer"
                          title="Remove from group"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
