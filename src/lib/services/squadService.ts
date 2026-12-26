// src/lib/services/squadService.ts
// The training groups, as the settings page lists them.

import { prisma } from "@/lib/prisma";

export interface SquadWithCount {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  memberCount: number;
}

/**
 * Fetch all squads for Admin views with accurate member counts.
 */
export async function getAllSquads(): Promise<SquadWithCount[]> {
  const squads = await prisma.squad.findMany({
    include: {
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return squads.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    createdAt: s.createdAt,
    memberCount: s._count.members,
  }));
}
