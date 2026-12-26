// Cuts public/audio/a-legend-will-rise.mp3 out of a recording. Needs ffmpeg.
//   node scripts/make-root-cup-theme.mjs <the downloaded recording>
// Browsers keep audio for a week: another piece needs another file name to be heard at once.
//
// The recording is "A Legend Will Rise" by CodeManu, given to the public domain (CC0):
//   https://opengameart.org/content/a-legend-will-rise-orchestral
// The pictures follow two moments: the tree reaches its root at 4.8 s and the cup is lifted
// at 17.6 s (intro-scene.ts carries the same numbers). So one great entry of the piece is
// laid on each, and the first seconds are its own opening chord played backwards.
import { execFileSync } from "node:child_process";

const SOURCE = process.argv[2];
if (!SOURCE) throw new Error("Give the path of the recording.");
/** Seconds into the recording of the two entries. */
const FIRST_ENTRY = 0.04;
const SECOND_ENTRY = 21.1;

const RATE = 44100;
const LENGTH = 35;
const ROOT_AT = 4.8;
const FINALE_AT = 17.6;
/** Where the first part hands over to the second, and how long that takes. */
const JOIN_AT = FINALE_AT - 2.9;
const JOIN = 0.4;

const raw = execFileSync("ffmpeg", ["-v", "error", "-i", SOURCE, "-ac", "2", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 1 << 29 });
const piece = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const heard = (seconds, side) => piece[Math.round(seconds * RATE) * 2 + side] ?? 0;
const between = (v) => Math.min(1, Math.max(0, v));

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
/** Drum hits under the swell, closer and closer: [seconds, strength]. */
const HEART = [[0, 0.3], [0.3, 0.18], [1.2, 0.36], [1.5, 0.22], [2.4, 0.42], [2.7, 0.26], [3.2, 0.44], [3.6, 0.48], [3.9, 0.5], [4.2, 0.54], [4.4, 0.58]];
const drum = (t) => HEART.reduce((sum, [at, gain]) => {
  const s = t - at;
  return s < 0 || s > 0.7 ? sum : sum + gain * Math.exp(-s * 7) * Math.sin(Math.PI * 2 * (50 * s + 4 * (1 - Math.exp(-s * 26))));
}, 0);

/** How loud the piece is over its first bars; everything added keeps below it. */
let level = 0;
for (let i = 0; i < RATE * 4; i++) level += heard(FIRST_ENTRY + i / RATE, 0) ** 2 / (RATE * 4);
level = Math.sqrt(level);

const out = new Float32Array(RATE * LENGTH * 2);
const soft = [0, 0];
let last = 0;
for (let i = 0; i < RATE * LENGTH; i++) {
  const t = i / RATE;
  const noise = rand();
  const air = noise - last;
  last = noise;
  for (const side of [0, 1]) {
    let v = 0;
    if (t < ROOT_AT - 0.008) {
      // A swell that opens up towards the entry, then a breath of silence.
      const near = t / ROOT_AT;
      soft[side] += (heard(FIRST_ENTRY + ROOT_AT - t, side) - soft[side]) * (0.02 + 0.5 * near ** 3);
      v = between((ROOT_AT - 0.06 - t) * 25) * (soft[side] * 0.7 * near ** 1.6 + air * level * 0.35 * near ** 4 + drum(t) * level * 1.5);
    } else if (t < JOIN_AT + JOIN) {
      v = heard(FIRST_ENTRY + t - ROOT_AT, side) * Math.cos((between((t - JOIN_AT) / JOIN) * Math.PI) / 2);
    }
    if (t >= JOIN_AT) v += heard(SECOND_ENTRY + t - FINALE_AT, side) * Math.sin((between((t - JOIN_AT) / JOIN) * Math.PI) / 2);
    out[i * 2 + side] = v * between((LENGTH - t) / 2.5) * (0.19 / level);
  }
}
execFileSync(
  "ffmpeg",
  ["-y", "-v", "error", "-f", "f32le", "-ar", String(RATE), "-ac", "2", "-i", "-", "-af", "alimiter=limit=0.84:level=disabled", "-b:a", "128k", "-metadata", "title=Root Cup theme", "public/audio/a-legend-will-rise.mp3"],
  { input: Buffer.from(out.buffer) }
);
