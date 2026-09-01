// src/components/dashboard/UsersTable.tsx
"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Role } from "@prisma/client";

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

  async function updateUser(userId: string, patch: { role?: Role; squadId?: string | null }) {
    setSavingId(userId);
    const res = await fetch(`/api/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    setSavingId(null);

    if (!res.ok) {
      alert("Failed to update user.");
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

  return (
    <Card>
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/40">
            <tr>
              <th className="p-3 text-left font-medium">User</th>
              <th className="p-3 text-left font-medium">Role</th>
              <th className="p-3 text-left font-medium">Squad</th>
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
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
