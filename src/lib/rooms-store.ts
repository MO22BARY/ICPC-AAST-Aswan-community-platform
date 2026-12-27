"use client";

import { useApi } from "@/hooks/use-api";

export interface TrainingRoomRecord {
  id: string;
  name: string;
  roomNumber: string;
  building: string;
  days: string;
  hours: string;
  assignedGroupId: string;
  assignedGroupName: string;
  coachName: string;
  notes: string | null;
  isOnline: boolean;
  meetingUrl: string | null;
  meetingPlatform: string | null;
}

/** The rooms this viewer may see: all of them for staff, his own for a trainee. */
export function useTrainingRooms() {
  const { data, failed, refetch } = useApi<{ rooms: TrainingRoomRecord[] }>("/api/rooms");
  return { rooms: data?.rooms ?? null, failed, refetch };
}
