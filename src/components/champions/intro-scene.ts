// src/components/champions/intro-scene.ts
// Canvas scene behind the opening: the leaves light up one by one, the branches climb
// level by level with the music, and the root catches fire on the first full chord.
import { drawTree } from "./RootTree";

/** Seconds into the theme when the tree reaches its root. scripts/make-root-cup-theme.mjs sets it. */
export const ROOT_AT = 4.8;
/** The theme's last great entry, which runs on to its end. */
export const FINALE_AT = 17.6;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (v: number) => 1 - Math.pow(1 - clamp(v), 3);
/** Repeatable noise, so two viewers see the same show. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const SPARKS = Array.from({ length: 90 }, (_, i) => ({
  angle: noise(i + 10) * Math.PI * 2,
  speed: 0.15 + noise(i + 200) * 0.6,
  size: 1 + noise(i + 400) * 2.4,
  life: 0.9 + noise(i + 600) * 1.6,
  gold: noise(i + 800) > 0.4,
}));

export function drawIntro(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const levels = w < 640 ? 5 : 6;
  const night = ctx.createRadialGradient(w / 2, h * 0.15, 0, w / 2, h * 0.15, Math.hypot(w, h) * 0.75);
  const lit = clamp((t - 0.8) / (ROOT_AT - 0.8));
  night.addColorStop(0, `rgb(${5 + 5 * lit}, ${12 + 36 * lit}, ${9 + 18 * lit})`);
  night.addColorStop(1, "rgb(3, 7, 5)");
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, w, h);

  // Each level takes its share of the time between the first leaves and the root.
  const step = (ROOT_AT - 1.1) / levels;
  const since = t - ROOT_AT;
  // The trophy stands in front once the root is reached, so the tree steps back.
  ctx.globalAlpha = 1 - 0.6 * clamp((since - 0.15) / 0.9);
  drawTree(ctx, w, h, {
    leaf: (place) => (t - 0.15 - noise(Math.round(place * 997)) * 1.1) / 0.25,
    grown: (depth) => easeOut((t - 1 - (levels - depth) * step) / step),
    root: since < 0 ? 0 : 1 + 2.2 * Math.exp(-since * 3),
    time: since > 0 ? t : undefined,
  });
  ctx.globalAlpha = 1;
  if (since < 0) return;

  const [x, y] = [w / 2, h * 0.12];
  const ring = easeOut(since / 1.4);
  if (ring < 1) {
    ctx.strokeStyle = `rgba(255, 225, 130, ${0.7 * (1 - ring)})`;
    ctx.lineWidth = 2 + 10 * (1 - ring);
    ctx.beginPath();
    ctx.arc(x, y, ring * Math.max(w, h) * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const s of SPARKS) {
    const left = 1 - since / s.life;
    if (left <= 0) continue;
    const far = s.speed * Math.min(w, h) * easeOut(since / s.life);
    ctx.fillStyle = s.gold ? `rgba(255, 220, 110, ${left})` : `rgba(120, 255, 175, ${left})`;
    ctx.beginPath();
    ctx.arc(x + Math.cos(s.angle) * far, y + Math.sin(s.angle) * far + since * since * 26, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
}
