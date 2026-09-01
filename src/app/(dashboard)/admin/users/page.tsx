// src/app/(dashboard)/admin/users/page.tsx
import { prisma } from "@/lib/prisma";
import { UsersTable } from "@/components/dashboard/UsersTable";

export default async function AdminUsersPage() {
  const [users, squads] = await Promise.all([
    prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, squadId: true, squad: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.squad.findMany({ select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Users</h1>
        <p className="text-muted-foreground">Manage roles and squad assignments.</p>
      </div>
      <UsersTable initialUsers={users} squads={squads} />
    </div>
  );
}
