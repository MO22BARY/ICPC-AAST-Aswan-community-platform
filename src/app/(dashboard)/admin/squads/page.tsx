// src/app/(dashboard)/admin/squads/page.tsx
import { prisma } from "@/lib/prisma";
import { SquadCard } from "@/components/dashboard/SquadCard";
import { CreateSquadForm } from "@/components/dashboard/CreateSquadForm";
import { Role } from "@prisma/client";

export default async function AdminSquadsPage() {
  const [squads, mentors] = await Promise.all([
    prisma.squad.findMany({
      include: { mentor: { select: { name: true } }, _count: { select: { members: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({ where: { role: Role.MENTOR }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Squads</h1>
          <p className="text-muted-foreground">Create and manage mentor-led squads.</p>
        </div>
        <CreateSquadForm mentors={mentors} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {squads.map((squad) => (
          <SquadCard
            key={squad.id}
            squad={{
              id: squad.id,
              name: squad.name,
              description: squad.description,
              mentorName: squad.mentor.name,
              memberCount: squad._count.members,
            }}
          />
        ))}
        {squads.length === 0 && <p className="text-sm text-muted-foreground">No squads created yet.</p>}
      </div>
    </div>
  );
}
