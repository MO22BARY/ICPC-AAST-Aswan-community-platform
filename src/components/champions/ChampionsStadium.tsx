// src/components/champions/ChampionsStadium.tsx
// The ground on a European night, seen from the pitch: floodlights round the roof, full
// stands and mown grass. Drawn once per size, never animated.
"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const noise = (n: number) => {
  const x = Math.sin(n * 91.7) * 47453.5453;
  return x - Math.floor(x);
};

function drawStadium(ctx: CanvasRenderingContext2D, w: number, h: number, centre: number) {
  const cx = w * centre;
  const reach = Math.max(cx, w - cx);
  // A tall phone screen would stretch the bowl; the height follows the width.
  const rise = Math.min(h, reach * 1.1);
  const horizon = h * 0.66;
  const bend = (x: number) => Math.pow(Math.abs(x - cx) / reach, 1.55);
  /** Row 0 is the roof, row 1 the touchline. */
  const row = (x: number, v: number) => {
    const top = horizon - rise * (0.15 + 0.44 * bend(x));
    const bottom = horizon + rise * (0.02 + 0.13 * bend(x));
    return top + (bottom - top) * v;
  };
  const edge = (v: number, back = false) => {
    for (let i = 0; i <= 48; i++) {
      const x = ((back ? 48 - i : i) / 48) * w;
      ctx.lineTo(x, row(x, v));
    }
  };
  const band = (from: number, to: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    edge(from);
    edge(to, true);
    ctx.fill();
  };
  const glow = (x: number, y: number, r: number, stops: [number, string][]) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([at, colour]) => g.addColorStop(at, colour));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#04103d");
  sky.addColorStop(0.55, "#0c3a94");
  sky.addColorStop(1, "#3f86e0");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Grass, mown in stripes that run to the far goal.
  const grass = ctx.createLinearGradient(0, horizon, 0, h);
  grass.addColorStop(0, "#3f9a3a");
  grass.addColorStop(0.45, "#226b2b");
  grass.addColorStop(1, "#06221c");
  ctx.fillStyle = grass;
  ctx.fillRect(0, horizon - 2, w, h - horizon + 2);
  ctx.fillStyle = "rgba(190, 255, 150, 0.1)";
  for (let i = -9; i < 9; i += 2) {
    ctx.beginPath();
    ctx.moveTo(cx + i * w * 0.022, horizon);
    ctx.lineTo(cx + (i + 1) * w * 0.022, horizon);
    ctx.lineTo(cx + (i + 1) * w * 0.2, h);
    ctx.lineTo(cx + i * w * 0.2, h);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = Math.max(1, w / 900);
  ctx.beginPath();
  ctx.ellipse(cx, horizon + (h - horizon) * 0.42, w * 0.24, (h - horizon) * 0.2, 0, 0, Math.PI * 2);
  ctx.stroke();

  band(0, 1, "#0a1440");
  // Every seat is taken; the near ones at the sides are the big ones.
  const seats = Math.min(9000, Math.round((w * h) / 90));
  for (let i = 0; i < seats; i++) {
    const x = noise(i) * w;
    const v = 0.05 + noise(i + 0.37) * 0.93;
    if ((v > 0.38 && v < 0.46) || (v > 0.7 && v < 0.76)) continue;
    const size = (0.7 + bend(x) * 1.7) * Math.max(0.8, reach / 800);
    const warm = noise(i + 0.71);
    ctx.fillStyle =
      warm > 0.9 ? "rgba(255,255,255,0.75)" : warm > 0.6 ? "rgba(205,190,220,0.5)" : "rgba(110,150,235,0.5)";
    ctx.fillRect(x, row(x, v), size, size * 1.3);
  }
  const boards = "#1f86ff";
  band(0.385, 0.4, boards);
  band(0.715, 0.727, boards);
  band(0.985, 1.01, "#58b4ff");
  band(0, 0.03, "#020823");

  ctx.globalCompositeOperation = "lighter";
  glow(cx, horizon - rise * 0.05, rise * 0.75, [
    [0, "rgba(120, 180, 255, 0.5)"],
    [1, "rgba(60, 110, 255, 0)"],
  ]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      // Spots under the upper tier, each with its beam.
      const x = cx + side * reach * (0.12 + i * 0.085);
      const y = row(x, 0.4);
      const size = rise * (0.012 + bend(x) * 0.03);
      const beam = ctx.createLinearGradient(x, y, x + side * size, y + size * 6);
      beam.addColorStop(0, "rgba(170, 210, 255, 0.55)");
      beam.addColorStop(1, "rgba(90, 140, 255, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - size * 0.9 + side * size, y + size * 6);
      ctx.lineTo(x + size * 0.9 + side * size, y + size * 6);
      ctx.fill();
      glow(x, y, size * 1.6, [
        [0, "rgba(255, 255, 255, 0.95)"],
        [0.25, "rgba(150, 200, 255, 0.5)"],
        [1, "rgba(80, 130, 255, 0)"],
      ]);
    }
    for (let i = 0; i < 5; i++) {
      // The floodlights on the roof grow as they come nearer.
      const x = cx + side * reach * (0.24 + i * 0.165);
      const size = rise * (0.055 + i * 0.03);
      glow(x, row(x, 0) - size * 0.45, size * 2.2, [
        [0, "rgba(255, 255, 255, 1)"],
        [0.08, "rgba(255, 255, 255, 0.9)"],
        [0.2, "rgba(205, 230, 255, 0.5)"],
        [0.42, "rgba(120, 175, 255, 0.18)"],
        [1, "rgba(70, 120, 255, 0)"],
      ]);
    }
  }
  ctx.globalCompositeOperation = "source-over";
}

export function ChampionsStadium({ className, centre = 0.5 }: { className?: string; centre?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      const ctx = canvas.getContext("2d");
      if (!w || !h || !ctx) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.scale(ratio, ratio);
      drawStadium(ctx, w, h, centre);
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [centre]);
  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} />;
}
