#!/usr/bin/env python3
"""Renders public/audio/champions-anthem.mp3 — the platform's own Champions League fanfare.

Original melody and arrangement. The rising string arpeggios nod to Handel's
"Zadok the Priest" (1727, public domain); nothing is taken from UEFA's anthem.

  pip install numpy && pip install --no-deps tinysoundfont
  python scripts/audio/render-champions-anthem.py MuseScore_General.sf3 out.wav
  sox out.wav wet.wav gain -6 reverb 72 40 100 100 18 0
  ffmpeg -i wet.wav -af "volume=<peak to -1 dB>,alimiter=limit=0.85,afade=t=out:st=22.8:d=2.2" \
         -t 25 -b:a 160k public/audio/champions-anthem.mp3

SoundFont: MuseScore_General (MIT) — Frank Wen, Michael Cowgill, S. Christian Collins.

The choir enters on bar 3 = 4.8 s, which is CHOIR_AT in ChampionsIntro.tsx.
"""
import sys
import wave

import numpy as np
import tinysoundfont

SR = 44100
BEAT = 0.6  # 100 bpm
BAR = 4 * BEAT
N = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def p(name):
    return 12 * (int(name[-1]) + 1) + N[name[:-1]]


# (beats, bass, chord tones for the arpeggio, [alto, tenor, choir bass])
HARMONY = [
    (4, "D2", ["D3", "F#3", "A3", "D4"], None),
    (2, "D2", ["D3", "G3", "B3", "D4"], None),
    (2, "A1", ["E3", "A3", "C#4", "E4"], None),
    (4, "D2", ["D3", "F#3", "A3", "D4"], ["A4", "F#4", "D3"]),
    (4, "B1", ["D3", "F#3", "B3", "D4"], ["B4", "F#4", "B2"]),
    (4, "G1", ["D3", "G3", "B3", "D4"], ["B4", "G4", "G2"]),
    (2, "E2", ["E3", "G3", "B3", "E4"], ["B4", "G4", "E3"]),
    (2, "A1", ["E3", "A3", "C#4", "E4"], ["A4", "E4", "A2"]),
    (2, "F#2", ["D3", "F#3", "A3", "D4"], ["A4", "F#4", "F#2"]),
    (2, "G2", ["D3", "G3", "B3", "D4"], ["B4", "G4", "G2"]),
    (4, "A1", ["E3", "A3", "C#4", "E4"], ["C#5", "E4", "A2"]),
    (6, "D2", ["D3", "F#3", "A3", "D4"], ["A4", "F#4", "D3"]),
]
# Soprano, from bar 3: (beats, note)
MELODY = [
    (2, "D5"), (1, "F#5"), (1, "A5"),
    (3, "F#5"), (1, "D5"),
    (2, "G5"), (1, "F#5"), (1, "G5"),
    (2, "E5"), (2, "C#5"),
    (2, "D5"), (2, "G5"),
    (3, "E5"), (1, "A5"),
    (6, "F#5"),
]
STR, SLOW, CHOIR, BRASS, TRUMPET, TIMP, BASS, HARP, DRUM = 0, 1, 2, 3, 4, 5, 6, 7, 9
VIOLIN, PIZZ = 8, 10
PROGRAMS = {STR: 48, SLOW: 49, CHOIR: 52, BRASS: 61, TRUMPET: 56, TIMP: 47, BASS: 43, HARP: 46, VIOLIN: 40, PIZZ: 45}

events = []


def note(ch, key, start, dur, vel):
    events.append((start, 1, ch, key, vel))
    events.append((start + dur, 0, ch, key, 0))


