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
import { MasterDailyPuzzle } from "./master-plan-data";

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

export function subscribeSquads(
  onUpdate: (squads: RealtimeSquad[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, SQUADS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate([]);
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

export function subscribeSheets(
  onUpdate: (sheets: RealtimeSheet[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, SHEETS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate([]);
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
    (snapshot) => {
      if (!snapshot.exists()) {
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

export function subscribeAnnouncements(
  onUpdate: (announcements: RealtimeAnnouncement[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, ANNOUNCEMENTS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate([]);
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

export function subscribeTrainingRooms(
  onUpdate: (rooms: RealtimeTrainingRoom[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, ROOMS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate([]);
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
