// src/lib/camp.ts
// The rules of camp registration: when it is open, what a request must say, and who may ask
// for Level 2. No database here, so the form and the server hold a request to the same rules.
import { z } from "zod";
import { isCalendarDate, labDayRangeUtc } from "@/lib/server-time";
import { isAuthorableLevel, LEVEL_1, LEVEL_2, type SquadLevel } from "@/lib/squad-level";
import { fullNameField } from "@/lib/validations/auth";

/** The link staff share and the bell follows: it opens the form itself. */
export const CAMP_REGISTER_PATH = "/?camp=register";

export const STUDY_YEARS = ["School", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Graduate"] as const;

/** "0101" from "٠١٠١": what an Arabic keyboard types, as a phone number is read. */
export const latinDigits = (typed: string): string =>
  typed.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

/**
 * "+201012345678" from the many ways a number is typed: spaces, dashes, Arabic digits, 0020 or
 * the local 010 form. null when it cannot be a mobile number.
 */
export function whatsappNumber(typed: string): string | null {
  const digits = latinDigits(typed)
    .replace(/[\s().\-\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/^00/, "+");
  if (/^01[0125]\d{8}$/.test(digits)) return `+2${digits}`;
  if (/^201[0125]\d{8}$/.test(digits)) return `+${digits}`;
  // An Egyptian number with a digit missing must not pass as a foreign one.
  if (digits.startsWith("+20")) return /^\+201[0125]\d{8}$/.test(digits) ? digits : null;
  return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

const levelField = z.number().refine(isAuthorableLevel, "Pick a level.");

export const campRequestSchema = z.object({
  name: fullNameField.refine((name) => name.split(/\s+/).length >= 3, "Write your first, middle and last name."),
  university: z.string().trim().min(2, "Write your university.").max(80, "Keep it under 80 characters."),
  studyYear: z.enum(STUDY_YEARS, { errorMap: () => ({ message: "Pick your year." }) }),
  whatsapp: z.string().transform((typed, ctx) => {
    const number = whatsappNumber(typed);
    if (number) return number;
    ctx.addIssue({ code: "custom", message: "Write a full number, such as 01012345678." });
    return z.NEVER;
  }),
  level: levelField,
});

const isWhatsappLink = (value: string) => {
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === "https:" && (hostname === "whatsapp.com" || hostname.endsWith(".whatsapp.com"));
  } catch {
    return false;
  }
};

const chatLink = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === "" || isWhatsappLink(value), "Paste a WhatsApp link, such as https://chat.whatsapp.com/...");

export const campSettingsSchema = z
  .object({
    open: z.boolean(),
    /** The last day, in Cairo, somebody can register. */
    closesOn: z.string().refine(isCalendarDate, "Pick a real date.").nullable(),
    /** The chat only accepted members see, one for each level. Empty when there is none yet. */
    chats: z.object({ level1: chatLink, level2: chatLink }),
    /** Problems solved on the group's own sheets that open Level 2. */
    level2: z.object({
      fromLevel1: z.number().int().min(0).max(1000),
      fromLevel2: z.number().int().min(0).max(1000),
    }),
    /** When registration last opened. The server writes it, whatever the form sends. */
    openedAt: z.string().datetime().optional(),
  })
  .refine((settings) => !settings.open || settings.closesOn !== null, {
    message: "Pick the last day before you open registration.",
    path: ["closesOn"],
  });

export type CampSettings = z.infer<typeof campSettingsSchema>;

export const NEW_CAMP_SETTINGS: CampSettings = {
  open: false,
  closesOn: null,
  chats: { level1: "", level2: "" },
  level2: { fromLevel1: 40, fromLevel2: 5 },
};

/** null when nothing is saved or it cannot be read, which means registration never opened. */
export function parseCampSettings(value: string | null | undefined): CampSettings | null {
  if (!value) return null;
  try {
    return campSettingsSchema.safeParse(JSON.parse(value)).data ?? null;
  } catch {
    return null;
  }
}

export const chatFor = (settings: CampSettings | null, level: number | null): string | null =>
  (level === LEVEL_1 ? settings?.chats.level1 : level === LEVEL_2 ? settings?.chats.level2 : null) || null;

/** The midnight that ends the last day. */
export const closingTime = (closesOn: string): Date => labDayRangeUtc(closesOn).end;

export function isCampOpen(settings: CampSettings | null, now: Date = new Date()): boolean {
  return !!settings?.open && settings.closesOn !== null && now < closingTime(settings.closesOn);
}

/** The same settings with the moment they opened registration, which a later edit does not move. */
export function withOpening(next: CampSettings, before: CampSettings | null, now: Date = new Date()): CampSettings {
  if (!isCampOpen(next, now)) return { ...next, openedAt: undefined };
  return { ...next, openedAt: (isCampOpen(before, now) && before?.openedAt) || now.toISOString() };
}

const SOON_DAYS = 3;

export interface CampReminder {
  stage: "open" | "soon" | "last";
  /** Another stage, or another last day, is news again to whoever dismissed the one before. */
  id: string;
  closesOn: string;
  since: Date;
}

/**
 * What the bell tells a member who still has to send a request: that registration opened, that
 * it closes in a few days, and that today is the last day. Only the latest of the three.
 */
export function campReminder(
  settings: CampSettings | null,
  request: CampStatusName | null,
  now: Date = new Date()
): CampReminder | null {
  if (!isCampOpen(settings, now) || request === "PENDING" || request === "ACCEPTED") return null;
  const closesOn = settings!.closesOn!;
  const lastDay = labDayRangeUtc(closesOn).start;
  const soon = new Date(+lastDay - (SOON_DAYS - 1) * 86_400_000);
  const opened = settings!.openedAt ? new Date(settings!.openedAt) : null;
  const at = (stage: CampReminder["stage"], start: Date): CampReminder => ({
    stage,
    id: `${stage}-${closesOn}`,
    closesOn,
    since: opened && opened > start ? opened : start,
  });

  if (now >= lastDay) return at("last", lastDay);
  if (now >= soon) return at("soon", soon);
  // Somebody rejected already knows it is open.
  return opened && request === null ? at("open", opened) : null;
}

/** Problems solved on the sheets of each level. */
export type SolvedByLevel = Record<SquadLevel, number>;

export interface Level2Check {
  /** The level they train at now; null for somebody new here, whom a reviewer decides on. */
  from: SquadLevel | null;
  solved: number;
  needed: number;
  /** null when there is nothing to measure. */
  met: boolean | null;
}

export function checkLevel2(
  from: SquadLevel | null,
  solved: SolvedByLevel,
  rules: CampSettings["level2"]
): Level2Check {
  if (from === null) return { from, solved: 0, needed: 0, met: null };
  const needed = from === LEVEL_2 ? rules.fromLevel2 : rules.fromLevel1;
  return { from, solved: solved[from], needed, met: solved[from] >= needed };
}

/** What a member's own page and button are drawn from. */
export interface MyCamp {
  state: "none" | "pending" | "rejected" | "accepted";
  name: string;
  handle: string | null;
  handleVerified: boolean;
  level2: Level2Check;
  request: { university: string; studyYear: string; whatsapp: string; level: number } | null;
  rejectReason: string | null;
  /** Set only once accepted. */
  group: { name: string; level: number; chatUrl: string | null } | null;
}

export interface CampAnswer {
  phase: "open" | "closed" | null;
  closesAt: string | null;
  startsOn: string | null;
  /** null for a guest. */
  me: MyCamp | null;
}

export type CampStatusName = "PENDING" | "ACCEPTED" | "REJECTED";

/** One request as a reviewer reads it. */
export interface CampRequestRow {
  id: string;
  status: CampStatusName;
  username: string;
  name: string;
  handle: string | null;
  handleVerified: boolean;
  avatar: string | null;
  rating: number | null;
  /** The group they are in now. */
  group: string | null;
  /** Set while that group is one of the camp's. */
  campLevel: number | null;
  university: string;
  studyYear: string;
  whatsapp: string | null;
  level: number;
  /** null once accepted: they already left the sheets it counts. */
  level2: Level2Check | null;
  rejectReason: string | null;
  sentAt: string;
  reviewedBy: string | null;
}

/** A member who trains here and has not asked to join the camp. */
export interface CampMissingRow {
  username: string;
  name: string;
  handle: string | null;
  handleVerified: boolean;
  group: string | null;
}

/** Accepting this one needs no second look: Level 1, or a Level 2 they earned. */
export const isReady = (row: CampRequestRow): boolean =>
  row.status === "PENDING" && row.handleVerified && (row.level === LEVEL_1 || row.level2?.met === true);
