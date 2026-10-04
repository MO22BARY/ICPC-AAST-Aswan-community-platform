// src/components/dashboard/UsersTable.tsx
"use client";

import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Role } from "@prisma/client";
import { KeyRound, Copy, Check, Search, Filter, Shield, Users, UserCheck } from "lucide-react";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  squadId: string | null;
  squad: { id?: string; name: string } | null;
}

export interface SquadOption {
  id: string;
  name: string;
  description?: string | null;
  mentorName?: string;
  memberCount?: number;
}

export function UsersTable({
  initialUsers,
  squads,
}: {
  initialUsers: UserRow[];
  squads: SquadOption[];
}) {
  const [users, setUsers] = useState<UserRow[]>(initialUsers);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");

  // Reset-password dialog state
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function updateUser(userId: string, patch: { role?: Role; squadId?: string | null }) {
    setSavingId(userId);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      setSavingId(null);

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error ?? "Failed to update user.");
        return;
      }

      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== userId) return u;
          const nextSquad =
            patch.squadId !== undefined
              ? patch.squadId
                ? squads.find((s) => s.id === patch.squadId) ?? null
                : null
              : u.squad;

          return {
            ...u,
            ...patch,
            squad: nextSquad ? { id: nextSquad.id, name: nextSquad.name } : null,
          };
        })
      );
    } catch {
      setSavingId(null);
      alert("Network error updating user.");
    }
  }

  function openResetDialog(user: UserRow) {
    setResetTarget(user);
    setResetError(null);
    setTempPassword(null);
    setCopied(false);
  }

  function closeResetDialog() {
    setResetTarget(null);
    setResetError(null);
    setTempPassword(null);
    setCopied(false);
  }

  async function confirmReset() {
    if (!resetTarget) return;
    setResetting(true);
    setResetError(null);

    const res = await fetch(`/api/users/${resetTarget.id}/reset-password`, {
      method: "POST",
    });
    const data = await res.json();
    setResetting(false);

    if (!res.ok) {
      setResetError(data.error ?? "Failed to reset password.");
      return;
    }

    setTempPassword(data.tempPassword);
  }

  async function copyTempPassword() {
    if (!tempPassword) return;
    try {
      await navigator.clipboard.writeText(tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  }

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // Role filter
      if (roleFilter !== "all" && u.role !== roleFilter) return false;

      // Group filter
      if (groupFilter === "unassigned") {
        if (u.squadId) return false;
      } else if (groupFilter !== "all") {
        if (u.squadId !== groupFilter) return false;
      }

      // Search keyword
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.squad?.name && u.squad.name.toLowerCase().includes(q))
        );
      }

      return true;
    });
  }, [users, search, roleFilter, groupFilter]);

  return (
    <div className="space-y-4 font-sans">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border rounded-lg p-3 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by name, email, or group..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-1.5 rounded-md border bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Role Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground font-medium">Role:</span>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-28 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="TRAINEE">Trainee</SelectItem>
                <SelectItem value="MENTOR">Mentor</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Group Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground font-medium">Group:</span>
            <Select value={groupFilter} onValueChange={setGroupFilter}>
              <SelectTrigger className="w-44 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Groups</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {squads.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <span className="text-[11px] text-muted-foreground font-mono pl-2 border-l">
            {filteredUsers.length} of {users.length} members
          </span>
        </div>
      </div>

      {/* Main Users & Assignments Table */}
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="p-3.5 text-left">Community Member</th>
                <th className="p-3.5 text-left w-36">Role</th>
                <th className="p-3.5 text-left w-60">Assigned Training Group</th>
                <th className="p-3.5 text-right w-36">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y text-xs">
              {filteredUsers.map((user) => {
                const isSaving = savingId === user.id;

                return (
                  <tr key={user.id} className="hover:bg-muted/30 transition-colors">
                    {/* Member Details */}
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8 border">
                          <AvatarFallback className="text-xs font-bold font-mono">
                            {user.name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold text-foreground text-xs">{user.name}</p>
                          <p className="text-[11px] text-muted-foreground font-mono">{user.email}</p>
                        </div>
                      </div>
                    </td>

                    {/* Role Dropdown */}
                    <td className="p-3.5">
                      <Select
                        value={user.role}
                        disabled={isSaving}
                        onValueChange={(val) => updateUser(user.id, { role: val as Role })}
                      >
                        <SelectTrigger className="w-32 h-8 text-xs font-medium">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="TRAINEE">
                            <span className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              Trainee
                            </span>
                          </SelectItem>
                          <SelectItem value="MENTOR">
                            <span className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-sky-500" />
                              Mentor
                            </span>
                          </SelectItem>
                          <SelectItem value="ADMIN">
                            <span className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-amber-500" />
                              Admin
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </td>

                    {/* Assigned Training Group */}
                    <td className="p-3.5">
                      <Select
                        value={user.squadId ?? "unassigned"}
                        disabled={isSaving}
                        onValueChange={(val) =>
                          updateUser(user.id, { squadId: val === "unassigned" ? null : val })
                        }
                      >
                        <SelectTrigger className="w-56 h-8 text-xs font-medium">
                          <SelectValue placeholder="Select group..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">
                            <span className="text-muted-foreground italic">Unassigned (None)</span>
                          </SelectItem>
                          {squads.map((squad) => (
                            <SelectItem key={squad.id} value={squad.id}>
                              {squad.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {isSaving && (
                        <span className="text-[10px] text-sky-500 font-mono mt-0.5 block">
                          Saving changes...
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="p-3.5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs font-medium"
                        onClick={() => openResetDialog(user)}
                      >
                        <KeyRound className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                        Reset Password
                      </Button>
                    </td>
                  </tr>
                );
              })}

              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-xs text-muted-foreground">
                    No community members found matching the search and filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Password Reset Modal */}
      <Dialog open={resetTarget !== null} onOpenChange={(open) => !open && closeResetDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Account Password</DialogTitle>
            <DialogDescription>
              {tempPassword
                ? "Provide this temporary password to the user. It will not be shown again."
                : `Generate a new temporary password for ${resetTarget?.name} (${resetTarget?.email}).`}
            </DialogDescription>
          </DialogHeader>

          {tempPassword ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 font-mono text-sm">
                <span className="font-bold text-foreground">{tempPassword}</span>
                <Button variant="ghost" size="sm" onClick={copyTempPassword}>
                  {copied ? (
                    <span className="flex items-center text-xs text-green-600 gap-1">
                      <Check className="h-4 w-4" /> Copied
                    </span>
                  ) : (
                    <Copy className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                The user can log in with this temporary password and update it at any time in their Settings page.
              </p>
            </div>
          ) : (
            resetError && <p className="text-xs text-destructive">{resetError}</p>
          )}

          <DialogFooter>
            {tempPassword ? (
              <Button onClick={closeResetDialog}>Done</Button>
            ) : (
              <>
                <Button variant="outline" onClick={closeResetDialog} disabled={resetting}>
                  Cancel
                </Button>
                <Button onClick={confirmReset} disabled={resetting}>
                  {resetting ? "Generating..." : "Confirm Reset"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
