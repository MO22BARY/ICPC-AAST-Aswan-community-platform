// src/components/champions/DrawBowl.tsx
// A glass bowl of draw balls. The balls are a small physics scene: they rest in a
// real pile, tumble while a hand stirs them, and settle again when one is taken.
"use client";

import React, { useEffect, useRef } from "react";

const W = 200;
const H = 186;
const CX = 100;
const CY = 90;
/** Inside radius of the glass, and of one ball. */
const R = 74;
const BALL = 13.5;
const RIM_Y = CY - R * 0.62;
const RIM_X = R * 0.785;

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
}

function advance(balls: Ball[], dt: number, stirring: boolean) {
  for (const b of balls) {
    b.vy += 950 * dt;
    if (stirring) {
      // A hand sweeping round the bowl: a push along the glass, plus some mess.
      const dx = b.x - CX;
      const dy = b.y - CY;
      const d = Math.hypot(dx, dy) || 1;
      b.vx += ((-dy / d) * 1500 + (Math.random() - 0.5) * 2600) * dt;
      b.vy += ((dx / d) * 1500 - 650 + (Math.random() - 0.5) * 2600) * dt;
    }
    b.vx *= 0.996;
    b.vy *= 0.996;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += (b.vx / BALL) * dt;
  }
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i];
      const b = balls[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const overlap = BALL * 2 - d;
      if (overlap <= 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      a.x -= (nx * overlap) / 2;
      a.y -= (ny * overlap) / 2;
      b.x += (nx * overlap) / 2;
      b.y += (ny * overlap) / 2;
      const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (closing < 0) {
        const push = closing * 0.72;
        a.vx += push * nx;
        a.vy += push * ny;
        b.vx -= push * nx;
        b.vy -= push * ny;
      }
    }
  }
  for (const b of balls) {
    const dx = b.x - CX;
    const dy = b.y - CY;
    const d = Math.hypot(dx, dy);
    const room = R - BALL - 2;
    if (d > room) {
      const nx = dx / d;
      const ny = dy / d;
      b.x = CX + nx * room;
      b.y = CY + ny * room;
      const out = b.vx * nx + b.vy * ny;
      if (out > 0) {
        b.vx = (b.vx - 1.4 * out * nx) * 0.985;
        b.vy = (b.vy - 1.4 * out * ny) * 0.985;
      }
    }
    if (b.y < RIM_Y + BALL) {
      b.y = RIM_Y + BALL;
      b.vy = Math.abs(b.vy) * 0.3;
    }
  }
}

function pile(count: number): Ball[] {
  const balls = Array.from({ length: count }, (_, i) => ({
    x: CX + ((i % 3) - 1) * 28 + (i % 2) * 3,
    y: CY + 30 - Math.floor(i / 3) * 28,
    vx: 0,
    vy: 0,
    angle: i * 1.9,
  }));
  for (let i = 0; i < 500; i++) advance(balls, 1 / 180, false);
  return balls;
}

function star(ctx: CanvasRenderingContext2D, size: number) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? size * 0.42 : size;
    const a = (k * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

function paint(ctx: CanvasRenderingContext2D, balls: Ball[], active: boolean) {
  ctx.clearRect(0, 0, W, H);

  // Foot
  const foot = ctx.createLinearGradient(CX - 34, 0, CX + 34, 0);
  foot.addColorStop(0, "rgba(120,150,230,0.35)");
  foot.addColorStop(0.35, "rgba(235,244,255,0.75)");
  foot.addColorStop(1, "rgba(90,110,200,0.35)");
  ctx.fillStyle = foot;
  ctx.beginPath();
  ctx.moveTo(CX - 17, CY + R - 3);
  ctx.quadraticCurveTo(CX - 13, CY + R + 9, CX - 33, H - 9);
  ctx.lineTo(CX + 33, H - 9);
  ctx.quadraticCurveTo(CX + 13, CY + R + 9, CX + 17, CY + R - 3);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(CX, H - 9, 33, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const from = Math.asin((RIM_Y - CY) / R);
  const body = () => {
    ctx.beginPath();
    ctx.arc(CX, CY, R, from, Math.PI - from);
    ctx.ellipse(CX, RIM_Y, RIM_X, 9, 0, Math.PI, Math.PI * 2, true);
    ctx.closePath();
  };

  // Back of the glass
  const glass = ctx.createRadialGradient(CX - 24, CY - 20, 8, CX, CY, R);
  glass.addColorStop(0, active ? "rgba(150,205,255,0.26)" : "rgba(150,180,255,0.13)");
  glass.addColorStop(0.78, active ? "rgba(110,170,255,0.2)" : "rgba(110,140,240,0.1)");
  glass.addColorStop(1, active ? "rgba(190,230,255,0.55)" : "rgba(180,205,255,0.34)");
  body();
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(215,232,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(CX, RIM_Y, RIM_X, 9, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  for (const b of balls) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const skin = ctx.createRadialGradient(-5, -6, 1, 0, 0, BALL);
    skin.addColorStop(0, "#ffffff");
    skin.addColorStop(0.55, "#d5e0ff");
    skin.addColorStop(1, "#6d7fd0");
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, 0, BALL, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(b.angle);
    ctx.fillStyle = "rgba(28,40,120,0.85)";
    star(ctx, 6.6);
    ctx.fill();
    ctx.restore();
  }

  // Front of the glass: the shine lies over the balls, which is what puts them inside.
  ctx.save();
  body();
  ctx.clip();
  const shade = ctx.createLinearGradient(0, CY, 0, CY + R);
  shade.addColorStop(0, "rgba(30,50,150,0)");
  shade.addColorStop(1, "rgba(20,30,110,0.42)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(CX, CY, R - 9, Math.PI * 0.86, Math.PI * 1.08);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(CX, CY, R - 8, Math.PI * 0.12, Math.PI * 0.3);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = active ? "#8fdcff" : "rgba(210,228,255,0.6)";
  ctx.lineWidth = active ? 2.6 : 1.8;
  ctx.beginPath();
  ctx.arc(CX, CY, R, from, Math.PI - from);
  ctx.stroke();
  ctx.lineWidth = active ? 4 : 3;
  ctx.strokeStyle = active ? "#c9efff" : "rgba(228,239,255,0.85)";
  ctx.beginPath();
  ctx.ellipse(CX, RIM_Y, RIM_X, 9, 0, 0, Math.PI);
  ctx.stroke();
}

export function DrawBowl({
  count,
  stirring,
  active,
}: {
  count: number;
  stirring: boolean;
  active: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const balls = useRef<Ball[] | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = W * 2;
    canvas.height = H * 2;
    ctx.setTransform(2, 0, 0, 2, 0, 0);

    const current = balls.current;
    if (!current || count > current.length) {
      balls.current = pile(count);
    } else {
      // The hand comes out with whichever ball is on top.
      while (current.length > count) {
        const top = current.reduce((best, b) => (b.y < best.y ? b : best));
        current.splice(current.indexOf(top), 1);
      }
    }
    const scene = balls.current ?? [];
    paint(ctx, scene, active);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let last = performance.now();
    // Two and a half seconds is plenty to come to rest; an idle bowl costs nothing.
    const stopAt = last + 2_500;
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      for (let i = 0; i < 4; i++) advance(scene, dt / 4, stirring);
      paint(ctx, scene, active);
      if (stirring || now < stopAt) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [count, stirring, active]);

  return <canvas ref={canvasRef} aria-hidden="true" className="block w-full" style={{ aspectRatio: `${W} / ${H}` }} />;
}
