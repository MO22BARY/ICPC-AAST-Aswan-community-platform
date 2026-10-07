// src/lib/rooms-store.ts
"use client";

export interface TrainingRoomRecord {
  id: string;
  name: string; // e.g. "Room 101 (Lab A)"
  roomNumber: string; // "101"
  building: string; // e.g. "Main Building - Floor 1"
  days: string; // e.g. "Sun & Tue"
  hours: string; // e.g. "4:00 PM - 6:00 PM"
  assignedGroupId: string; // Squad ID or name
  assignedGroupName: string; // e.g. "Beginners (Level 0)"
  coachName: string; // e.g. "Eng. Ahmed Maher"
  capacity: number; // e.g. 40
  notes?: string;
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
    notes: "C++ Syntax, Fast I/O, Basic Math & Problem Solving Fundamentals.",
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
  return newRoom;
}

export function updateStoredTrainingRoom(
  id: string,
  updates: Partial<TrainingRoomRecord>
): void {
  const current = getStoredTrainingRooms();
  const updated = current.map((r) => (r.id === id ? { ...r, ...updates } : r));
  saveStoredTrainingRooms(updated);
}

export function deleteStoredTrainingRoom(id: string): void {
  const current = getStoredTrainingRooms();
  const updated = current.filter((r) => r.id !== id);
  saveStoredTrainingRooms(updated);
}