t = 0.0
for beats, bass, tones, voices in HARMONY:
    dur = beats * BEAT
    # A crescendo from near-silence into the choir, then steady power.
    level = 0.64 + 0.2 * min(1, t / (2 * BAR)) + 0.16 * max(0, (t - 2 * BAR) / (6 * BAR))
    level = min(1.0, level)
    last = beats == 6
    note(BASS, p(bass) + 12, t, dur * 0.98, int(100 * level))
    note(SLOW, p(bass) + 12, t, dur * 0.98, int(90 * level))
    if not last:
        run = [p(x) for x in tones] + [p(tones[0]) + 12] + [p(x) for x in tones[::-1][:3]]
        for i in range(beats * 4):
            k = run[i % len(run)] + 12
            swell = level * (0.85 + 0.15 * (i / (beats * 4)))
            at, short = t + i * BEAT / 4, BEAT / 4
            # The section patch swells too slowly for sixteenths: solo violin, harp and
            # pizzicato carry the run, and the section holds the chord underneath.
            note(VIOLIN, k, at, short * 1.05, int(96 * swell))
            note(HARP, k, at, short * 2, int(120 * swell))
            note(PIZZ, k - 12, at, short * 1.5, int(110 * swell))
        for x in tones:
            note(STR, p(x) + 12, t, dur * 0.99, int(127 * level))
    else:
        for x in tones:
            note(STR, p(x) + 12, t, dur, 124)
            note(TRUMPET, p(x) + 12, t, dur * 0.97, 104)
        for i, x in enumerate(tones + tones + tones):
            note(HARP, p(x) + 12 * (i // 4), t + i * 0.06, 1.6, 80)
    if voices:
        for x in voices:
            note(CHOIR, p(x), t, dur * 0.99, int(112 * level))
            note(BRASS, p(x) - 12 if p(x) > 62 else p(x), t, dur * 0.96, 120 if last else int(50 + 60 * level))
        note(TIMP, p(bass) + (12 if p(bass) < 36 else 0), t, 1.2, 96)
    t += dur
END = t

t = 2 * BAR
for beats, name in MELODY:
    d = beats * BEAT
    power = min(1, 0.8 + 0.2 * (t - 2 * BAR) / (5 * BAR))
    note(CHOIR, p(name), t, d * 0.99, int(124 * power))
    note(CHOIR, p(name) - 12, t, d * 0.99, int(104 * power))
    # Trumpets join for the second half, so the theme grows.
    if t >= 5 * BAR - 0.01:
        note(TRUMPET, p(name), t, d * 0.95, 88)
    note(SLOW, p(name), t, d * 0.99, 92)
    t += d

# Timpani roll + cymbal swell into the choir entry and into the last chord.
for hit in (2 * BAR, END - 6 * BEAT):
    for i in range(20):
        note(TIMP, p("A2"), hit - 1.2 + i * 0.06, 0.1, 30 + i * 4)
    note(DRUM, 49, hit, 3.0, 112)
    note(TIMP, p("D3") - 12, hit, 2.0, 120)

synth = tinysoundfont.Synth(samplerate=SR, gain=-8)
sf = synth.sfload(sys.argv[1])
for ch, prog in PROGRAMS.items():
    synth.program_select(ch, sf, 0, prog)
synth.program_select(DRUM, sf, 128, 48)
for ch, pan in {STR: 40, SLOW: 88, BRASS: 84, TRUMPET: 50, HARP: 30, BASS: 80, VIOLIN: 44, PIZZ: 90}.items():
    synth.control_change(ch, 10, pan)
for ch, vol in {STR: 127, SLOW: 127, CHOIR: 127, BRASS: 46, TRUMPET: 50, TIMP: 92, BASS: 127, HARP: 100, DRUM: 60, VIOLIN: 62, PIZZ: 100}.items():
    synth.control_change(ch, 7, vol)

chunks, pos = [], 0
for when, on, ch, key, vel in sorted(events, key=lambda e: (round(e[0], 5), e[1])):
    target = int(when * SR)
    if target > pos:
        chunks.append(np.frombuffer(bytes(synth.generate(target - pos)), dtype=np.float32))
        pos = target
    if on:
        synth.noteon(ch, key, min(127, vel))
    else:
        synth.noteoff(ch, key)
chunks.append(np.frombuffer(bytes(synth.generate(int(2.5 * SR))), dtype=np.float32))
mix = np.concatenate(chunks)
peak = float(np.abs(mix).max())
mix = mix / peak * 0.8
with wave.open(sys.argv[2], "wb") as f:
    f.setnchannels(2)
    f.setsampwidth(2)
    f.setframerate(SR)
    f.writeframes((mix * 32767).astype("<i2").tobytes())
print(f"music ends {END:.2f}s, file {len(mix) / 2 / SR:.2f}s, raw peak {peak:.2f}")
