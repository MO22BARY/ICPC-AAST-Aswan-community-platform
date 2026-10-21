// src/lib/roles.ts
// One place that decides who is staff. Safe to import from client components:
// roles are compared as strings, so no Prisma runtime value is pulled in.

const ATTENDANCE_STAFF = ["ADMIN", "OPERATION"];

/** Admins and operations staff may take attendance for trainees. */
export function canTakeAttendance(role?: string | null): boolean {
  return !!role && ATTENDANCE_STAFF.includes(role);
}

export function roleLabel(role?: string | null): string {
  if (role === "ADMIN") return "Admin";
  if (role === "OPERATION") return "Operation";
  return "Trainee";
}
