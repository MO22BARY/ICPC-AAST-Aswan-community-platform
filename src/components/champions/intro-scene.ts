// src/components/champions/intro-scene.ts
// The tree of the Root Cup as a place: a floor of lights, one for each player, and arches
// that carry the winners up, two into one, to a single root. In the opening one light climbs
// it with the camera behind it, and the whole tree is seen when the root catches fire.

/** Seconds into the theme when the tree reaches its root. scripts/make-root-cup-theme.mjs sets it. */
export const ROOT_AT = 4.8;
/** The theme's last great entry, which runs on to its end. */
export const FINALE_AT = 17.6;
/** A moment when everything has settled, for a tree that only stands there. */
export const SETTLED = 60;

/** When the climbing light leaves the floor and reaches each level: the theme's drum hits. */
const CLIMB = [0.5, 1.5, 2.4, 3.2, 3.6, 3.9, 4.4, ROOT_AT];
/** The words that go with the climb, and when each one starts. */
export const CAPTIONS: [number, string][] = [
  [0.4, "League"],
  [2.4, "Knockouts"],
  [3.9, "Final"],
];
const DRUMS = [0, 0.3, 1.2, 1.5, 2.4, 2.7, 3.2, 3.6, 3.9, 4.2, 4.4];

const LEVELS = CLIMB.length - 1;
const HEIGHT = 2;
const SPAN = { x: 2.3, z: 1.6 };
/** The leaf that wins. */
const WINNER = 0b0110011;

type Point = { x: number; y: number; z: number };
type Colour = [number, number, number];
const GREEN: Colour = [70, 214, 138];
const MINT: Colour = [150, 255, 196];
const GOLD: Colour = [255, 188, 74];

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const easeOut = (v: number) => 1 - (1 - clamp(v)) ** 4;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const blend = (a: Colour, b: Colour, p: number) => a.map((v, i) => Math.round(mix(v, b[i], p))) as Colour;
/** Repeatable noise, so two viewers see the same show. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** Halving the floor by its width and its depth in turn puts the leaves on an even grid. */
const NODES: Point[][] = Array.from({ length: LEVELS + 1 }, (_, depth) =>
  Array.from({ length: 2 ** depth }, (_, i) => {
    const at = { x: 0, z: 0 };
    for (let k = 0; k < depth; k++) {
      const side = (i >> (depth - 1 - k)) & 1 ? 1 : -1;
      at[k % 2 ? "z" : "x"] += (side * SPAN[k % 2 ? "z" : "x"]) / 2 ** ((k >> 1) + 1);
    }
    return { ...at, y: HEIGHT * (1 - (depth / LEVELS) ** 0.8) };
  })
);
const ROOT = NODES[0][0];
const onWay = (depth: number, i: number) => i === WINNER >> (LEVELS - depth);
/** Of the two that meet, one goes on; its branch stays brighter than the other's. */
const goesOn = (depth: number, i: number) =>
  onWay(depth - 1, i >> 1) ? onWay(depth, i) : (noise(depth * 71 + (i >> 1)) > 0.5 ? 1 : 0) === (i & 1);

/** A point on the branch from a node up to its parent: nearly straight up, then leaning over. */
function along(depth: number, i: number, p: number): Point {
  const a = NODES[depth][i];
  const b = NODES[depth - 1][i >> 1];
  const s = p ** 1.9;
  return { x: mix(a.x, b.x, s), y: mix(a.y, b.y, 1 - (1 - p) ** 1.2), z: mix(a.z, b.z, s) };
}

const DUST = Array.from({ length: 90 }, (_, i) => ({
  x: (noise(i + 1) - 0.5) * 5,
  y: noise(i + 301) * 2,
  z: (noise(i + 601) - 0.5) * 4,
  size: 0.004 + noise(i + 901) * 0.007,
}));
const SPARKS = Array.from({ length: 110 }, (_, i) => ({
  angle: noise(i + 10) * Math.PI * 2,
  speed: 0.1 + noise(i + 200) * 0.65,
  size: 1 + noise(i + 400) * 2.2,
  life: 0.8 + noise(i + 600) * 1.8,
  gold: noise(i + 800) > 0.35,
}));

