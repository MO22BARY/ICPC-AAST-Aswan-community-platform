import * as z from "zod";
import { isHttpUrl } from "@/lib/safe-url";

// No invented fallbacks here: a default like `roomNumber: "101"` or
// `coachName: "ICPC Coach"` would be written to the database as if the admin
// had typed it. Every field a room is labelled with must come from the form.
export const roomSchema = z.object({
  name: z.string().trim().min(2).max(100),
  roomNumber: z.string().trim().min(1).max(60),
  building: z.string().trim().min(2).max(120),
  days: z.string().trim().min(2).max(100),
  hours: z.string().trim().min(2).max(100),
  assignedGroupId: z.string().min(1).max(100),
  assignedGroupName: z.string().trim().min(1).max(100),
  coachName: z.string().trim().min(2).max(100),
  notes: z.string().max(1000).optional(),
  isOnline: z.boolean().optional(),
  meetingUrl: z.string().max(500).refine(isHttpUrl, "Use a full http(s) link.").nullish(),
  meetingPlatform: z.string().max(60).nullish(),
});
