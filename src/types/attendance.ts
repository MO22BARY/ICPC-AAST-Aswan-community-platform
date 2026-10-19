// src/types/attendance.ts
export interface AttendanceTrainee {
  id: string;
  name: string;
  email: string;
  cfHandle?: string | null;
  group: string;
}

export interface TraineeAttendanceStatus {
  present: boolean;
  activeInSession: boolean;
}