/** A soft ball of light, painted once for each colour and stamped from then on. */
const balls = new Map<Colour, HTMLCanvasElement>();
function ball(colour: Colour) {
  let art = balls.get(colour);
  if (!art) {
    art = document.createElement("canvas");
    art.width = art.height = 64;
    const c = art.getContext("2d")!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.12, `rgba(${colour}, 0.95)`);
    g.addColorStop(0.35, `rgba(${colour}, 0.25)`);
    g.addColorStop(1, `rgba(${colour}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    balls.set(colour, art);
  }
  return art;
}

/** The rays around the root, also painted once. */
let rayArt: HTMLCanvasElement | undefined;
function rays() {
  if (rayArt) return rayArt;
  const half = 400;
  rayArt = document.createElement("canvas");
  rayArt.width = rayArt.height = half * 2;
  const c = rayArt.getContext("2d")!;
  const g = c.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, `rgba(${GOLD}, 0.05)`);
  g.addColorStop(0.45, `rgba(${GOLD}, 0.018)`);
  g.addColorStop(1, `rgba(${GOLD}, 0)`);
  c.fillStyle = g;
  // Wide and narrow over each other leave every ray a soft edge.
  for (let layer = 1; layer <= 5; layer++) {
    for (let k = 0; k < 16; k++) {
      const at = (k / 16) * Math.PI * 2 + noise(k) * 0.3;
      const wide = (0.06 + noise(k + 40) * 0.1) * (layer / 5);
      c.beginPath();
      c.moveTo(half, half);
      c.arc(half, half, half, at - wide, at + wide);
      c.fill();
    }
  }
  return rayArt;
}

/** How far the light has climbed, in levels above the floor. */
function climbed(t: number) {
  const next = CLIMB.findIndex((at) => t < at);
  if (next < 0) return LEVELS;
  return next ? next - 1 + smooth((t - CLIMB[next - 1]) / (CLIMB[next] - CLIMB[next - 1])) : 0;
}

const way = (t: number) => {
  const up = climbed(t);
  const level = Math.min(LEVELS - 1, Math.floor(up));
  return along(LEVELS - level, WINNER >> level, up - level);
};
/** Where the camera looks: at the climbing light without its jumps, and dead on the root in time. */
function followed(t: number): Point {
  const sum = { x: 0, y: 0, z: 0 };
  for (let k = -4; k <= 4; k++) {
    const p = way(t + k * 0.12);
    sum.x += p.x / 9;
    sum.y += p.y / 9;
    sum.z += p.z / 9;
  }
  const there = smooth((t - ROOT_AT + 0.4) / 0.4);
  return { x: mix(sum.x, ROOT.x, there), y: mix(sum.y, ROOT.y, there), z: mix(sum.z, ROOT.z, there) };
}

/**
 * One frame of the opening, `t` seconds into the theme.
 * `focus` is how far down the screen the root ends up, where the page stands its trophy.
 */
export function drawIntro(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, focus = 0.28) {
  const since = t - ROOT_AT;
  const up = climbed(t);
  const out = easeOut(since / 2.2);
  const drum = DRUMS.reduce((sum, at) => (t < at ? sum : sum + Math.exp((at - t) * 7)), 0) * (since < 0 ? 1 : 0);

  // ---- The camera follows the light up, then falls back until the whole tree is in view ----
  const rise = smooth((t - 0.6) / (ROOT_AT - 0.6));
  const eyeOn = followed(t);
  const far = mix(mix(0.7, 1.9, rise) * (w < h ? 1.25 : 1), 4.6, out) - drum * 0.012;
  const turn = mix(mix(1.3, 0.3, rise), 0.12, out) + 0.05 * Math.sin(Math.max(0, since) * 0.22);
  const tilt = mix(mix(0.16, 0.5, rise), -0.06, out);
  const eye = {
    x: eyeOn.x + far * Math.cos(tilt) * Math.sin(turn),
    y: Math.max(0.06, eyeOn.y + far * Math.sin(tilt)),
    z: eyeOn.z + far * Math.cos(tilt) * Math.cos(turn),
  };
  const [dx, dy, dz] = [eyeOn.x - eye.x, eyeOn.y - eye.y, eyeOn.z - eye.z];
  const flat = Math.hypot(dx, dz);
  const long = Math.hypot(flat, dy);
  const lens = mix(Math.max(h, w * 0.6) * 0.95, h * 1.5, out);
  const [cx, cy] = [w / 2, h * mix(0.46, focus, smooth((since + 0.9) / 1.1))];
  /** Where a point of the tree is on the screen, and how many pixels one unit is there. */
  const see = (p: Point) => {
    const [x, y, z] = [p.x - eye.x, p.y - eye.y, p.z - eye.z];
    const ahead = (x * dx + z * dz) / flat;
    const depth = (ahead * flat + y * dy) / long;
    if (depth < 0.08) return null;
    const size = lens / depth;
    return { x: cx + ((z * dx - x * dz) / flat) * size, y: cy - ((y * flat - ahead * dy) / long) * size, size, depth };
  };
  /** The air takes the light of what is far, and what is about to pass the lens fades. */
  const air = (depth: number) => clamp((depth - 0.08) * 5) * mix(clamp(1.35 - depth / 5), clamp(1.6 - depth / 6.5), out);

  // ---- The night ----
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  const lit = clamp(t / ROOT_AT) * 0.55 + clamp(since * 3) * 0.45;
  const night = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, h) * 0.7);
  night.addColorStop(0, `rgb(${mix(4, 16, lit)}, ${mix(14, 62, lit)}, ${mix(10, 40, lit)})`);
  night.addColorStop(0.45, `rgb(${mix(3, 6, lit)}, ${mix(9, 27, lit)}, ${mix(7, 18, lit)})`);
  night.addColorStop(1, "rgb(2, 6, 4)");
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const glow = (colour: Colour, x: number, y: number, r: number, alpha: number, tall = 1) => {
    if (alpha <= 0.01 || x < -r || x > w + r || y < -r * tall || y > h + r * tall) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(ball(colour), x - r, y - r * tall, r * 2, r * 2 * tall);
  };
  const strand = (depth: number, i: number, to: number, mirrored = false) => {
    let open = false;
    let [sum, count] = [0, 0];
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const p = along(depth, i, (k / 10) * to);
      const s = see(mirrored ? { ...p, y: -p.y } : p);
      if (!s) {
        open = false;
        continue;
      }
      if (open) ctx.lineTo(s.x, s.y);
      else ctx.moveTo(s.x, s.y);
      open = true;
      sum += s.depth;
      count++;
    }
    return count > 1 ? sum / count : 0;
  };

  // Rays from the root stand behind everything.
  const root = see(ROOT);
  if (since > 0 && root) {
    const reach = Math.hypot(w, h) * 0.75;
    ctx.save();
    ctx.translate(root.x, root.y);
    ctx.rotate(t * 0.03);
    ctx.globalAlpha = 0.8 * easeOut(since / 1.2);
    ctx.drawImage(rays(), -reach, -reach, reach * 2, reach * 2);
    ctx.restore();
  }

  for (const d of DUST) {
    const s = see({ x: d.x + Math.sin(t * 0.2 + d.z * 4) * 0.08, y: (d.y + t * 0.025) % 2, z: d.z });
    if (s) glow(MINT, s.x, s.y, Math.min(26, d.size * s.size), 0.28 * air(s.depth));
  }

  // ---- The branches ----
  /** The fire runs from the root back down to the floor. */
  const fire = (depth: number) => {
    const s = since - depth * 0.11;
    return s < 0 ? 0 : 0.28 + 0.72 * Math.exp(-s * 1.6);
  };
  for (let depth = LEVELS; depth >= 1; depth--) {
    const level = LEVELS - depth;
    const p = clamp((up - level) * 1.05);
    if (!p) continue;
    const spent = clamp(up - level - 1);
    const gold = fire(depth);
    const colour = blend(GREEN, GOLD, gold);
    ctx.strokeStyle = `rgb(${colour})`;
    for (let i = 0; i < 2 ** depth; i++) {
      if (onWay(depth, i)) continue;
      const deep = strand(depth, i, p);
      if (!deep) continue;
      const strength = (goesOn(depth, i) ? 0.85 : mix(0.85, 0.32, spent)) + drum * 0.1 + gold * 0.3;
      ctx.lineWidth = Math.min(7, ((0.0032 + level * 0.0011) * lens) / deep);
      ctx.globalAlpha = Math.min(1, strength * air(deep));
      ctx.stroke();
      // The floor is polished: the lowest arches are seen in it again.
      if (level < 2) {
        const below = strand(depth, i, p, true);
        ctx.globalAlpha = 0.14 * strength * air(below);
        if (below) ctx.stroke();
      }
    }
  }
  // The winner's way lies over everything, greener below and golden near the root.
  for (let depth = LEVELS; depth >= 1; depth--) {
    const level = LEVELS - depth;
    const p = clamp(up - level);
    if (!p) continue;
    const i = WINNER >> level;
    const deep = strand(depth, i, p);
    if (!deep) continue;
    const width = Math.min(9, ((0.007 + level * 0.0012) * lens) / deep);
    ctx.strokeStyle = `rgb(${blend(MINT, GOLD, Math.max(smooth(level / LEVELS - 0.1), fire(depth)))})`;
    for (const [wide, alpha] of [[7, 0.07], [3.2, 0.16], [1, 0.95]]) {
      ctx.lineWidth = width * wide;
      ctx.globalAlpha = alpha * Math.min(1, air(deep) + 0.25);
      ctx.stroke();
    }
  }

  // ---- The lights: the floor first, then a node wherever two have met ----
  /** After the root lights up a wave of gold crosses the floor. */
  const wave = since * 1.5;
  NODES[LEVELS].forEach((p, i) => {
    const s = see(p);
    if (!s) return;
    const on = clamp((t - 0.05 - noise(i + 50) * 1.1) / 0.2);
    const won = onWay(LEVELS, i);
    const crest = since > 0 ? Math.exp(-(((Math.hypot(p.x, p.z) - wave) * 5) ** 2)) : 0;
    const twinkle = 0.75 + 0.25 * Math.sin(t * 2 + i * 2.4);
    const light = on * air(s.depth) * (0.8 * twinkle + drum * 0.3 + crest + (won ? 0.6 : 0));
    const r = Math.min(70, (won ? 0.06 : 0.046) * s.size * (1 + crest * 0.8));
    const colour = crest > 0.3 || (since > 0 && Math.hypot(p.x, p.z) < wave) ? GOLD : won ? MINT : GREEN;
    glow(colour, s.x, s.y, r, light);
    glow(colour, s.x, s.y + r * 1.5, r * 0.7, light * 0.3, 2.6);
  });
  for (let depth = LEVELS - 1; depth >= 1; depth--) {
    const met = clamp((up - (LEVELS - depth)) * 8);
    if (!met) continue;
    const flash = Math.exp(-Math.max(0, t - CLIMB[LEVELS - depth]) * 4);
    NODES[depth].forEach((p, i) => {
      const s = see(p);
      if (!s) return;
      const won = onWay(depth, i);
      const r = Math.min(80, (won ? 0.055 : 0.028) * s.size * (1 + flash * (won ? 1.6 : 0.8)));
      glow(fire(depth) > 0.5 ? GOLD : won ? MINT : GREEN, s.x, s.y, r, met * air(s.depth) * (won ? 1 : 0.7 + flash * 0.3));
    });
  }

  // The light that climbs.
  if (since < 0) {
    const s = see(way(t));
    const on = clamp((t - 0.2) / 0.4);
    if (s) {
      glow(MINT, s.x, s.y, 0.34 * s.size * (0.8 + drum * 0.25), on * 0.25);
      glow(GOLD, s.x, s.y, 0.09 * s.size, on);
    }
  } else if (root) {
    // ---- The root ----
    const burst = Math.exp(-since * 2.6);
    glow(GOLD, root.x, root.y, Math.min(w, h) * (0.32 + burst * 0.9), 0.55 + burst * 0.45);
    ctx.globalAlpha = 0.32 * Math.exp(-since * 7);
    ctx.fillStyle = "#fff3cf";
    ctx.fillRect(0, 0, w, h);

    const ring = wave / 3.4;
    if (ring < 1) {
      ctx.strokeStyle = `rgb(${GOLD})`;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55 * (1 - ring);
      ctx.beginPath();
      let open = false;
      for (let k = 0; k <= 72; k++) {
        const at = (k / 72) * Math.PI * 2;
        const s = see({ x: Math.cos(at) * wave, y: 0, z: Math.sin(at) * wave });
        if (s && open) ctx.lineTo(s.x, s.y);
        else if (s) ctx.moveTo(s.x, s.y);
        open = Boolean(s);
      }
      ctx.stroke();
    }
    for (const s of SPARKS) {
      const left = 1 - since / s.life;
      if (left <= 0) continue;
      const reach = s.speed * Math.min(w, h) * easeOut(since / s.life);
      const y = root.y + Math.sin(s.angle) * reach + since * since * 40;
      glow(s.gold ? GOLD : MINT, root.x + Math.cos(s.angle) * reach, y, s.size * 4, left);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
