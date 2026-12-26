// src/types/attendance.ts
export interface AttendanceTrainee {
  id: string;
  name: string;
  /** Empty when no Codeforces account is linked. */
  cfHandle: string;
  group: string;
}
