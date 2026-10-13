// src/lib/services/squadService.ts
// Unified Squad & Training Group Data Access Service
// Single Source of Truth for Admin, Trainer, and Trainee queries.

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

/**
 * Fetch squad(s) for a Trainer or Trainee based on their assigned squadId.
 * Reads from the exact same table and schema relations as the Admin.
 */
export async function getSquadsForUser(squadId?: string | null): Promise<SquadWithCount[]> {
  if (!squadId) return [];

  const squads = await prisma.squad.findMany({
    where: { id: squadId },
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

/**
 * Fetch a single squad by ID including its enrolled members.
 */
export async function getSquadById(id: string) {
  return prisma.squad.findUnique({
    where: { id },
    include: {
      members: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          cfHandle: true,
          totalXp: true,
        },
      },
      sheets: {
        include: {
          tasks: true,
        },
      },
      _count: { select: { members: true } },
    },
  });
}

/**
 * Create a new squad in the database.
 */
export async function createSquad(data: { name: string; description?: string }) {
  return prisma.squad.create({
    data: {
      name: data.name.trim(),
      description: data.description?.trim() || null,
    },
  });
}

/**
 * Update an existing squad.
 */
export async function updateSquad(id: string, data: { name?: string; description?: string | null }) {
  return prisma.squad.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.description !== undefined ? { description: data.description?.trim() || null } : {}),
    },
  });
}

/**
 * Delete a squad after safely unlinking any enrolled users.
 */
export async function deleteSquad(id: string) {
  await prisma.user.updateMany({
    where: { squadId: id },
    data: { squadId: null },
  });

  return prisma.squad.delete({
    where: { id },
  });
}
