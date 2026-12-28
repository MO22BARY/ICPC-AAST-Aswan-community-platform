// src/lib/attendance-records.ts
/** One name on an attendance list. Without `present` it was listed but not touched. */
export interface AttendanceRecordInput {
  userId: string;
  present?: boolean;
}

/**
 * What a save sends. Two staff members can have the same list open, so only the names changed
 * here carry an answer: the rest keep whatever the other one has saved meanwhile.
 */
export function attendanceRecords(
  userIds: string[],
  isPresent: (userId: string) => boolean,
  wasPresent: (userId: string) => boolean
): AttendanceRecordInput[] {
  return userIds.map((userId) => {
    const present = isPresent(userId);
    return present === wasPresent(userId) ? { userId } : { userId, present };
  });
}
