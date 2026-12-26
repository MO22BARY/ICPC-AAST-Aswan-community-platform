// Writes public/audio/root-cup-theme.mp3: an original piece for the Root Cup, made from
// plain oscillators so nobody else has a claim on it. Needs ffmpeg.
//   node scripts/make-root-cup-theme.mjs
// 120 bpm, a bar is 2 s. The tree reaches its root at 6 s and the finale lands at 22 s;
// intro-scene.ts carries the same two numbers.
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RATE = 44100;
const LENGTH = 35;
const left = new Float32Array(RATE * LENGTH);
const right = new Float32Array(RATE * LENGTH);
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function add(at, seconds, pan, sample) {
  const start = Math.round(at * RATE);
  const [l, r] = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
  for (let i = 0; i < seconds * RATE && start + i < left.length; i++) {
    const v = sample(i / RATE);
    left[start + i] += v * l;
    right[start + i] += v * r;
  }
}
const TAU = Math.PI * 2;
/** A small bell: one leaf lighting up. */
const pluck = (at, midi, gain, pan = 0) => {
  const f = hz(midi);
  for (const [delay, level] of [[0, 1], [0.375, 0.32], [0.75, 0.12]]) {
    add(at + delay, 0.9, delay ? -pan : pan, (t) =>
      gain * level * Math.min(1, t * 400) * Math.exp(-t * 6) *
      (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2 * t) * Math.exp(-t * 9) + 0.12 * Math.sin(TAU * f * 5.01 * t) * Math.exp(-t * 22)));
  }
};
/** Warm chords: a few detuned saws with the top rolled off by leaving out high harmonics. */
const pad = (at, seconds, notes, gain, attack = 0.3) => {
  notes.forEach((midi, n) => {
    for (const cents of [-6, 5]) {
      const f = hz(midi) * 2 ** (cents / 1200);
      const bright = Math.min(9, Math.floor(5200 / f));
      add(at, seconds + 0.6, (n % 2 ? 0.5 : -0.5) * Math.sign(cents), (t) => {
        const env = Math.min(1, t / attack) * Math.min(1, Math.max(0, (seconds + 0.6 - t) / 0.6));
        let v = 0;
        for (let h = 1; h <= bright; h++) v += Math.sin(TAU * f * h * t) / h ** 1.35;
        return gain * env * v;
      });
    }
  });
};
const lead = (at, seconds, midi, gain) => {
  const f = hz(midi);
  add(at, seconds + 0.25, 0, (t) => {
    const env = Math.min(1, t / 0.03) * (t < seconds ? 1 - 0.25 * (t / seconds) : 0.75 * Math.max(0, 1 - (t - seconds) / 0.25));
    const phase = TAU * f * t + 0.012 * f * 0.02 * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 2);
    let v = 0;
    for (let h = 1; h <= 7; h++) v += Math.sin(phase * h) / h ** (h % 2 ? 1.1 : 1.6);
    return gain * env * v;
  });
};
const bass = (at, seconds, midi, gain) =>
  add(at, seconds, 0, (t) => {
    const f = hz(midi);
    return gain * Math.min(1, t * 120) * Math.exp(-t * 2.2) * (Math.sin(TAU * f * t) + 0.45 * Math.sin(TAU * f * 2 * t) + 0.2 * Math.sin(TAU * f * 3 * t));
  });
const kick = (at, gain) =>
  add(at, 0.45, 0, (t) => gain * Math.exp(-t * 9) * Math.sin(TAU * (46 * t + 5.5 * (1 - Math.exp(-t * 28)))));
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const noise = (at, seconds, gain, shape, pan = 0) => {
  let last = 0;
  add(at, seconds, pan, (t) => {
    const n = rand();
    const high = n - last;
    last = n;
    return gain * high * shape(t);
  });
};
const snare = (at, gain) => {
  noise(at, 0.22, gain, (t) => Math.exp(-t * 20));
  add(at, 0.15, 0, (t) => gain * 0.8 * Math.exp(-t * 26) * Math.sin(TAU * 190 * t));
};
const crash = (at, gain) => noise(at, 2.6, gain, (t) => Math.exp(-t * 1.9), 0.2);

const G = [55, 62, 67, 71], D = [50, 62, 66, 69], Em = [52, 64, 67, 71], C = [48, 60, 64, 67], Am = [45, 60, 64, 69];

