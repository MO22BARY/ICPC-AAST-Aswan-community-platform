// src/components/champions/RootTree.tsx
// The ground the Root Cup is played on: a binary tree, leaves at the bottom and the root
// at the top. Drawn once per size here; the opening grows the same tree with drawTree.
"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export const GOLD = "#ffd75e";
const clamp = (v: number) => Math.max(0, Math.min(1, v));

interface TreeOptions {
  /** Where the root stands across the width, 0 to 1. */
  centre?: number;
  top?: number;
  /** How far each level has grown towards its parents; by default the tree is complete. */
  grown?: (depth: number) => number;
  /** How bright a leaf is, by its place from 0 to 1. */
  leaf?: (place: number) => number;
  /** 0 is an ordinary node, 1 is the golden root. */
  root?: number;
  /** Lights climb the branches with this clock; none without it. */
  time?: number;
}

/** The leaf that wins, as a place along the bottom row. */
const WINNER = 0.41;

export function drawTree(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  { centre = 0.5, top = 0.12, grown = () => 1, leaf = () => 1, root = 1, time }: TreeOptions = {}
) {
  const levels = w < 640 ? 5 : 6;
  const cx = w * centre;
  const wide = Math.max(cx, w - cx) * 2.08;
  const node = (depth: number, i: number) => ({
    x: cx + ((i + 0.5) / 2 ** depth - 0.5) * wide,
    y: h * (top + (0.94 - top) * (depth / levels) ** 0.86),
  });
  const scale = Math.max(0.8, Math.min(1.6, w / 1100));
  /** A point on the branch from a node up to its parent. */
  const along = (depth: number, i: number, p: number) => {
    const a = node(depth, i);
    const b = node(depth - 1, i >> 1);
    const s = p * p * (3 - 2 * p);
    return { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * p };
  };
  const wins = (depth: number, i: number) => i === Math.floor(WINNER * 2 ** depth);
  const branch = (depth: number, i: number, to: number) => {
    ctx.beginPath();
    for (let k = 0; k <= 14; k++) {
      const { x, y } = along(depth, i, (k / 14) * to);
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  };

  ctx.lineCap = "round";
  for (let depth = levels; depth >= 1; depth--) {
    const p = clamp(grown(depth));
    if (!p) continue;
    ctx.strokeStyle = `rgba(82, 190, 130, ${0.2 + 0.05 * (levels - depth)})`;
    ctx.lineWidth = (0.9 + (levels - depth) * 0.35) * scale;
    for (let i = 0; i < 2 ** depth; i++) if (!wins(depth, i)) branch(depth, i, p);
  }
  // The winner's way up lies over everything else.
  ctx.save();
  ctx.shadowColor = "rgba(74, 255, 150, 0.9)";
  ctx.shadowBlur = 14 * scale;
  ctx.strokeStyle = "#6dffa8";
  ctx.lineWidth = 2.6 * scale;
  for (let depth = levels; depth >= 1; depth--) {
    const p = clamp(grown(depth));
    if (p) branch(depth, Math.floor(WINNER * 2 ** depth), p);
  }
  ctx.restore();

  for (let depth = levels; depth >= 1; depth--) {
    const count = 2 ** depth;
    for (let i = 0; i < count; i++) {
      const light = depth === levels ? clamp(leaf((i + 0.5) / count)) : clamp((grown(depth + 1) - 0.9) * 10);
      if (!light) continue;
      const { x, y } = node(depth, i);
      const won = wins(depth, i);
      ctx.fillStyle = won ? `rgba(170, 255, 205, ${light})` : `rgba(104, 214, 152, ${light * 0.6})`;
      ctx.beginPath();
      ctx.arc(x, y, (won ? 4.2 : 2.6) * scale * (1.6 - 0.6 * light), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (time !== undefined) {
    for (let k = 0; k < 14; k++) {
      const journey = time * 0.45 + k * 0.37;
      const trip = Math.floor(journey);
      const rise = (journey - trip) * levels;
      const depth = levels - Math.floor(rise);
      if (depth < 1) continue;
      const from = Math.floor((((trip * 0.618 + k * 0.271) % 1) + 1) % 1 * 2 ** levels);
      const { x, y } = along(depth, from >> (levels - depth), rise % 1);
      ctx.fillStyle = "rgba(190, 255, 215, 0.85)";
      ctx.beginPath();
      ctx.arc(x, y, 2.1 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (root > 0) {
    const { x, y } = node(0, 0);
    const r = 60 * scale * root;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, "rgba(255, 215, 94, 0.75)");
    glow.addColorStop(0.25, "rgba(255, 200, 80, 0.28)");
    glow.addColorStop(1, "rgba(255, 190, 60, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(x, y, 7 * scale * root, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function RootTree({ className, centre, top }: { className?: string; centre?: number; top?: number }) {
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
      drawTree(ctx, w, h, { centre, top });
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [centre, top]);
  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} />;
}
