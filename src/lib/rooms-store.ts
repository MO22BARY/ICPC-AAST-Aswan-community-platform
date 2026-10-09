// src/lib/rooms-store.ts
"use client";

import { useEffect, useState } from "react";
import {
  subscribeTrainingRooms,
  saveTrainingRoomRealtime,
  deleteTrainingRoomRealtime,
  RealtimeTrainingRoom,
} from "./realtime-service";

export interface TrainingRoomRecord {
  id: string;
  name: string; // e.g. "Room 101 (Lab A)" or "Online Lab - Google Meet"
  roomNumber: string; // "101" or "Online"
  building: string; // e.g. "Main Building - Floor 1" or "Online (Google Meet / Discord)"
  days: string; // e.g. "Sun & Tue"
  hours: string; // e.g. "4:00 PM - 6:00 PM"
  assignedGroupId: string; // Squad ID or name
  assignedGroupName: string; // e.g. "Beginners (Level 0)"
  coachName: string; // e.g. "Eng. Ahmed Maher"
  capacity: number; // e.g. 40
  notes?: string;
  isOnline?: boolean;
  meetingUrl?: string; // e.g. "https://meet.google.com/xyz"
  meetingPlatform?: string; // "Google Meet", "Discord", "Zoom"
  createdAt: string;
}

export const DEFAULT_TRAINING_ROOMS: TrainingRoomRecord[] = [
  {
    id: "room_101",
    name: "Room 101 (Lab A)",
    roomNumber: "101",
    building: "AASTMT Aswan - Engineering Wing",
    days: "Sun & Tue",
    hours: "4:00 PM - 6:00 PM",
    assignedGroupId: "squad_beg",
    assignedGroupName: "Beginners (Level 0)",
    coachName: "Eng. Ahmed Maher",
    capacity: 40,
    isOnline: false,
    notes: "C++ Syntax, Fast I/O, Basic Math & Problem Solving Fundamentals.",
    createdAt: "2026-10-01T10:00:00Z",
  },
  {
    id: "room_online_1",
    name: "Online Session (Google Meet)",
    roomNumber: "Online",
    building: "🌐 Virtual Lab (Google Meet)",
    days: "Friday & Saturday",
    hours: "8:00 PM - 10:00 PM",
    assignedGroupId: "squad_all",
    assignedGroupName: "All Levels (Online Mashup)",
    coachName: "Eng. Ahmed Maher & Team Coaches",
    capacity: 100,
    isOnline: true,
    meetingUrl: "https://meet.google.com/icpc-aswan-live",
    meetingPlatform: "Google Meet",
    notes: "Weekly Online Problem Solving & Mashup Contest Discussion.",
    createdAt: "2026-10-01T10:00:00Z",
  },
  {
    id: "room_102",
    name: "Room 102 (Lab B)",
    roomNumber: "102",
    building: "AASTMT Aswan - Engineering Wing",
    days: "Mon & Wed",
    hours: "4:00 PM - 6:00 PM",
    assignedGroupId: "squad_acc",
    assignedGroupName: "Level 0.5 (Accelerated)",
    coachName: "Eng. Omar Taha & Amr Aswan",
    capacity: 35,
    isOnline: false,
    notes: "STL Sets, Maps, Frequency Counting, Prefix Sums & Number Theory.",
    createdAt: "2026-10-01T10:00:00Z",
  },
  {
    id: "room_201",
    name: "Room 201 (Lab C)",
    roomNumber: "201",
    building: "AASTMT Aswan - Main Hall Floor 2",
    days: "Sun & Thu",
    hours: "5:30 PM - 7:30 PM",
    assignedGroupId: "squad_int",
    assignedGroupName: "Intermediate (Level 1)",
    coachName: "Eng. Sarah Nabil & Ziad El-Sayed",
    capacity: 35,
    isOnline: false,
    notes: "Binary Search on Answer, Monotonicity, Two Pointers & Graph BFS/DFS.",
    createdAt: "2026-10-01T10:00:00Z",
  },
];

const ROOMS_STORAGE_KEY = "icpc_aswan_training_rooms";

export function getStoredTrainingRooms(): TrainingRoomRecord[] {
  if (typeof window === "undefined") return DEFAULT_TRAINING_ROOMS;
  try {
    const raw = localStorage.getItem(ROOMS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(DEFAULT_TRAINING_ROOMS));
      return DEFAULT_TRAINING_ROOMS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_TRAINING_ROOMS;
  } catch {
    return DEFAULT_TRAINING_ROOMS;
  }
}