// 0-6 s: leaves light up one by one, twice as many each bar, climbing.
[[Em, 4], [C, 8], [D, 16]].forEach(([chord, count], bar) => {
  pad(bar * 2, 2, chord, 0.012 + bar * 0.006, 0.6);
  bass(bar * 2, 2, chord[0] - 12, 0.16 + bar * 0.05);
  for (let i = 0; i < count; i++) {
    const tone = chord[1 + (i % 3)] + 12 * (1 + Math.floor((i / count) * 2));
    pluck(bar * 2 + (i * 2) / count, tone, 0.12, i % 2 ? 0.6 : -0.6);
  }
});
noise(3.6, 2.4, 0.1, (t) => (t / 2.4) ** 3);
for (let i = 0; i < 8; i++) snare(5 + i / 8, 0.03 + i * 0.012);

/** One bar of the full band. */
const band = (at, chord, power = 1) => {
  pad(at, 2, chord, 0.024 * power, 0.04);
  for (let i = 0; i < 8; i++) {
    bass(at + i / 4, 0.3, chord[0] - (i % 4 === 3 ? 0 : 12), 0.24 * power);
    pluck(at + i / 4, chord[1 + [0, 1, 2, 1, 0, 2, 1, 2][i]] + 12, 0.055 * power, i % 2 ? 0.5 : -0.5);
    noise(at + i / 4, 0.05, 0.05 * power, (t) => Math.exp(-t * 90), 0.3);
  }
  for (const beat of [0, 1, 2, 3]) kick(at + beat / 2, 0.5 * power);
  for (const beat of [1, 3]) snare(at + beat / 2, 0.15 * power);
};
const tune = (at, notes, gain) => {
  let t = at;
  for (const [midi, beats] of notes) {
    if (midi) lead(t, beats / 2 - 0.04, midi, gain);
    t += beats / 2;
  }
};
// The climb: every phrase steps up from where the last one stopped.
const climb = [[67, 1], [71, 0.5], [74, 1.5], [71, 1], [69, 1], [74, 0.5], [78, 2.5], [76, 1], [79, 0.5], [76, 1.5], [71, 1], [72, 1.5], [76, 0.5], [79, 2]];
crash(6, 0.16);
[G, D, Em, C].forEach((chord, i) => band(6 + i * 2, chord));
tune(6, climb, 0.075);

// 14-22 s: lower, then the long rise.
[Am, Em, C, D].forEach((chord, i) => band(14 + i * 2, chord, 0.62 + i * 0.1));
tune(14, [[72, 1.5], [71, 0.5], [69, 2], [71, 1.5], [69, 0.5], [67, 2], [67, 1], [72, 1], [76, 2], [74, 1], [78, 1], [81, 2]], 0.06);
noise(19, 3, 0.12, (t) => (t / 3) ** 3);
for (let i = 0; i < 16; i++) snare(20 + i / 8, 0.03 + i * 0.008);

// 22 s: the root.
crash(22, 0.22);
crash(26, 0.14);
[G, D, C, G].forEach((chord, i) => band(22 + i * 2, chord, 1.1));
tune(22, climb.slice(0, 7).concat([[79, 1], [83, 1], [79, 2], [78, 1], [79, 3]]), 0.085);
tune(22, climb.slice(0, 7).concat([[79, 1], [83, 1], [79, 2], [78, 1], [79, 3]]).map(([n, b]) => [n - 12, b]), 0.05);
crash(30, 0.2);
kick(30, 0.6);
pad(30, 3.2, [43, 55, 62, 67, 71, 74, 79], 0.024, 0.02);
bass(30, 3, 31, 0.4);
[67, 71, 74, 79, 83, 86, 91].forEach((n, i) => pluck(30 + i * 0.125, n, 0.1, i % 2 ? 0.5 : -0.5));

const pcm = Buffer.alloc(left.length * 4);
for (let i = 0; i < left.length; i++) {
  const end = Math.min(1, (left.length - i) / RATE);
  pcm.writeInt16LE(Math.round(Math.tanh(left[i] * 1.15) * end * 31000), i * 4);
  pcm.writeInt16LE(Math.round(Math.tanh(right[i] * 1.15) * end * 31000), i * 4 + 2);
}
const raw = join(tmpdir(), `root-cup-${process.pid}.pcm`);
writeFileSync(raw, pcm);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(RATE), "-ac", "2", "-i", raw, "-b:a", "128k", "-metadata", "title=Root Cup theme", "public/audio/root-cup-theme.mp3"]);
rmSync(raw);
