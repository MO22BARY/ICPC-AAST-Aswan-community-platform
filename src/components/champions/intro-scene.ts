// src/components/champions/intro-scene.ts
// Canvas scene behind the opening: floodlights come on, 18 glass stars
// fly in and lock into a turning globe, and the globe bursts on the choir's first chord.

/** Seconds into the anthem when the choir enters. */
export const CHOIR_AT = 5.38;
/** The last great entry, which runs on to the end of the anthem. */
export const FINALE_AT = 30.05;

type Vec = [number, number, number];
interface Star {
  home: Vec;
  /** Outline of the star, tangent to the globe. */
  points: Vec[];
  from: Vec;
  delay: number;
  hue: number;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (v: number) => 1 - Math.pow(1 - clamp(v), 3);
const easeIn = (v: number) => Math.pow(clamp(v), 3);

/** Repeatable noise, so two viewers see the same show. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const STAR_COUNT = 18;

const STARS: Star[] = Array.from({ length: STAR_COUNT }, (_, i) => {
  const count = STAR_COUNT;
  const y = 1 - ((i + 0.5) / count) * 2;
  const ring = Math.sqrt(1 - y * y);
  const angle = i * Math.PI * (3 - Math.sqrt(5));
  const home: Vec = [Math.cos(angle) * ring, y, Math.sin(angle) * ring];
  const flat = Math.hypot(home[0], home[2]) || 1;
  const u: Vec = [home[2] / flat, 0, -home[0] / flat];
  const v: Vec = [
    home[1] * u[2] - home[2] * u[1],
    home[2] * u[0] - home[0] * u[2],
    home[0] * u[1] - home[1] * u[0],
  ];
  const points = Array.from({ length: 10 }, (_, k): Vec => {
    const r = k % 2 ? 0.17 : 0.4;
    const a = (k * Math.PI) / 5 + Math.PI / 2;
    const c = Math.cos(a) * r;
    const s = Math.sin(a) * r;
    return [c * u[0] + s * v[0], c * u[1] + s * v[1], c * u[2] + s * v[2]];
  });
  const spin = noise(i) * Math.PI * 2;
  return {
    home,
    points,
    from: [Math.cos(spin) * 5, Math.sin(spin) * 4, 5 + noise(i + 40) * 6],
    delay: 0.7 + i * 0.09,
    hue: (i * 360) / count,
  };
});

const DUST = Array.from({ length: 130 }, (_, i) => ({
  x: noise(i + 100),
  y: noise(i + 300),
  size: 0.4 + noise(i + 500) * 1.4,
  phase: noise(i + 700) * 6.28,
}));

const GLITTER = Array.from({ length: 150 }, (_, i) => ({
  x: noise(i + 900),
  speed: 0.09 + noise(i + 1100) * 0.18,
  delay: noise(i + 1300) * 1.4,
  size: 1.5 + noise(i + 1500) * 3.5,
  hue: noise(i + 1700) * 360,
  phase: noise(i + 1900) * 6.28,
}));

function drawBeams(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const lamps = w < 640 ? 4 : 6;
  for (let i = 0; i < lamps; i++) {
    const on = 0.25 + i * 0.2;
    if (t < on) continue;
    // A floodlight strikes, dips, then holds.
    const since = t - on;
    const strike = since < 0.14 ? 1 : since < 0.24 ? 0.3 : Math.min(1, 0.3 + (since - 0.24) * 2);
    const x = ((i + 0.5) / lamps) * w;
    const sway = Math.sin(t * 0.7 + i * 1.3) * 0.16 + (0.5 - (i + 0.5) / lamps) * 0.7;
    const length = h * 1.15;
    const power = strike * (t > CHOIR_AT ? 0.24 : 0.15);
    const beam = ctx.createLinearGradient(x, 0, x + Math.sin(sway) * length, length);
    beam.addColorStop(0, `hsla(${205 + i * 14}, 95%, 80%, ${power})`);
    beam.addColorStop(1, "hsla(230, 90%, 60%, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 5, -4);
    ctx.lineTo(x + Math.sin(sway - 0.13) * length, Math.cos(sway - 0.13) * length);
    ctx.lineTo(x + Math.sin(sway + 0.13) * length, Math.cos(sway + 0.13) * length);
    ctx.lineTo(x + 5, -4);
    ctx.fill();
    const lamp = ctx.createRadialGradient(x, 0, 0, x, 0, 70);
    lamp.addColorStop(0, `rgba(235, 245, 255, ${strike * 0.85})`);
    lamp.addColorStop(1, "rgba(120, 170, 255, 0)");
    ctx.fillStyle = lamp;
    ctx.fillRect(x - 70, 0, 140, 70);
  }
}

function drawGlobe(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const burst = clamp((t - CHOIR_AT) / 0.9);
  if (burst >= 1) return;
  const squeeze = 1 - 0.38 * easeIn((t - CHOIR_AT + 0.55) / 0.55);
  const spread = squeeze + easeOut(burst) * 3.4;
  const unit = Math.min(w, h) * 0.27;
  // It turns faster as the strings climb.
  const yaw = t * 0.55 + Math.pow(Math.max(0, t) / CHOIR_AT, 4) * 3.2;
  const tilt = 0.36;
  const [cy, sy, ct, st] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tilt), Math.sin(tilt)];
  const project = ([x, y, z]: Vec): Vec => {
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    const y2 = y * ct - z1 * st;
    const z2 = y * st + z1 * ct;
    const depth = 3.6 / Math.max(0.5, 3.6 + z2);
    return [w / 2 + x1 * unit * depth, h / 2 + y2 * unit * depth, z2];
  };

  const placed = STARS.flatMap((star) => {
    const arrive = easeOut((t - star.delay) / 1.9);
    if (arrive <= 0) return [];
    const centre = star.home.map(
      (c, k) => c * spread * arrive + star.from[k] * (1 - arrive)
    ) as Vec;
    const outline = star.points.map((q) => project([
      centre[0] + q[0] * squeeze,
      centre[1] + q[1] * squeeze,
      centre[2] + q[2] * squeeze,
    ]));
    return [{ star, arrive, at: project(centre), outline }];
  }).sort((a, b) => b.at[2] - a.at[2]);

  const core = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, unit * 1.7);
  const heat = clamp((t - 1.5) / 3) * (1 - burst);
  core.addColorStop(0, `rgba(150, 200, 255, ${0.4 * heat})`);
  core.addColorStop(0.5, `rgba(110, 90, 255, ${0.16 * heat})`);
  core.addColorStop(1, "rgba(40, 60, 200, 0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, w, h);

  for (const { star, arrive, at, outline } of placed) {
    const near = clamp((1.3 - at[2]) / 2.6);
    const alpha = arrive * (1 - burst) * (0.25 + 0.75 * near);
    const trace = (dx: number) => {
      ctx.beginPath();
      outline.forEach(([x, y], k) => (k ? ctx.lineTo(x + dx, y) : ctx.moveTo(x + dx, y)));
      ctx.closePath();
    };
    const [sx] = outline[0];
    const glass = ctx.createLinearGradient(sx, outline[0][1], outline[5][0], outline[5][1]);
    glass.addColorStop(0, `hsla(${star.hue + t * 40}, 95%, 82%, ${alpha * 0.55})`);
    glass.addColorStop(0.45, `rgba(225, 240, 255, ${alpha * 0.16})`);
    glass.addColorStop(1, `hsla(${star.hue + 120 + t * 40}, 95%, 72%, ${alpha * 0.42})`);
    trace(0);
    ctx.fillStyle = glass;
    ctx.fill();
    // Light splits at the rim: cyan one side, magenta the other, white on top.
    const split = 1 + near * 2.4;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = `rgba(70, 225, 255, ${alpha * 0.8})`;
    trace(-split);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 90, 200, ${alpha * 0.7})`;
    trace(split);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
    trace(0);
    ctx.stroke();
  }
}

function drawGlitter(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const since = t - CHOIR_AT;
  if (since < 0) return;
  for (const g of GLITTER) {
    const life = since - g.delay * 0.5;
    if (life < 0) continue;
    const y = (life * g.speed * 1.3 - 0.05) * h + g.phase * h * 0.06;
    const x = g.x * w + Math.sin(life * 2 + g.phase) * 14;
    const flip = Math.abs(Math.sin(life * 6 + g.phase));
    ctx.fillStyle = `hsla(${g.hue}, 85%, 82%, ${0.75 * clamp(life * 3)})`;
    ctx.fillRect(x, y, g.size, g.size * (0.3 + flip * 1.6));
  }
}

export function drawIntro(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.globalCompositeOperation = "source-over";
  const night = ctx.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, Math.hypot(w, h) * 0.6);
  const lit = clamp(t / 2.5);
  night.addColorStop(0, `rgb(${8 + 14 * lit}, ${10 + 20 * lit}, ${30 + 72 * lit})`);
  night.addColorStop(1, "rgb(2, 4, 18)");
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = "lighter";
  for (const d of DUST) {
    ctx.fillStyle = `rgba(190, 215, 255, ${(0.2 + 0.35 * Math.abs(Math.sin(t * 1.5 + d.phase))) * lit})`;
    ctx.fillRect(d.x * w, d.y * h, d.size, d.size);
  }
  drawBeams(ctx, w, h, t);
  drawGlobe(ctx, w, h, t);
  drawGlitter(ctx, w, h, t);

  const flash = t < CHOIR_AT ? easeIn((t - CHOIR_AT + 0.22) / 0.22) : 1 - clamp((t - CHOIR_AT) / 0.75);
  if (flash > 0) {
    // A soft bloom from the centre, never a full white frame.
    const bloom = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.55);
    bloom.addColorStop(0, `rgba(235, 245, 255, ${0.85 * flash})`);
    bloom.addColorStop(0.35, `rgba(150, 170, 255, ${0.4 * flash})`);
    bloom.addColorStop(1, "rgba(60, 60, 200, 0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, w, h);
  }
}
