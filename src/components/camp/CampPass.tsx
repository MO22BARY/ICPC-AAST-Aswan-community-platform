// src/components/camp/CampPass.tsx
// The pieces a camp pass is made of: the ticket, the climb printed on it and the clock.
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** A ticket with a stub. `wide` puts the stub at the side once there is room for it. */
export function PassFrame({
  children,
  stub,
  wide,
  label,
  className,
}: {
  children: ReactNode;
  stub: ReactNode;
  wide?: boolean;
  label: string;
  className?: string;
}) {
  return (
    <section
      aria-label={label}
      className={cn("camp camp-pass flex flex-col text-camp-ink", wide && "camp-wide sm:flex-row", className)}
    >
      <div className="camp-sheet flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg bg-camp-face">{children}</div>
      <div
        className={cn(
          "camp-stub flex shrink-0 flex-col justify-center rounded-lg border-t-2 border-dashed border-camp-line/70 bg-camp-stub px-5 py-4",
          wide && "sm:w-56 sm:border-l-2 sm:border-t-0"
        )}
      >
        {stub}
      </div>
    </section>
  );
}

/** The four stages of joining, each a peak higher than the one before. */
export const STAGES = ["Handle", "Request", "Review", "Camp"] as const;

type Point = readonly [x: number, y: number];
const RIDGE: Point[] = [[0, 94], [10, 68], [19, 80], [36, 46], [45, 62], [63, 28], [71, 44], [88, 10], [100, 38]];
const PEAKS = [1, 3, 5, 7];
const FAR = "0,74 14,52 27,66 48,30 58,50 77,18 90,44 100,28 100,100 0,100";

const draw = (points: Point[]) => points.map((p) => p.join(",")).join(" ");
const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Snow on a peak, with a ragged lower edge. */
function snowCap(at: number): string {
  const [before, peak, after] = [RIDGE[at - 1], RIDGE[at], RIDGE[at + 1]];
  const left = between(peak, before, 0.34);
  const right = between(peak, after, 0.4);
  const low = Math.max(left[1], right[1]);
  return draw([
    peak,
    right,
    [peak[0] + (right[0] - peak[0]) * 0.45, low - 5],
    [peak[0], low + 3],
    [peak[0] + (left[0] - peak[0]) * 0.5, low - 6],
    left,
  ]);
}

/** Where somebody stands: `stage` is the peak they are climbing now, 4 when they are at the top. */
export function CampRoute({ stage, className }: { stage: number; className?: string }) {
  // The trail is drawn from the foot of the mountain when the pass appears.
  const [climbed, setClimbed] = useState(0);
  const reached = Math.min(stage, STAGES.length - 1);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setClimbed(RIDGE[PEAKS[reached]][0]));
    return () => cancelAnimationFrame(frame);
  }, [reached]);

  return (
    <div className={cn("relative", className)}>
      <div className="relative h-16">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <polygon points={FAR} className="fill-camp-far" />
          <polygon points={`${draw(RIDGE)} 100,100 0,100`} className="fill-camp-near" />
          {PEAKS.map((at) => (
            <polygon key={at} points={snowCap(at)} className="fill-camp-snow" />
          ))}
        </svg>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible transition-[clip-path] duration-1000 ease-out motion-reduce:transition-none"
          style={{ clipPath: `inset(-12px ${100 - climbed}% -12px 0)` }}
          aria-hidden="true"
        >
          <polyline
            points={draw(RIDGE)}
            fill="none"
            strokeWidth={3}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-camp-main"
          />
        </svg>
        <ol aria-label="Steps to join">
          {STAGES.map((name, i) => {
            const [x, y] = RIDGE[PEAKS[i]];
            const done = i < stage;
            const here = i === stage;
            return (
              <li key={name} aria-current={here ? "step" : undefined}>
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute flex h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 transition-colors duration-500",
                    done ? "border-camp-main bg-camp-main text-camp-face" : "bg-camp-face",
                    here && "camp-here border-camp-main",
                    !done && !here && "border-camp-line"
                  )}
                  style={{ left: `${x}%`, top: `${y}%` }}
                >
                  {done && <Check className="h-2.5 w-2.5" strokeWidth={4} />}
                  {here && <span className="h-1.5 w-1.5 rounded-full bg-camp-main" />}
                </span>
                <span
                  className={cn(
                    "absolute top-full -translate-x-1/2 pt-1 text-[11px] leading-4",
                    here ? "font-bold text-camp-main" : done ? "font-semibold text-camp-ink" : "text-camp-soft"
                  )}
                  style={{ left: `${x}%` }}
                >
                  {name}
                  {done && <span className="sr-only"> (done)</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="h-7" />
    </div>
  );
}

/** Days, hours and minutes left. A digit that changes drops into place. */
export function CampClock({ ms, label }: { ms: number; label: string }) {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  const parts = [
    ["days", Math.floor(minutes / 1440)],
    ["hours", Math.floor(minutes / 60) % 24],
    ["min", minutes % 60],
  ] as const;
  return (
    <div>
      <p className="text-xs font-semibold text-camp-soft">{label}</p>
      <dl className="mt-1.5 flex gap-4">
        {parts.map(([unit, value]) => (
          <div key={unit} className="flex flex-col-reverse">
            <dt className="text-[11px] text-camp-soft">{unit}</dt>
            <dd
              key={value}
              className="font-mono text-2xl font-bold leading-none tabular-nums animate-in fade-in slide-in-from-top-2 duration-300 motion-reduce:animate-none"
            >
              {String(value).padStart(2, "0")}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The level, as large as a gate number. */
export function PassLevel({ level, note }: { level: number; note?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div>
        <p className="text-xs font-semibold text-camp-soft">Level</p>
        <p className="font-mono text-5xl font-extrabold leading-none tracking-tight">{level}</p>
      </div>
      {note}
    </div>
  );
}

/** A name, a handle or a university as the ticket prints it. An empty one keeps its line. */
export function PassField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-camp-soft">{label}</dt>
      <dd
        dir="auto"
        className={cn(
          "min-h-[1.35rem] truncate border-b text-[13px] font-bold leading-[1.3rem] transition-colors duration-300",
          value ? "border-transparent" : "border-dashed border-camp-line",
          mono && "font-mono"
        )}
      >
        {value}
      </dd>
    </div>
  );
}
