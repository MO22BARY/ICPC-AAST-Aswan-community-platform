// Writes public/audio/root-cup-theme.mp3: an original piece for the Root Cup, made from
// plain oscillators so nobody else has a claim on it. Needs ffmpeg.
//   node scripts/make-root-cup-theme.mjs
// D minor at 150 bpm: a bar is 1.6 s and a sixteenth 0.1 s. The tree reaches its root at
// 4.8 s and the finale lands at 17.6 s; intro-scene.ts carries the same two numbers.
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RATE = 44100;
const LENGTH = 35;
const BEAT = 0.4;
const BAR = 1.6;
const ROOT_AT = 3 * BAR;
const BUILD_AT = ROOT_AT + 4 * BAR;
const FINALE_AT = BUILD_AT + 4 * BAR;
const LAST_AT = FINALE_AT + 8 * BAR;

const bus = () => [new Float32Array(RATE * LENGTH), new Float32Array(RATE * LENGTH)];
const dry = bus();
/** What the hall hears. */
const send = bus();

function add(at, seconds, pan, hall, sample) {
  const start = Math.round(at * RATE);
  const l = Math.cos(((pan + 1) * Math.PI) / 4);
  const r = Math.sin(((pan + 1) * Math.PI) / 4);
  const count = Math.min(Math.round(seconds * RATE), dry[0].length - start);
  for (let i = 0; i < count; i++) {
    const v = sample(i / RATE);
    dry[0][start + i] += v * l;
    dry[1][start + i] += v * r;
    send[0][start + i] += v * l * hall;
    send[1][start + i] += v * r * hall;
  }
}

const TAU = Math.PI * 2;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
/** One cycle of a saw with this many harmonics; `slope` above 1 is darker. */
const TABLE = 2048;
const tables = new Map();
const saw = (harmonics, slope) => {
  const key = `${harmonics}/${slope}`;
  if (!tables.has(key)) {
    const wave = new Float32Array(TABLE);
    for (let h = 1; h <= harmonics; h++)
      for (let i = 0; i < TABLE; i++) wave[i] += Math.sin((TAU * h * i) / TABLE) / h ** slope;
    tables.set(key, wave);
  }
  return tables.get(key);
};
const osc = (f, top, slope) => {
  const wave = saw(Math.max(1, Math.min(24, Math.floor(top / f))), slope);
  return (t) => wave[Math.floor(((t * f) % 1) * TABLE)];
};
const cents = (f, c) => f * 2 ** (c / 1200);

// ---- The orchestra ----

/** A small bell: one leaf lighting up. */
const leaf = (at, midi, gain, pan) => {
  const f = hz(midi);
  add(at, 1.1, pan, 0.6, (t) =>
    gain * Math.min(1, t * 400) * Math.exp(-t * 6) *
    (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2 * t) * Math.exp(-t * 9) + 0.12 * Math.sin(TAU * f * 5.01 * t) * Math.exp(-t * 22)));
};
/** A section holding a chord. */
const strings = (at, seconds, notes, gain, attack = 0.08) => {
  notes.forEach((midi, n) => {
    for (const [c, side] of [[-8, -1], [7, 1]]) {
      const tone = osc(cents(hz(midi), c + n), 5200, 1.25);
      add(at, seconds + 0.4, side * 0.6, 0.45, (t) =>
        gain * Math.min(1, t / attack) * Math.min(1, Math.max(0, (seconds + 0.4 - t) / 0.4)) * tone(t));
    }
  });
};
/** A short, hard bow stroke. */
const stroke = (at, midi, gain, pan) => {
  const a = osc(cents(hz(midi), -7), 7000, 1.05);
  const b = osc(cents(hz(midi), 7), 7000, 1.05);
  add(at, 0.17, pan, 0.3, (t) => gain * Math.min(1, t * 250) * Math.exp(-t * 15) * (a(t) + b(t)));
};
/** Brass opens up after the attack: the bright wave fades in over the dark one. */
const brass = (at, seconds, midi, gain, pan = 0, hall = 0.4) => {
  const f = hz(midi);
  const voices = [-5, 0, 6].map((c) => [osc(cents(f, c), 1500, 1.3), osc(cents(f, c), 6500, 0.95)]);
  add(at, seconds + 0.18, pan, hall, (t) => {
    const env = Math.min(1, t / 0.025) * (t < seconds ? 0.78 + 0.22 * Math.exp(-t * 7) : 0.78 * Math.max(0, 1 - (t - seconds) / 0.18));
    const open = 0.25 + 0.6 * Math.min(1, t / 0.07) * Math.exp(-t * 0.9);
    const late = t + 0.00035 * Math.sin(TAU * 5.4 * t) * Math.min(1, t * 1.6);
    let v = 0;
    for (const [dark, bright] of voices) v += dark(late) * (1 - open) + bright(late) * open;
    return (gain * env * v) / 2;
  });
};
const sub = (at, seconds, midi, gain) => {
  const f = hz(midi);
  add(at, seconds, 0, 0.05, (t) => gain * Math.min(1, t * 90) * Math.min(1, (seconds - t) * 12) * (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2 * t)));
};
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
/** Big drums: the skin drops in pitch, the stick clicks, and the hall answers. */
const taiko = (at, gain, pitch = 52, pan = 0) => {
  let low = 0;
  add(at, 0.75, pan, 0.75, (t) => {
    low += (rand() - low) * 0.16;
    return gain * (Math.exp(-t * 6.5) * Math.sin(TAU * (pitch * t + pitch * 0.075 * (1 - Math.exp(-t * 26)))) + 1.5 * Math.exp(-t * 38) * low);
  });
};
const hiss = (at, seconds, gain, shape, pan = 0, hall = 0.3) => {
  let last = 0;
  add(at, seconds, pan, hall, (t) => {
    const n = rand();
    const v = n - last;
    last = n;
    return gain * v * shape(t);
  });
};
const snare = (at, gain) => {
  hiss(at, 0.24, gain, (t) => Math.exp(-t * 18), 0, 0.6);
  add(at, 0.16, 0, 0.5, (t) => gain * Math.exp(-t * 24) * Math.sin(TAU * 185 * t));
};
const crash = (at, gain) => hiss(at, 3, gain, (t) => Math.exp(-t * 1.6), 0.25, 0.5);
/** Everything at once, on the big arrivals. */
const impact = (at, gain) => {
  crash(at, 0.22 * gain);
  for (const pan of [-0.5, 0, 0.5]) taiko(at, 0.4 * gain, 44 + pan * 6, pan);
  add(at, 2.2, 0, 0.3, (t) => 0.42 * gain * Math.exp(-t * 1.7) * Math.sin(TAU * (31 * t + 5 * (1 - Math.exp(-t * 7)))));
};

