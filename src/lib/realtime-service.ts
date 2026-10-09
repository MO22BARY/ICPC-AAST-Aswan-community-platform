// src/lib/realtime-service.ts
"use client";

import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import { MasterDailyPuzzle, INITIAL_MASTER_PUZZLES } from "./master-plan-data";

export interface RealtimeSquad {
  id: string;
  name: string;
  description: string;
  level?: string;
  roomName?: string;
  sessionMode?: "PHYSICAL" | "ONLINE";
  meetingUrl?: string;
  meetingPlatform?: "GOOGLE_MEET" | "DISCORD" | "ZOOM" | "OTHER";
  memberCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface RealtimeSheet {
  id: string;
  title: string;
  description?: string;
  cfSheetUrl?: string;
  visibility: "GLOBAL" | "SQUAD";
  level?: number | null;
  squadId?: string | null;
  createdById?: string;
  tasksCount?: number;
  tasks?: Array<{
    id: string;
    title: string;
    problemUrl: string;
    rating?: number;
    platform?: string;
  }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface RealtimeAttendanceRecord {
  traineeId: string;
  present: boolean;
  activeInSession: boolean;
  updatedAt?: string;
}

export interface RealtimeAttendanceSession {
  id: string;
  sessionId: string;
  sessionTitle: string;
  groupId: string;
  date: string;
  statusMap: Record<string, { present: boolean; activeInSession: boolean }>;
  metrics?: {
    present: number;
    active: number;
    absent: number;
  };
  updatedAt?: string;
}

export interface RealtimeAnnouncement {
  id: string;
  title: string;
  content: string;
  priority: "NORMAL" | "URGENT";
  author: string;
  createdAt: string;
}

// ----------------------------------------------------
// 1. SQUADS / TRAINING GROUPS (Realtime Sync)
// ----------------------------------------------------
const SQUADS_COLLECTION = "squads";

const DEFAULT_SQUADS: RealtimeSquad[] = [
  {
    id: "sq_beginners",
    name: "Beginners (Level 0)",
    description: "Fundamental C++, fast I/O, and problem-solving basics. Room 101 (Lab A)",
    level: "Level 0",
    roomName: "Room 101 (Lab A)",
    sessionMode: "PHYSICAL",
    memberCount: 24,
    createdAt: new Date().toISOString(),
  },
  {
    id: "sq_accelerated",
    name: "Level 0.5 (Accelerated)",
    description: "STL sets, maps, frequency arrays, and number theory. Room 102 (Lab B)",
    level: "Level 0.5",
    roomName: "Room 102 (Lab B)",
    sessionMode: "PHYSICAL",
    memberCount: 18,
    createdAt: new Date().toISOString(),
  },
  {
    id: "sq_intermediate",
    name: "Intermediate (Level 1)",
    description: "Binary search on answer, two pointers, and BFS/DFS. Room 201 (Lab C)",
    level: "Level 1",
    roomName: "Room 201 (Lab C)",
    sessionMode: "PHYSICAL",
    memberCount: 15,
    createdAt: new Date().toISOString(),
  },
];

export function subscribeSquads(
  onUpdate: (squads: RealtimeSquad[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, SQUADS_COLLECTION);
  return onSnapshot(
    colRef,
    async (snapshot) => {
      if (snapshot.empty) {
        // Seed initial default squads to Firestore
        try {
          for (const sq of DEFAULT_SQUADS) {
            await setDoc(doc(db, SQUADS_COLLECTION, sq.id), sq);
          }
        } catch {
          // Ignore seeding failure if client lacks permission
        }
        onUpdate(DEFAULT_SQUADS);
        return;
      }
      const list: RealtimeSquad[] = [];
      snapshot.forEach((d) => {
        list.push({ id: d.id, ...(d.data() as Omit<RealtimeSquad, "id">) });
      });
      onUpdate(list);
    },
    (err) => {
      console.error("Firestore onSnapshot error for squads:", err);
      onError?.(err);
      handleFirestoreError(err, OperationType.GET, SQUADS_COLLECTION);
    }
  );
}

export async function saveSquadRealtime(squad: RealtimeSquad): Promise<void> {
  const path = `${SQUADS_COLLECTION}/${squad.id}`;
  try {
    await setDoc(
      doc(db, SQUADS_COLLECTION, squad.id),
      {
        ...squad,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSquadRealtime(squadId: string): Promise<void> {
  const path = `${SQUADS_COLLECTION}/${squadId}`;
  try {
    await deleteDoc(doc(db, SQUADS_COLLECTION, squadId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ----------------------------------------------------
// 2. SHEETS (Realtime Sync)
// ----------------------------------------------------
const SHEETS_COLLECTION = "sheets";

const DEFAULT_SHEETS: RealtimeSheet[] = [
  {
    id: "sh_global_1",
    title: "Level 1: Beginner Foundations",
    description: "Core problem-solving fundamentals every trainee must complete.",
    cfSheetUrl: "https://codeforces.com/group/MWSDmqGsZm/contest/219158",
    visibility: "GLOBAL",
    level: 1,
    squadId: null,
    createdById: "usr_admin",
    tasksCount: 26,
    createdAt: new Date().toISOString(),
  },
  {
    id: "sh_squad_1",
    title: "Graph Theory Bootcamp",
    description: "Targeted sheet for the squad's identified graph theory weakness.",
    cfSheetUrl: "https://codeforces.com/problemset?tags=graphs",
    visibility: "SQUAD",
    level: null,
    squadId: "sq_intermediate",
    createdById: "usr_admin",
    tasksCount: 15,
    createdAt: new Date().toISOString(),
  },
];

export function subscribeSheets(
  onUpdate: (sheets: RealtimeSheet[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, SHEETS_COLLECTION);
  return onSnapshot(
    colRef,
    async (snapshot) => {
      if (snapshot.empty) {
        // Seed default sheets
        try {
          for (const sh of DEFAULT_SHEETS) {
            await setDoc(doc(db, SHEETS_COLLECTION, sh.id), sh);
          }
        } catch {
          // Ignore
        }
        onUpdate(DEFAULT_SHEETS);
        return;
      }
      const list: RealtimeSheet[] = [];
      snapshot.forEach((d) => {
        list.push({ id: d.id, ...(d.data() as Omit<RealtimeSheet, "id">) });
      });
      onUpdate(list);
    },
    (err) => {
      console.error("Firestore onSnapshot error for sheets:", err);
      onError?.(err);
      handleFirestoreError(err, OperationType.GET, SHEETS_COLLECTION);
    }
  );
}

export async function saveSheetRealtime(sheet: RealtimeSheet): Promise<void> {
  const path = `${SHEETS_COLLECTION}/${sheet.id}`;
  try {
    await setDoc(
      doc(db, SHEETS_COLLECTION, sheet.id),
      {
        ...sheet,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSheetRealtime(sheetId: string): Promise<void> {
  const path = `${SHEETS_COLLECTION}/${sheetId}`;
  try {
    await deleteDoc(doc(db, SHEETS_COLLECTION, sheetId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ----------------------------------------------------
// 3. DAILY CHALLENGE / PUZZLE (Realtime Sync)
// ----------------------------------------------------
const DAILY_CHALLENGES_COLLECTION = "daily_challenges";
const ACTIVE_CHALLENGE_DOC_ID = "active";

export function subscribeDailyChallenge(
  onUpdate: (challenge: MasterDailyPuzzle) => void,
  onError?: (err: any) => void
) {
  const docRef = doc(db, DAILY_CHALLENGES_COLLECTION, ACTIVE_CHALLENGE_DOC_ID);
  return onSnapshot(
    docRef,
    async (snapshot) => {
      if (!snapshot.exists()) {
        const defaultToday = INITIAL_MASTER_PUZZLES[0];
        try {
          await setDoc(docRef, {
            ...defaultToday,
            updatedAt: new Date().toISOString(),
          });
        } catch {
          // Ignore
        }
        onUpdate(defaultToday);
        return;
      }
      const data = snapshot.data() as MasterDailyPuzzle;
      onUpdate(data);
    },
    (err) => {
      console.error("Firestore onSnapshot error for daily challenge:", err);
      onError?.(err);
      handleFirestoreError(err, OperationType.GET, `${DAILY_CHALLENGES_COLLECTION}/${ACTIVE_CHALLENGE_DOC_ID}`);
    }
  );
}

export async function saveDailyChallengeRealtime(challenge: MasterDailyPuzzle): Promise<void> {
  const path = `${DAILY_CHALLENGES_COLLECTION}/${ACTIVE_CHALLENGE_DOC_ID}`;
  try {
    await setDoc(doc(db, DAILY_CHALLENGES_COLLECTION, ACTIVE_CHALLENGE_DOC_ID), {
      ...challenge,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ----------------------------------------------------
// 4. ATTENDANCE (Realtime Sync)
// ----------------------------------------------------
const ATTENDANCE_COLLECTION = "attendance";

export function subscribeAttendanceSession(
  sessionId: string,
  onUpdate: (session: RealtimeAttendanceSession | null) => void,
  onError?: (err: any) => void
) {
  const safeSessionId = sessionId || "today";
  const docRef = doc(db, ATTENDANCE_COLLECTION, safeSessionId);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate({ id: snapshot.id, ...(snapshot.data() as Omit<RealtimeAttendanceSession, "id">) });
    },
    (err) => {
      console.error("Firestore onSnapshot error for attendance:", err);
      onError?.(err);
      handleFirestoreError(err, OperationType.GET, `${ATTENDANCE_COLLECTION}/${safeSessionId}`);
    }
  );
}

export async function saveAttendanceRealtime(session: RealtimeAttendanceSession): Promise<void> {
  const path = `${ATTENDANCE_COLLECTION}/${session.id}`;
  try {
    await setDoc(
      doc(db, ATTENDANCE_COLLECTION, session.id),
      {
        ...session,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ----------------------------------------------------
// 5. ANNOUNCEMENTS (Realtime Sync)
// ----------------------------------------------------
const ANNOUNCEMENTS_COLLECTION = "announcements";

const DEFAULT_ANNOUNCEMENTS: RealtimeAnnouncement[] = [
  {
    id: "ann_1",
    title: "ECPC Qualifications Round 1 Registration Open",
    content: "Make sure all team members have completed their handle verification with token before Thursday midnight.",
    priority: "URGENT",
    author: "Head Coach",
    createdAt: new Date().toISOString(),
  },
  {
    id: "ann_2",
    title: "Weekly Practice Contest this Friday at 4:00 PM",
    content: "5 Div2 problems covering Two Pointers and Binary Search on Answer in Lab B & Online Discord.",
    priority: "NORMAL",
    author: "Technical Committee",
    createdAt: new Date().toISOString(),
  },
];

export function subscribeAnnouncements(
  onUpdate: (announcements: RealtimeAnnouncement[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, ANNOUNCEMENTS_COLLECTION);
  return onSnapshot(
    colRef,
    async (snapshot) => {
      if (snapshot.empty) {
        try {
          for (const ann of DEFAULT_ANNOUNCEMENTS) {
            await setDoc(doc(db, ANNOUNCEMENTS_COLLECTION, ann.id), ann);
          }
        } catch {
          // Ignore
        }
        onUpdate(DEFAULT_ANNOUNCEMENTS);
        return;
      }
      const list: RealtimeAnnouncement[] = [];
      snapshot.forEach((d) => {
        list.push({ id: d.id, ...(d.data() as Omit<RealtimeAnnouncement, "id">) });
      });
      onUpdate(list);
    },
    (err) => {
      console.error("Firestore onSnapshot error for announcements:", err);
      onError?.(err);
      handleFirestoreError(err, OperationType.GET, ANNOUNCEMENTS_COLLECTION);
    }
  );
}

export async function publishAnnouncementRealtime(announcement: RealtimeAnnouncement): Promise<void> {
  const path = `${ANNOUNCEMENTS_COLLECTION}/${announcement.id}`;
  try {
    await setDoc(doc(db, ANNOUNCEMENTS_COLLECTION, announcement.id), {
      ...announcement,
      createdAt: announcement.createdAt || new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteAnnouncementRealtime(id: string): Promise<void> {
  const path = `${ANNOUNCEMENTS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, ANNOUNCEMENTS_COLLECTION, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ----------------------------------------------------
// 6. TRAINING ROOMS & SESSIONS (Realtime Sync)
// ----------------------------------------------------
const ROOMS_COLLECTION = "training_rooms";

export interface RealtimeTrainingRoom {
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
  createdAt?: string;
  updatedAt?: string;
}

const DEFAULT_ROOMS: RealtimeTrainingRoom[] = [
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
    createdAt: new Date().toISOString(),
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
    createdAt: new Date().toISOString(),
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
    coachName: "Eng. Ziad El-Sayed",
    capacity: 35,
    isOnline: false,
    notes: "STL, Frequency Arrays, Number Theory & Sorting Techniques.",
    createdAt: new Date().toISOString(),
  },
  {
    id: "room_201",
    name: "Room 201 (Lab C)",
    roomNumber: "201",
    building: "AASTMT Aswan - Main Building",
    days: "Mon & Thu",
    hours: "6:00 PM - 8:30 PM",
    assignedGroupId: "squad_int",
    assignedGroupName: "Intermediate (Level 1)",
    coachName: "Eng. Sarah Nabil",
    capacity: 25,
    isOnline: false,
    notes: "Binary Search on Answer, Two Pointers, Graph Theory (BFS/DFS).",
    createdAt: new Date().toISOString(),
  },
];

export function subscribeTrainingRooms(
  onUpdate: (rooms: RealtimeTrainingRoom[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, ROOMS_COLLECTION);
  return onSnapshot(
    colRef,
    async (snapshot) => {
      if (snapshot.empty) {
        try {
          for (const room of DEFAULT_ROOMS) {
            await setDoc(doc(db, ROOMS_COLLECTION, room.id), room);
          }
        } catch {
          // Ignore
        }
        onUpdate(DEFAULT_ROOMS);
        return;
      }
      const list: RealtimeTrainingRoom[] = [];
      snapshot.forEach((d) => {
        list.push({ id: d.id, ...(d.data() as Omit<RealtimeTrainingRoom, "id">) });
      });
      onUpdate(list);
    },
    (err) => {
      console.error("Firestore onSnapshot error for training rooms:", err);
      onError?.(err);
      handleFirestoreError(err, OperationType.GET, ROOMS_COLLECTION);
    }
  );
}

export async function saveTrainingRoomRealtime(room: RealtimeTrainingRoom): Promise<void> {
  const path = `${ROOMS_COLLECTION}/${room.id}`;
  try {
    await setDoc(
      doc(db, ROOMS_COLLECTION, room.id),
      {
        ...room,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteTrainingRoomRealtime(roomId: string): Promise<void> {
  const path = `${ROOMS_COLLECTION}/${roomId}`;
  try {
    await deleteDoc(doc(db, ROOMS_COLLECTION, roomId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