export function saveStoredTrainingRooms(rooms: TrainingRoomRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(rooms));
    window.dispatchEvent(new Event("aswan_rooms_changed"));
  } catch (err) {
    console.error("Failed to save rooms:", err);
  }
}

export function addStoredTrainingRoom(
  room: Omit<TrainingRoomRecord, "id" | "createdAt">
): TrainingRoomRecord {
  const current = getStoredTrainingRooms();
  const newRoom: TrainingRoomRecord = {
    ...room,
    id: `room_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [...current, newRoom];
  saveStoredTrainingRooms(updated);
  saveTrainingRoomRealtime({
    id: newRoom.id,
    name: newRoom.name,
    roomNumber: newRoom.roomNumber,
    building: newRoom.building,
    days: newRoom.days,
    hours: newRoom.hours,
    assignedGroupId: newRoom.assignedGroupId,
    assignedGroupName: newRoom.assignedGroupName,
    coachName: newRoom.coachName,
    capacity: newRoom.capacity,
    notes: newRoom.notes,
    isOnline: newRoom.isOnline,
    meetingUrl: newRoom.meetingUrl,
    meetingPlatform: newRoom.meetingPlatform,
    createdAt: newRoom.createdAt,
  }).catch(() => {});
  return newRoom;
}

export function updateStoredTrainingRoom(
  id: string,
  updates: Partial<TrainingRoomRecord>
): void {
  const current = getStoredTrainingRooms();
  const updated = current.map((r) => (r.id === id ? { ...r, ...updates } : r));
  saveStoredTrainingRooms(updated);
  const target = updated.find((r) => r.id === id);
  if (target) {
    saveTrainingRoomRealtime({
      id: target.id,
      name: target.name,
      roomNumber: target.roomNumber,
      building: target.building,
      days: target.days,
      hours: target.hours,
      assignedGroupId: target.assignedGroupId,
      assignedGroupName: target.assignedGroupName,
      coachName: target.coachName,
      capacity: target.capacity,
      notes: target.notes,
      isOnline: target.isOnline,
      meetingUrl: target.meetingUrl,
      meetingPlatform: target.meetingPlatform,
      createdAt: target.createdAt,
    }).catch(() => {});
  }
}

export function deleteStoredTrainingRoom(id: string): void {
  const current = getStoredTrainingRooms();
  const updated = current.filter((r) => r.id !== id);
  saveStoredTrainingRooms(updated);
  deleteTrainingRoomRealtime(id).catch(() => {});
}

export function useRealtimeTrainingRooms() {
  const [rooms, setRooms] = useState<TrainingRoomRecord[]>(getStoredTrainingRooms);
  const [isSyncing, setIsSyncing] = useState(true);

  useEffect(() => {
    const unsub = subscribeTrainingRooms(
      (live) => {
        if (live && live.length > 0) {
          const mapped: TrainingRoomRecord[] = live.map((r) => ({
            id: r.id,
            name: r.name,
            roomNumber: r.roomNumber || r.name.split(" ")[1] || "Lab",
            building: r.building || "AASTMT Aswan Campus",
            days: r.days || "Sun & Tue",
            hours: r.hours || "4:00 PM - 6:00 PM",
            assignedGroupId: r.assignedGroupId || "squad",
            assignedGroupName: r.assignedGroupName || "All Levels",
            coachName: r.coachName || "Coach",
            capacity: r.capacity || 30,
            notes: r.notes,
            isOnline: r.isOnline,
            meetingUrl: r.meetingUrl,
            meetingPlatform: r.meetingPlatform,
            createdAt: r.createdAt || new Date().toISOString(),
          }));
          setRooms(mapped);
          try {
            localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(mapped));
          } catch {}
        }
        setIsSyncing(false);
      },
      () => setIsSyncing(false)
    );

    const handleLocal = () => setRooms(getStoredTrainingRooms());
    window.addEventListener("aswan_rooms_changed", handleLocal);

    return () => {
      unsub();
      window.removeEventListener("aswan_rooms_changed", handleLocal);
    };
  }, []);

  return { rooms, isSyncing };
}