// ---- The score ----

// Every chord: its bass, then three notes in the middle.
const Dm = [38, 62, 65, 69], Bb = [34, 62, 65, 70], F = [41, 60, 65, 69], C = [36, 60, 64, 67];
const Gm = [43, 62, 67, 70], A = [33, 61, 64, 69], D = [38, 62, 66, 69];

const GALLOP = [0, 3, 6, 8, 11, 14];
function band(at, chord, power, { drums = true, high = false } = {}) {
  const [root, ...mid] = chord;
  strings(at, BAR, [...mid, mid[0] + 12], 0.021 * power);
  sub(at, BAR, root, 0.17 * power);
  for (let i = 0; i < 16; i++) {
    const accent = GALLOP.includes(i);
    const note = mid[[0, 1, 2, 1][i % 4]] + (high ? 12 : 0);
    stroke(at + i / 10, note, (accent ? 0.075 : 0.042) * power, i % 2 ? 0.45 : -0.45);
    stroke(at + i / 10, root + 12, (accent ? 0.085 : 0.03) * power, 0);
    if (!drums) continue;
    if (accent) taiko(at + i / 10, (i ? 0.33 : 0.48) * power, 50);
    else taiko(at + i / 10, 0.1 * power, 92, i % 2 ? 0.6 : -0.6);
  }
  // Low brass hits with the gallop.
  for (const [i, long] of [[0, 0.26], [6, 0.16], [8, 0.26], [14, 0.16]]) {
    brass(at + i / 10, long, root + 12, 0.05 * power, -0.25);
    brass(at + i / 10, long, root + 19, 0.036 * power, 0.25);
  }
  if (drums) for (const beat of [1, 3]) snare(at + beat * BEAT, 0.14 * power);
}
/** Horns: the tune, with the octave under it and, when asked, a third voice. */
function tune(at, notes, gain, { low = true, harmony } = {}) {
  let t = at;
  notes.forEach(([midi, beats], i) => {
    const long = beats * BEAT - 0.04;
    brass(t, long, midi, gain, 0.12, 0.55);
    if (low) brass(t, long, midi - 12, gain * 0.8, -0.12, 0.5);
    if (harmony?.[i]) brass(t, long, harmony[i], gain * 0.55, 0.4, 0.5);
    t += beats * BEAT;
  });
}

// The leaves: twice as many each bar, over a heartbeat.
sub(0, ROOT_AT - 0.12, 38, 0.06);
[[Dm, 4], [Bb, 8], [A, 16]].forEach(([chord, count], bar) => {
  const at = bar * BAR;
  strings(at, bar === 2 ? BAR - 0.45 : BAR - 0.2, chord.slice(1), 0.012 + bar * 0.009, 0.4);
  for (let i = 0; i < count; i++) {
    const place = (i * BAR) / count;
    if (at + place > ROOT_AT - 0.2) break;
    leaf(at + place, chord[1 + (i % 3)] + 12 * (1 + Math.floor((i / count) * 2)), 0.12, i % 2 ? 0.6 : -0.6);
    if (bar) stroke(at + place, chord[1 + (i % 3)] - 12, 0.03 + 0.03 * bar, 0);
  }
  taiko(at, 0.16 + bar * 0.11, 46);
  taiko(at + 0.3, 0.09 + bar * 0.08, 46);
});
for (let i = 0; i < 14; i++) taiko(2 * BAR + i / 10, 0.09 + i * 0.021, 60 + i * 2.5, i % 2 ? 0.5 : -0.5);
hiss(1.8, ROOT_AT - 0.1 - 1.8, 0.13, (t) => (t / 2.9) ** 3);
// One breath of silence, and then the root.

