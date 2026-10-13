"use client";

import { useEffect, useState } from "react";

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
  capacity: number;
  notes?: string;
  isOnline?: boolean;
  meetingUrl?: string;
  meetingPlatform?: string;
  createdAt: string;
}

export function useRealtimeTrainingRooms() {
  const [rooms, setRooms] = useState<TrainingRoomRecord[]>([]);
  const [isSyncing, setIsSyncing] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/rooms")
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed to load training rooms");
        const data = await response.json();
        if (!cancelled) setRooms(Array.isArray(data.rooms) ? data.rooms : []);
      })
      .catch((error) => {
        console.error("Failed to load training rooms from the database:", error);
        if (!cancelled) setRooms([]);
      })
      .finally(() => {
        if (!cancelled) setIsSyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { rooms, isSyncing };
}
