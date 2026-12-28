// src/lib/last-sync.ts
// What the latest Codeforces sync did, kept so the night's run can be read in the morning.
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const LAST_SYNC_KEY = "last_codeforces_sync";
/** "Sync Codeforces" walks the roster in batches. Batches this close together are one sync. */
const SAME_SYNC_MS = 2 * 60_000;
const FAILURES_KEPT = 50;

const lastSyncSchema = z.object({
  startedAt: z.string(),
  finishedAt: z.string(),
  /** Handles read. */
  done: z.number(),
  /** Handles the clock left for the next run. */
  left: z.number(),
  failures: z.array(z.object({ handle: z.string(), error: z.string() })),
});

export type LastSync = z.infer<typeof lastSyncSchema>;

export function parseLastSync(value: string | null | undefined): LastSync | null {
  if (!value) return null;
  try {
    return lastSyncSchema.safeParse(JSON.parse(value)).data ?? null;
  } catch {
    return null;
  }
}

export function joinSync(previous: LastSync | null, run: LastSync): LastSync {
  const sameSync =
    previous !== null && Date.parse(run.startedAt) - Date.parse(previous.finishedAt) < SAME_SYNC_MS;
  const failures = new Map(
    [...(sameSync ? previous.failures : []), ...run.failures].map((failure) => [failure.handle, failure.error])
  );
  return {
    startedAt: sameSync ? previous.startedAt : run.startedAt,
    finishedAt: run.finishedAt,
    done: run.done + (sameSync ? previous.done : 0),
    left: run.left,
    failures: [...failures].slice(0, FAILURES_KEPT).map(([handle, error]) => ({ handle, error })),
  };
}

export async function readLastSync(): Promise<LastSync | null> {
  const row = await prisma.platformSetting.findUnique({ where: { key: LAST_SYNC_KEY }, select: { value: true } });
  return parseLastSync(row?.value);
}

/** The sync itself is done by now, so a note that cannot be written does not fail it. */
export async function noteSync(run: LastSync): Promise<void> {
  try {
    const value = JSON.stringify(joinSync(await readLastSync(), run));
    await prisma.platformSetting.upsert({
      where: { key: LAST_SYNC_KEY },
      create: { key: LAST_SYNC_KEY, value },
      update: { value },
    });
  } catch (err) {
    console.warn("[LAST_SYNC_NOTE_WARN]", err);
  }
}
