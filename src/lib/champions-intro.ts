// src/lib/champions-intro.ts
// Browser-side state shared by the CHAMPIONS LEAGUE tab and its opening: one audio
// element, the visitor's sound choice, and whether the tab has just been pressed.

const SOUND_KEY = "champions-sound";
const SEEN_KEY = "champions-intro-seen";
export const INTRO_EVENT = "champions-intro";

let anthem: HTMLAudioElement | null = null;
let requested = false;
let fadeTimer: number | undefined;

// ---- The host's own track, kept in this browser only (IndexedDB) ----
const OUR_ANTHEM = "/audio/champions-anthem.mp3";
let source = OUR_ANTHEM;
let ownName: string | null = null;

function withTracks<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("champions", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("tracks");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("tracks", mode);
      const request = work(tx.objectStore("tracks"));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

function switchTrack(file: File | null) {
  if (source !== OUR_ANTHEM) URL.revokeObjectURL(source);
  source = file ? URL.createObjectURL(file) : OUR_ANTHEM;
  ownName = file?.name ?? null;
  if (anthem) anthem.src = source;
}

let restored: Promise<void> | undefined;
/** Reads the kept track once; without storage our own anthem plays. */
function restoreTrack(): Promise<void> {
  restored ??= (async () => {
    try {
      const file = await withTracks<unknown>("readonly", (store) => store.get("anthem"));
      if (file instanceof File) switchTrack(file);
    } catch {
      // Our own anthem it is.
    }
  })();
  return restored;
}

export async function ownAnthemName(): Promise<string | null> {
  await restoreTrack();
  return ownName;
}

export async function setOwnAnthem(file: File | null): Promise<void> {
  await restoreTrack();
  await withTracks<unknown>("readwrite", (store) => (file ? store.put(file, "anthem") : store.delete("anthem")) as IDBRequest<unknown>);
  switchTrack(file);
}

function getAnthem(): HTMLAudioElement {
  if (!anthem) {
    anthem = new Audio(source);
    anthem.preload = "auto";
    anthem.muted = !isSoundOn();
  }
  return anthem;
}

/** Storage can throw in a locked-down browser; the opening still has to run. */
function read(store: "localStorage" | "sessionStorage", key: string): string | null {
  try {
    return window[store].getItem(key);
  } catch {
    return null;
  }
}
function write(store: "localStorage" | "sessionStorage", key: string, value: string) {
  try {
    window[store].setItem(key, value);
  } catch {
    // Not remembered, nothing else depends on it.
  }
}

export function isSoundOn(): boolean {
  return read("localStorage", SOUND_KEY) !== "off";
}

export function setSoundOn(on: boolean) {
  write("localStorage", SOUND_KEY, on ? "on" : "off");
  if (anthem) anthem.muted = !on;
}

/**
 * Called inside the tab's click handler. Safari only lets a page start sound that was
 * touched during the gesture itself, so the element is started and paused right here.
 */
export function requestIntro() {
  requested = true;
  const audio = getAnthem();
  audio.play().catch(() => undefined);
  audio.pause();
  window.dispatchEvent(new Event(INTRO_EVENT));
}

export function isIntroRequested(): boolean {
  return requested;
}

export function hasSeenIntro(): boolean {
  return read("sessionStorage", SEEN_KEY) === "1";
}

export function markIntroSeen() {
  requested = false;
  write("sessionStorage", SEEN_KEY, "1");
}

const CELEBRATED_KEY = "champions-celebrated";

/** The lift plays by itself once per edition on each browser. */
export function hasCelebrated(editionId: string): boolean {
  return read("localStorage", CELEBRATED_KEY) === editionId;
}

export function markCelebrated(editionId: string) {
  write("localStorage", CELEBRATED_KEY, editionId);
}

let latestPlay = 0;

/**
 * Plays from `at` seconds into our own anthem; the host's track always starts at its top.
 * Rejects with NotAllowedError when the browser wants a click first.
 */
export async function playAnthem(at = 0): Promise<void> {
  const play = ++latestPlay;
  await restoreTrack();
  if (play !== latestPlay) return; // Stopped while the track was being read.
  window.clearInterval(fadeTimer);
  const audio = getAnthem();
  audio.muted = !isSoundOn();
  audio.volume = 1;
  audio.currentTime = ownName ? 0 : at;
  return audio.play();
}

export function stopAnthem(fadeMs = 600) {
  latestPlay++;
  const audio = anthem;
  if (!audio || audio.paused) return;
  window.clearInterval(fadeTimer);
  const step = 50 / fadeMs;
  fadeTimer = window.setInterval(() => {
    if (audio.volume > step) {
      audio.volume -= step;
    } else {
      window.clearInterval(fadeTimer);
      audio.pause();
      audio.volume = 1;
    }
  }, 50);
}