const climb = [[69, 1.5], [74, 0.5], [77, 2], [76, 1], [74, 1], [70, 2], [69, 1.5], [72, 0.5], [77, 1], [81, 1], [79, 3], [76, 1]];
const under = [65, 69, 74, 70, 70, 65, 65, 69, 72, 77, 76, 72];
impact(ROOT_AT, 1);
[Dm, Bb, F, C].forEach((chord, i) => band(ROOT_AT + i * BAR, chord, 1));
tune(ROOT_AT, climb, 0.062);

// The drums thin out, and the strings climb.
[Gm, Dm, Bb, A].forEach((chord, i) => band(BUILD_AT + i * BAR, chord, 0.6 + i * 0.1, { drums: i > 1, high: i > 1 }));
for (const i of [0, 1]) for (const step of [0, 6, 12]) taiko(BUILD_AT + i * BAR + step / 10, 0.34, 48);
tune(BUILD_AT, [[70, 1], [74, 1], [79, 2], [77, 1], [76, 1], [74, 2], [74, 1], [77, 1], [82, 2], [81, 1], [79, 1], [76, 1], [73, 0.7]], 0.052);
for (let i = 0; i < 15; i++) snare(FINALE_AT - BAR + i / 10, 0.03 + i * 0.011);
hiss(FINALE_AT - 3, 2.92, 0.15, (t) => (t / 2.92) ** 3);

// The finale: the same climb with everybody in, then up into the major.
impact(FINALE_AT, 1.15);
[Dm, Bb, F, C, Bb, C, D, D].forEach((chord, i) => band(FINALE_AT + i * BAR, chord, 1.12, { high: true }));
tune(FINALE_AT, climb, 0.066, { harmony: under });
crash(FINALE_AT + 4 * BAR, 0.2);
tune(FINALE_AT + 4 * BAR, [[74, 1], [77, 1], [82, 2], [79, 1], [76, 1], [84, 2], [81, 1.5], [78, 0.5], [86, 6]], 0.07, { harmony: [70, 74, 77, 76, 72, 79, 78, 74, 81] });
crash(FINALE_AT + 6 * BAR, 0.2);
for (let i = 0; i < 15; i++) taiko(LAST_AT - BAR + i / 10, 0.1 + i * 0.014, 70, i % 2 ? 0.6 : -0.6);
impact(LAST_AT, 1.3);
strings(LAST_AT, 2.6, [50, 57, 62, 66, 69, 74, 78, 81], 0.024, 0.01);
for (const [midi, pan] of [[38, 0], [45, -0.3], [50, 0.3], [57, -0.2], [62, 0.2], [66, 0.4], [69, -0.4], [74, 0]]) brass(LAST_AT, 2.3, midi, 0.045, pan, 0.6);
[74, 78, 81, 86, 90, 93, 98].forEach((n, i) => leaf(LAST_AT + 0.4 + i * 0.1, n, 0.09, i % 2 ? 0.6 : -0.6));

// ---- The hall ----

function hall(input, spread) {
  const out = new Float32Array(input.length);
  for (const [ms, back] of [[37.1, 0.83], [41.9, 0.82], [46.3, 0.81], [53.7, 0.79], [61.1, 0.77], [68.3, 0.75]]) {
    const line = new Float32Array(Math.round(((ms + spread) * RATE) / 1000));
    let soft = 0;
    for (let i = 0, k = 0; i < input.length; i++, k = (k + 1) % line.length) {
      const heard = line[k];
      soft += (heard - soft) * 0.45;
      line[k] = input[i] + soft * back;
      out[i] += heard / 6;
    }
  }
  for (const ms of [5.3, 12.7]) {
    const line = new Float32Array(Math.round(((ms + spread / 3) * RATE) / 1000));
    for (let i = 0, k = 0; i < out.length; i++, k = (k + 1) % line.length) {
      const heard = line[k];
      const v = out[i] + heard * 0.6;
      line[k] = v;
      out[i] = heard - v * 0.6;
    }
  }
  return out;
}
const wet = [hall(send[0], 0), hall(send[1], 1.9)];
const pcm = Buffer.alloc(dry[0].length * 4);
for (let i = 0; i < dry[0].length; i++) {
  const end = Math.min(1, (dry[0].length - i) / RATE / 1.5);
  for (const side of [0, 1]) {
    const v = Math.tanh((dry[side][i] + 0.62 * wet[side][i]) * 1.2) * end;
    pcm.writeInt16LE(Math.round(v * 29500), i * 4 + side * 2);
  }
}
const raw = join(tmpdir(), `root-cup-${process.pid}.pcm`);
writeFileSync(raw, pcm);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(RATE), "-ac", "2", "-i", raw, "-b:a", "128k", "-metadata", "title=Root Cup theme", "public/audio/root-cup-theme.mp3"]);
rmSync(raw);
