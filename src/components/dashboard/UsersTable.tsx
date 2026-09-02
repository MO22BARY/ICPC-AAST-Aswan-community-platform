// src/components/dashboard/UsersTable.tsx
"use client";

import { useState } from "react";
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
import { KeyRound, Copy, Check } from "lucide-react";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  squadId: string | null;
  squad: { name: string } | null;
}

interface SquadOption {
  id: string;
  name: string;
}

export function UsersTable({ initialUsers, squads }: { initialUsers: UserRow[]; squads: SquadOption[] }) {
  const [users, setUsers] = useState(initialUsers);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Reset-password dialog state
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function updateUser(userId: string, patch: { role?: Role; squadId?: string | null }) {
    setSavingId(userId);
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
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              ...patch,
              squad: patch.squadId ? squads.find((s) => s.id === patch.squadId) ?? u.squad : patch.squadId === null ? null : u.squad,
            }
          : u
      )
    );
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
      // Clipboard API unavailable — user can still select/copy manually.
    }
  }

  return (
    <>
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <caption className="sr-only">Community users and their role and squad assignments</caption>
            <thead className="border-b bg-muted/40">
              <tr>
                <th className="p-3 text-left font-medium">User</th>
                <th className="p-3 text-left font-medium">Role</th>
                <th className="p-3 text-left font-medium">Squad</th>
                <th className="p-3 text-left font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b last:border-0">
                  <td className="flex items-center gap-3 p-3">
                    <Avatar>
                      <AvatarFallback>{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{user.name}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </td>
                  <td className="p-3">
                    <Select
                      value={user.role}
                      disabled={savingId === user.id}
                      onValueChange={(value) => updateUser(user.id, { role: value as Role })}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ADMIN">Admin</SelectItem>
                        <SelectItem value="MENTOR">Mentor</SelectItem>
                        <SelectItem value="TRAINEE">Trainee</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="p-3">
                    {user.role === "TRAINEE" ? (
                      <Select
                        value={user.squadId ?? "none"}
                        disabled={savingId === user.id}
                        onValueChange={(value) => updateUser(user.id, { squadId: value === "none" ? null : value })}
                      >
                        <SelectTrigger className="w-44">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Unassigned</SelectItem>
                          {squads.map((squad) => (
                            <SelectItem key={squad.id} value={squad.id}>
                              {squad.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge variant="outline">N/A</Badge>
                    )}
                  </td>
                  <td className="p-3">
                    <Button variant="outline" size="sm" onClick={() => openResetDialog(user)}>
                      <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                      Reset Password
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={resetTarget !== null} onOpenChange={(open) => !open && closeResetDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              {tempPassword
                ? "Share this temporary password with the user through a secure channel. It will not be shown again."
                : `This will immediately invalidate ${resetTarget?.name}'s current password and generate a new temporary one.`}
            </DialogDescription>
          </DialogHeader>

          {tempPassword ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 font-mono text-sm">
                <span>{tempPassword}</span>
                <Button variant="ghost" size="sm" onClick={copyTempPassword}>
                  {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                The user should sign in with this password and change it right away from their Settings page.
              </p>
            </div>
          ) : (
            resetError && <p className="text-sm text-destructive">{resetError}</p>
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
                  {resetting ? "Resetting..." : "Reset Password"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
