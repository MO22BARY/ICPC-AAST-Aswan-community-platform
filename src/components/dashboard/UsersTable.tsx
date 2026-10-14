// src/components/dashboard/UsersTable.tsx
"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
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
import {
  KeyRound,
  Copy,
  Check,
  Search,
  Shield,
  ShieldAlert,
  GraduationCap,
  Users,
  CheckCircle2,
  X,
  UserCheck,
  AlertCircle,
  Loader2,
  ArrowUpDown,
  Building2,
} from "lucide-react";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  squadId: string | null;
  cfHandle?: string | null;
  createdAt?: string | Date | null;
  squad: { id?: string; name: string } | null;
}

export interface SquadOption {
  id: string;
  name: string;
  description?: string | null;
  memberCount?: number;
}

interface UsersTableProps {
  initialUsers: UserRow[];
  squads: SquadOption[];
  initialSquadFilter?: string;
}

export function UsersTable({
  initialUsers,
  squads,
  initialSquadFilter = "all",
}: UsersTableProps) {
  const router = useRouter();
  const [users, setUsers] = useState<UserRow[]>(initialUsers);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>(initialSquadFilter);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Role confirmation modal state
  const [roleTarget, setRoleTarget] = useState<{ user: UserRow; nextRole: Role } | null>(null);
  const [roleUpdating, setRoleUpdating] = useState(false);

  // Reset-password dialog state
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Show temporary toast feedback
  const showFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    setTimeout(() => setFeedbackMessage(null), 3500);
  };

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
        showFeedback(data.error ?? "Failed to update member.");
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

      // Force Next.js server components to re-fetch freshly updated data
      router.refresh();

      if (patch.role) {
        showFeedback(`Role updated to ${patch.role} successfully.`);
      } else if (patch.squadId !== undefined) {
        const squadName = squads.find((s) => s.id === patch.squadId)?.name || "Unassigned";
        showFeedback(`Assigned to ${squadName}.`);
      }
    } catch {
      setSavingId(null);
      showFeedback("Network error updating member.");
    }
  }

  function handleToggleRoleClick(user: UserRow) {
    const nextRole: Role = user.role === Role.ADMIN ? Role.TRAINEE : Role.ADMIN;
    setRoleTarget({ user, nextRole });
  }

  async function confirmRoleChange() {
    if (!roleTarget) return;
    setRoleUpdating(true);
    await updateUser(roleTarget.user.id, { role: roleTarget.nextRole });
    setRoleUpdating(false);
    setRoleTarget(null);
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

    try {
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
    } catch {
      setResetting(false);
      setResetError("Network error resetting password.");
    }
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

  // Count metrics for quick filter tabs
  const metrics = useMemo(() => {
    const total = users.length;
    const trainees = users.filter((u) => u.role === Role.TRAINEE).length;
    const admins = users.filter((u) => u.role === Role.ADMIN).length;
    const unassigned = users.filter((u) => !u.squadId).length;
    return { total, trainees, admins, unassigned };
  }, [users]);

  // Filtered users list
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
          (u.cfHandle && u.cfHandle.toLowerCase().includes(q)) ||
          (u.squad?.name && u.squad.name.toLowerCase().includes(q))
        );
      }

      return true;
    });
  }, [users, search, roleFilter, groupFilter]);

  return (
    <div className="space-y-4 font-sans">
      {/* Feedback Banner */}
      {feedbackMessage && (
        <div className="flex items-center justify-between p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-mono animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
          <button
            onClick={() => setFeedbackMessage(null)}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Quick Filter Pill Buttons */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
        <button
          onClick={() => {
            setRoleFilter("all");
            setGroupFilter("all");
          }}
          className={`px-3 py-1.5 rounded-md border transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center gap-1.5 ${
            roleFilter === "all" && groupFilter === "all"
              ? "bg-primary text-primary-foreground border-primary font-bold shadow-xs"
              : "bg-card hover:bg-muted text-muted-foreground border-border"
          }`}
        >
          <span>All Members</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10 font-bold">
            {metrics.total}
          </span>
        </button>

        <button
          onClick={() => {
            setRoleFilter("TRAINEE");
            setGroupFilter("all");
          }}
          className={`px-3 py-1.5 rounded-md border transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center gap-1.5 ${
            roleFilter === "TRAINEE" && groupFilter === "all"
              ? "bg-emerald-600 text-white border-emerald-600 font-bold shadow-xs"
              : "bg-card hover:bg-muted text-muted-foreground border-border"
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5 text-emerald-500" />
          <span>Trainees</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10 font-bold">
            {metrics.trainees}
          </span>
        </button>

        <button
          onClick={() => {
            setRoleFilter("ADMIN");
            setGroupFilter("all");
          }}
          className={`px-3 py-1.5 rounded-md border transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center gap-1.5 ${
            roleFilter === "ADMIN" && groupFilter === "all"
              ? "bg-purple-600 text-white border-purple-600 font-bold shadow-xs"
              : "bg-card hover:bg-muted text-muted-foreground border-border"
          }`}
        >
          <Shield className="w-3.5 h-3.5 text-purple-400" />
          <span>Admins</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10 font-bold">
            {metrics.admins}
          </span>
        </button>

        <button
          onClick={() => {
            setRoleFilter("all");
            setGroupFilter("unassigned");
          }}
          className={`px-3 py-1.5 rounded-md border transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer flex items-center gap-1.5 ${
            groupFilter === "unassigned"
              ? "bg-amber-600 text-white border-amber-600 font-bold shadow-xs"
              : "bg-card hover:bg-muted text-muted-foreground border-border"
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
          <span>Unassigned</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10 font-bold">
            {metrics.unassigned}
          </span>
        </button>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border rounded-lg p-3 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by name, email, or handle..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs pl-9 pr-7 py-1.5 rounded-md border bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {/* Role Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground font-medium">Role:</span>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-28 h-8 text-xs font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="TRAINEE">Trainee</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Group Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground font-medium">Group:</span>
            <Select value={groupFilter} onValueChange={setGroupFilter}>
              <SelectTrigger className="w-44 h-8 text-xs font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Groups</SelectItem>
                <SelectItem value="unassigned">Unassigned (None)</SelectItem>
                {squads.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <span className="text-[11px] text-muted-foreground font-mono pl-2 border-l hidden md:inline-block">
            {filteredUsers.length} of {users.length} members
          </span>
        </div>
      </div>

      {/* Main Users & Assignments Table */}
      <Card className="shadow-xs">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[780px] text-sm">
            <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="p-3.5 text-left">Member &amp; Codeforces Handle</th>
                <th className="p-3.5 text-left w-36">Role</th>
                <th className="p-3.5 text-left w-64">Training Group &amp; Lab</th>
                <th className="p-3.5 text-right w-44">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y text-xs">
              {filteredUsers.map((user) => {
                const isSaving = savingId === user.id;
                const room = null;
                const cfDisplay = user.cfHandle || user.email.split("@")[0];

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
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-foreground text-xs">{user.name}</p>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-mono bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-900/60 font-semibold">
                              <span>CF:</span>
                              <span className="font-bold">{cfDisplay}</span>
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground font-mono">{user.email}</p>
                        </div>
                      </div>
                    </td>

                    {/* Role Badge & Quick Toggle */}
                    <td className="p-3.5">
                      <div className="flex items-center gap-2">
                        {user.role === Role.ADMIN ? (
                          <Badge
                            variant="secondary"
                            className="bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 font-mono text-[11px] font-bold border border-purple-300/40 flex items-center gap-1"
                          >
                            <Shield className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                            Admin
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-mono text-[11px] font-bold border border-emerald-300/40 flex items-center gap-1"
                          >
                            <GraduationCap className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            Trainee
                          </Badge>
                        )}

                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isSaving}
                          onClick={() => handleToggleRoleClick(user)}
                          className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer"
                          title={user.role === Role.ADMIN ? "Demote to Trainee" : "Promote to Admin"}
                        >
                          <ArrowUpDown className="w-3 h-3" />
                        </Button>
                      </div>
                    </td>

                    {/* Assigned Training Group & Lab Room */}
                    <td className="p-3.5">
                      <div className="space-y-1">
                        <Select
                          value={user.squadId ?? "unassigned"}
                          disabled={isSaving}
                          onValueChange={(val) =>
                            updateUser(user.id, { squadId: val === "unassigned" ? null : val })
                          }
                        >
                          <SelectTrigger className="w-60 h-8 text-xs font-medium">
                            <SelectValue placeholder="Select group..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unassigned">
                              <span className="text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1.5">
                                <AlertCircle className="w-3 h-3" />
                                Unassigned (No Group)
                              </span>
                            </SelectItem>
                            {squads.map((squad) => (
                              <SelectItem key={squad.id} value={squad.id}>
                                <div className="flex items-center justify-between w-full gap-2">
                                  <span>{squad.name}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        {/* Room Location indicator */}
                        {room ? (
                          <div className="text-[10px] text-muted-foreground font-mono flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-sky-500" />
                            <span>{room}</span>
                          </div>
                        ) : (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 font-mono flex items-center gap-1">
                            <span>Pending lab room assignment</span>
                          </div>
                        )}

                        {isSaving && (
                          <span className="text-[10px] text-sky-500 font-mono flex items-center gap-1">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Saving...
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Straightforward Action Buttons */}
                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs font-medium text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer shadow-2xs"
                          onClick={() => openResetDialog(user)}
                          title="Generate temporary password"
                        >
                          <KeyRound className="mr-1 h-3.5 w-3.5 text-amber-500" />
                          <span>Reset PW</span>
                        </Button>
                      </div>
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

      {/* Role Change Confirmation Modal */}
      <Dialog open={roleTarget !== null} onOpenChange={(open) => !open && setRoleTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-purple-600" />
              <span>Confirm Role Change</span>
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to change{" "}
              <strong className="text-foreground">{roleTarget?.user.name}</strong>&apos;s role from{" "}
              <span className="font-mono font-bold text-foreground">{roleTarget?.user.role}</span> to{" "}
              <span className="font-mono font-bold text-purple-600 dark:text-purple-400">
                {roleTarget?.nextRole}
              </span>
              ?
            </DialogDescription>
          </DialogHeader>

          <p className="text-xs text-muted-foreground">
            {roleTarget?.nextRole === Role.ADMIN
              ? "Administrators have full access to manage community members, live session attendance, training groups, and curriculum sheets."
              : "Trainees can view curriculum sheets, solve problems, submit solutions, and track their ranking on the community scoreboard."}
          </p>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setRoleTarget(null)} disabled={roleUpdating}>
              Cancel
            </Button>
            <Button onClick={confirmRoleChange} disabled={roleUpdating} className="gap-1.5">
              {roleUpdating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Confirm Change</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Reset Modal */}
      <Dialog open={resetTarget !== null} onOpenChange={(open) => !open && closeResetDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-amber-500" />
              <span>Reset Member Password</span>
            </DialogTitle>
            <DialogDescription>
              {tempPassword
                ? "Provide this temporary password to the member. It will not be shown again."
                : `Generate a new temporary password for ${resetTarget?.name} (${resetTarget?.email}).`}
            </DialogDescription>
          </DialogHeader>

          {tempPassword ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-md border bg-muted/40 p-3 font-mono text-sm">
                <span className="font-bold text-foreground text-base tracking-wide">
                  {tempPassword}
                </span>
                <Button variant="outline" size="sm" onClick={copyTempPassword} className="gap-1.5 h-8">
                  {copied ? (
                    <span className="flex items-center text-xs text-green-600 font-bold gap-1">
                      <Check className="h-4 w-4" /> Copied
                    </span>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs">Copy</span>
                    </>
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                The member can log in immediately using this temporary password and update it anytime in their Settings page.
              </p>
            </div>
          ) : (
            resetError && (
              <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{resetError}</span>
              </div>
            )
          )}

          <DialogFooter>
            {tempPassword ? (
              <Button onClick={closeResetDialog}>Done</Button>
            ) : (
              <>
                <Button variant="outline" onClick={closeResetDialog} disabled={resetting}>
                  Cancel
                </Button>
                <Button onClick={confirmReset} disabled={resetting} className="gap-1.5">
                  {resetting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Generate Temporary Password</span>
                    </>
                  )}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
