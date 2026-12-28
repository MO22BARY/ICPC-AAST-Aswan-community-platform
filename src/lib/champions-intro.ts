// src/lib/champions-intro.ts
// Browser-side state shared by the CHAMPIONS LEAGUE tab and its opening: one audio
// element, the visitor's sound choice, and whether the tab has just been pressed.

const SOUND_KEY = "champions-sound";
const SEEN_KEY = "champions-intro-seen";
export const INTRO_EVENT = "champions-intro";

// Handel's "Zadok the Priest" (1727), played by St Matthew's Concert Choir and Orchestra under
// Damien Giromella: https://archive.org/details/QueenElizabethIIDiamondJubileeCoronationConcert
// CC BY 3.0, so the Rules page names them. The file is 91.89 s to 127.49 s of it, with the strings
// raised a little. The well-known football anthem is a protected recording: it cannot be used here.
let theme: HTMLAudioElement | null = null;
let requested = false;
let fadeTimer: number | undefined;

function getTheme(): HTMLAudioElement {
  if (!theme) {
    theme = new Audio("/audio/zadok-the-priest.mp3");
    theme.preload = "auto";
    theme.muted = !isSoundOn();
  }
  return theme;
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
  if (theme) theme.muted = !on;
}

/**
 * Called inside the tab's click handler. Safari only lets a page start sound that was
 * touched during the gesture itself, so the element is started and paused right here.
 */
export function requestIntro() {
  requested = true;
  const audio = getTheme();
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

/** Plays from `at` seconds in. Rejects with NotAllowedError when the browser wants a click first. */
export function playTheme(at = 0): Promise<void> {
  window.clearInterval(fadeTimer);
  const audio = getTheme();
  audio.muted = !isSoundOn();
  audio.volume = 1;
  audio.currentTime = at;
  return audio.play();
}

export function stopTheme(fadeMs = 600) {
  const audio = theme;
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
