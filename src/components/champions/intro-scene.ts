// src/components/champions/intro-scene.ts
// The night of the Champions League: a full ground whose floodlights strike while the
// strings climb, and a ring of glass stars above it, one for each player. On every beat two become
// one, until the choir enters and the last star breaks open where the cup stands.

/** Seconds into the music when the choir enters and the last star breaks open. */
export const CHOIR_AT = 4.8;
/** A moment when everything has settled, for a ground that only stands there. */
export const SETTLED = 60;

/** The words that go with the stars, and when each one starts. */
export const CAPTIONS: [number, string][] = [
  [0.4, "League"],
  [2.23, "Knockouts"],
  [3.77, "Final"],
];
/** When 32 stars become 16, 8, 4, 2 and 1: the beats before the choir. Two are left for the final. */
const HALVE = [2.23, 2.74, 3.26, 3.77, CHOIR_AT];
const BEATS = [0.17, 0.68, 1.2, 1.71, 2.23, 2.74, 3.26, 3.77, 4.29];
const STARS = 32;

type Colour = [number, number, number];
const WHITE: Colour = [226, 238, 255];
const BLUE: Colour = [92, 150, 255];
const VIOLET: Colour = [150, 110, 255];
const GOLD: Colour = [255, 206, 110];

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const easeOut = (v: number) => 1 - (1 - clamp(v)) ** 4;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
/** Repeatable noise, so two viewers see the same show. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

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
    g.addColorStop(0.12, `rgba(${colour}, 0.9)`);
    g.addColorStop(0.35, `rgba(${colour}, 0.24)`);
    g.addColorStop(1, `rgba(${colour}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    balls.set(colour, art);
  }
  return art;
}

function stamp(ctx: CanvasRenderingContext2D, colour: Colour, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(ball(colour), x - r, y - r, r * 2, r * 2);
}

/** A beam of light, wide and narrow ones over each other for a soft edge. Painted once and leaned. */
let beamArt: HTMLCanvasElement | undefined;
function beam() {
  if (beamArt) return beamArt;
  beamArt = document.createElement("canvas");
  beamArt.width = beamArt.height = 256;
  const c = beamArt.getContext("2d")!;
  const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "rgba(170, 200, 255, 0.05)");
  g.addColorStop(1, "rgba(90, 130, 255, 0)");
  c.fillStyle = g;
  for (const wide of [128, 108, 88, 68, 48, 30]) {
    c.beginPath();
    c.moveTo(125, 0);
    c.lineTo(128 - wide, 256);
    c.lineTo(128 + wide, 256);
    c.lineTo(131, 0);
    c.fill();
  }
  return beamArt;
}

/** The shape of the ground on a screen of this size, seen from the middle of the pitch. */
function ground(w: number, h: number) {
  const reach = w / 2;
  // A tall phone screen would stretch the stands, so their height follows the width.
  const rise = Math.min(h, Math.max(reach * 1.1, h * 0.55));
  const horizon = h * 0.7;
  const bend = (x: number) => (Math.abs(x - reach) / reach) ** 1.6;
  /** Row 0 is the roof, row 1 the touchline. */
  const row = (x: number, v: number) =>
    mix(horizon - rise * (0.17 + 0.42 * bend(x)), horizon + rise * (0.02 + 0.12 * bend(x)), v);
  const lamps = [-1, 1].flatMap((side) =>
    Array.from({ length: 5 }, (_, i) => {
      const x = reach + side * reach * (0.2 + i * 0.175);
      const size = Math.min(rise, w * 0.6) * (0.036 + i * 0.019);
      return { x, y: row(x, 0) - size * 0.35, size };
    })
  );
  return { reach, rise, horizon, bend, row, lamps };
}

/** Everything that does not move is painted once per size: sky, stands, people and grass. */
let painted: { key: string; art: HTMLCanvasElement } | undefined;
function stands(w: number, h: number) {
  const key = `${w}x${h}`;
  if (painted?.key === key) return painted.art;
  const art = document.createElement("canvas");
  const ratio = Math.max(w, h) > 1000 ? 1 : 1.5;
  art.width = w * ratio;
  art.height = h * ratio;
  const c = art.getContext("2d")!;
  c.scale(ratio, ratio);
  const { reach, rise, horizon, bend, row } = ground(w, h);
  const band = (from: number, to: number, fill: string | CanvasGradient) => {
    c.fillStyle = fill;
    c.beginPath();
    for (let i = 0; i <= 60; i++) c.lineTo((i / 60) * w, row((i / 60) * w, from));
    for (let i = 60; i >= 0; i--) c.lineTo((i / 60) * w, row((i / 60) * w, to));
    c.fill();
  };

  const sky = c.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#030820");
  sky.addColorStop(0.5, "#0a1f66");
  sky.addColorStop(1, "#2b5fd0");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 170; i++) {
    c.fillStyle = `rgba(215, 228, 255, ${0.15 + noise(i + 5) * 0.6})`;
    const size = 0.5 + noise(i + 900) * 1.3;
    c.fillRect(noise(i + 300) * w, noise(i + 600) * horizon * 0.6, size, size);
  }

  // Grass, mown in stripes that run away from us.
  const grass = c.createLinearGradient(0, horizon, 0, h);
  grass.addColorStop(0, "#3a8f55");
  grass.addColorStop(0.4, "#1b5a3c");
  grass.addColorStop(1, "#051a22");
  c.fillStyle = grass;
  c.fillRect(0, horizon - 2, w, h - horizon + 2);
  c.fillStyle = "rgba(200, 255, 215, 0.09)";
  for (let i = -11; i < 11; i += 2) {
    c.beginPath();
    c.moveTo(reach + i * w * 0.03, horizon);
    c.lineTo(reach + (i + 1) * w * 0.03, horizon);
    c.lineTo(reach + (i + 1) * w * 0.2, h);
    c.lineTo(reach + i * w * 0.2, h);
    c.fill();
  }
  c.strokeStyle = "rgba(255, 255, 255, 0.4)";
  c.lineWidth = Math.max(1, w / 900);
  c.beginPath();
  c.ellipse(reach, horizon + (h - horizon) * 0.42, w * 0.22, (h - horizon) * 0.2, 0, 0, Math.PI * 2);
  c.moveTo(0, horizon + (h - horizon) * 0.42);
  c.lineTo(w, horizon + (h - horizon) * 0.42);
  c.stroke();

  const shade = c.createLinearGradient(0, horizon - rise * 0.6, 0, horizon + rise * 0.1);
  shade.addColorStop(0, "#060c2e");
  shade.addColorStop(1, "#122463");
  band(0, 1, shade);
  // Every seat is taken; the near ones at the sides are the big ones.
  const seats = Math.min(11000, Math.round((w * h) / 75));
  for (let i = 0; i < seats; i++) {
    const x = noise(i * 0.731) * w;
    const v = 0.07 + noise(i * 0.419 + 0.37) * 0.91;
    if ((v > 0.36 && v < 0.47) || (v > 0.69 && v < 0.75)) continue;
    const size = (0.8 + bend(x) * 1.9) * Math.max(0.8, reach / 800);
    const who = noise(i * 0.297 + 0.71);
    c.fillStyle =
      who > 0.93
        ? "rgba(255, 255, 255, 0.8)"
        : who > 0.65
          ? "rgba(190, 200, 235, 0.45)"
          : who > 0.55
            ? "rgba(170, 130, 255, 0.45)"
            : "rgba(88, 130, 235, 0.5)";
    c.fillRect(x, row(x, v), size, size * 1.35);
  }
  // The lit edges of the tiers, and the boards round the pitch.
  band(0.38, 0.393, "#4f8dff");
  band(0.71, 0.72, "#4f8dff");
  band(0.965, 1.005, "#1c46c9");
  band(0.965, 0.972, "#a9c8ff");
  band(0, 0.035, "#01030f");
  painted = { key, art };
  return art;
}

/** When each pair of lamps strikes, from the far end towards us. */
const STRIKE = [0.17, 0.68, 1.2, 1.71, 2.74];
/** After the choir the ground is a little brighter than with every lamp on. */
const AFTER = STRIKE.length + 1;

/**
 * The ground with its first `pairs` of lamps on. Each of these is painted once and then only
 * copied, so a slow phone never draws the same light again in every frame.
 */
const nights = new Map<string, HTMLCanvasElement>();
function night(w: number, h: number, pairs: number) {
  const size = `${w}x${h}:`;
  const known = nights.get(size + pairs);
  if (known) return known;
  for (const key of nights.keys()) if (!key.startsWith(size)) nights.delete(key);
  const day = stands(w, h);
  const art = document.createElement("canvas");
  art.width = day.width;
  art.height = day.height;
  const c = art.getContext("2d", { alpha: false })!;
  c.drawImage(day, 0, 0);
  c.scale(day.width / w, day.height / h);
  const lit = Math.min(1, pairs / STRIKE.length);
  c.globalAlpha = pairs === AFTER ? 0.17 : mix(0.93, 0.3, lit);
  c.fillStyle = "#01030f";
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "lighter";
  ground(w, h).lamps.forEach((lamp, i) => {
    if (i % STRIKE.length >= pairs) return;
    // Its beam leans towards the middle of the pitch.
    c.save();
    c.transform(lamp.size * 14, 0, (w / 2 - lamp.x) * 0.75, (h - lamp.y) * 0.82, lamp.x, lamp.y);
    c.globalAlpha = 1;
    c.drawImage(beam(), -0.5, 0, 1, 1);
    c.restore();
    stamp(c, BLUE, lamp.x, lamp.y, lamp.size * 3.4, 0.5);
    stamp(c, WHITE, lamp.x, lamp.y, lamp.size * 1.5, 1);
  });
  nights.set(size + pairs, art);
  return art;
}

/** Paints everything the opening copies, so no beat has to wait for it. */
export function prepareIntro(w: number, h: number) {
  for (let pairs = 0; pairs <= AFTER; pairs++) night(w, h, pairs);
}

/** Phones held up in the stands. */
const PHONES = Array.from({ length: 90 }, (_, i) => ({
  x: noise(i + 11),
  v: 0.08 + noise(i + 211) * 0.86,
  phase: noise(i + 411) * 6.28,
  pace: 1.2 + noise(i + 611) * 3,
}));
const SPARKS = Array.from({ length: 130 }, (_, i) => ({
  angle: noise(i + 10) * Math.PI * 2,
  speed: 0.1 + noise(i + 200) * 0.7,
  size: 1 + noise(i + 400) * 2.2,
  life: 0.8 + noise(i + 600) * 1.8,
  colour: [WHITE, BLUE, GOLD, VIOLET][Math.floor(noise(i + 800) * 4)],
}));
const GLITTER = Array.from({ length: 90 }, (_, i) => ({
  x: noise(i + 1000),
  y: noise(i + 1200),
  speed: 0.05 + noise(i + 1400) * 0.09,
  size: 1.5 + noise(i + 1600) * 3,
  phase: noise(i + 1800) * 6.28,
  gold: noise(i + 2000) > 0.7,
}));

/** How many times the stars have halved by now; between beats this holds still. */
const halved = (t: number) => HALVE.reduce((sum, at) => sum + smooth((t - at + 0.3) / 0.3), 0);
/** The ring's size and the stars' size after each halving. */
const RING = [1, 0.86, 0.7, 0.55, 0.42, 0];
const SIZE = [0.085, 0.12, 0.165, 0.225, 0.3, 0.42];
const at = (list: number[], step: number) => {
  const i = Math.min(list.length - 2, Math.floor(step));
  return mix(list[i], list[i + 1], step - i);
};

/** A five-pointed star of glass: two tones a facet, and a bright rim. */
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number, flip: number, alpha: number) {
  if (r < 0.6 || alpha <= 0.01) return;
  const points = Array.from({ length: 10 }, (_, k) => {
    const a = (k * Math.PI) / 5 - Math.PI / 2 + turn;
    const reach = k % 2 ? r * 0.44 : r;
    return [x + Math.cos(a) * reach * flip, y + Math.sin(a) * reach];
  });
  for (let k = 0; k < 10; k++) {
    const [a, b] = [points[k], points[(k + 1) % 10]];
    ctx.globalAlpha = alpha * (k % 2 ? 0.3 : 0.72);
    ctx.fillStyle = k % 2 ? "#5b86ff" : k < 5 ? "#dbe7ff" : "#a8c1ff";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(0.7, r * 0.035);
  ctx.beginPath();
  points.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.stroke();
}

/**
 * One frame of the opening, `t` seconds into the music.
 * `focus` is how far down the screen the last star breaks, where the page stands its trophy.
 */
export function drawIntro(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, focus = 0.36) {
  const since = t - CHOIR_AT;
  const beat = BEATS.reduce((sum, on) => (t < on ? sum : sum + Math.exp((on - t) * 7)), 0) * (since < 0 ? 1 : 0);
  const [cx, cy] = [w / 2, h * mix(0.46, focus, smooth((since + 1.4) / 1.4))];
  const burst = since < 0 ? 0 : Math.exp(-since * 2.4);
  const { rise, row, lamps } = ground(w, h);

  const glow = (colour: Colour, x: number, y: number, r: number, alpha: number) => stamp(ctx, colour, x, y, r, alpha);

  // ---- The ground. The camera falls back slowly until the whole of it is in view ----
  const near = 1 + 0.22 * (1 - smooth(t / (CHOIR_AT + 0.6))) + beat * 0.006;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.translate(w / 2, h * 0.7);
  ctx.scale(near, near);
  ctx.translate(-w / 2, -h * 0.7);
  // The lamps strike two by two, each pair on a beat: a flash, a flicker, then steady light.
  const struck = STRIKE.filter((on) => t >= on).length;
  const s = t - (STRIKE[struck - 1] ?? 0);
  const power = s < 0.08 ? 1 : s < 0.16 ? 0.35 : mix(0.55, 1, clamp((s - 0.16) * 3));
  const [from, to, shown] =
    since > 0 ? [AFTER - 1, AFTER, 1 - Math.exp(-since * 1.5)] : [Math.max(0, struck - 1), struck, power];
  if (shown < 0.99) ctx.drawImage(night(w, h, from), 0, 0, w, h);
  ctx.globalAlpha = shown < 0.99 ? shown : 1;
  ctx.drawImage(night(w, h, to), 0, 0, w, h);
  const lit = Math.min(1, to / STRIKE.length);
  // The show is over; only the last picture is worth its memory.
  if (to === AFTER && shown >= 0.99) for (const key of nights.keys()) if (!key.endsWith(`:${AFTER}`)) nights.delete(key);

  ctx.globalCompositeOperation = "lighter";
  if (burst > 0.02) for (const lamp of lamps) glow(WHITE, lamp.x, lamp.y, lamp.size * 2.2, burst * 0.6);
  for (const phone of PHONES) {
    const flash = Math.max(0, Math.sin(t * phone.pace + phone.phase)) ** 12;
    const size = rise * (0.006 + Math.abs(phone.x - 0.5) * 0.018);
    glow(WHITE, phone.x * w, row(phone.x * w, phone.v), size, flash * (0.35 + 0.65 * lit));
  }
  ctx.restore();

  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  const unit = Math.min(w * 0.46, h * 0.4);

  if (since < 0) {
    // ---- The stars ----
    const step = halved(t);
    const spin = t * 0.45 + smooth((t - 1.2) / 3.6) * 2.4;
    const ring = unit * at(RING, step);
    const size = unit * at(SIZE, step) * (1 + beat * 0.05);
    const whole = Math.min(HALVE.length - 1, Math.floor(step));
    const part = step - whole;
    glow(BLUE, cx, cy, unit * (1.1 + beat * 0.12), 0.24 + 0.4 * (step / HALVE.length) + beat * 0.06);

    const drawn = Array.from({ length: STARS }, (_, i) => i)
      // Those already joined are one star; of a pair that is joining both are seen.
      .filter((i) => i % 2 ** whole === 0)
      .map((i) => {
        const slot = (level: number) => ((Math.floor(i / 2 ** level) + 0.5) * 2 ** level) / STARS;
        const angle = mix(slot(whole), slot(whole + 1), part) * Math.PI * 2 + spin;
        const arrive = easeOut((t - 0.15 - noise(i + 70) * 0.9) / 1.3);
        const out = ring + (1 - arrive) * unit * (2 + noise(i + 90) * 2);
        const depth = Math.sin(angle);
        return {
          i,
          x: cx + Math.cos(angle) * out,
          y: cy + depth * out * 0.42,
          depth,
          arrive,
          // The one that goes out fades into the one that goes on.
          stays: (i / 2 ** whole) % 2 === 0 ? 1 : 1 - part,
        };
      })
      .sort((a, b) => a.depth - b.depth);
    for (const s of drawn) {
      const scale = size * (1 + s.depth * 0.28);
      // The far side of the ring is dimmer, but the two of the final are equals.
      const alpha = s.arrive * s.stays * mix(0.62 + 0.38 * s.depth, 1, smooth((step - 2.5) / 1.5));
      glow(s.i % 3 ? BLUE : VIOLET, s.x, s.y, scale * 2.4, alpha * 0.5);
      const flip = mix(0.55 + 0.45 * Math.cos(t * 1.8 + s.i * 1.3), 1, smooth((step - 2.5) / 1.5));
      star(ctx, s.x, s.y, scale, Math.sin(t * 0.9 + s.i) * 0.25, flip, alpha);
    }
    const flare = clamp((since + 0.16) / 0.16);
    glow(WHITE, cx, cy, unit * 1.4 * flare, flare);
  } else {
    // ---- The last star breaks open ----
    glow(BLUE, cx, cy, Math.min(w, h) * (0.5 + burst * 0.8), 0.5 + burst * 0.5);
    glow(WHITE, cx, cy, Math.min(w, h) * (0.2 + burst * 0.6), 0.16 + burst * 0.6);
    ctx.globalAlpha = 0.34 * Math.exp(-since * 7);
    ctx.fillStyle = "#e6efff";
    ctx.fillRect(0, 0, w, h);

    const wave = since / 1.1;
    if (wave < 1) {
      ctx.strokeStyle = "#bcd2ff";
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.7 * (1 - wave);
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.75 * easeOut(wave), w * 0.3 * easeOut(wave), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const s of SPARKS) {
      const left = 1 - since / s.life;
      if (left <= 0) continue;
      const reach = s.speed * Math.min(w, h) * easeOut(since / s.life);
      glow(s.colour, cx + Math.cos(s.angle) * reach, cy + Math.sin(s.angle) * reach + since * since * 40, s.size * 4, left);
    }
    // Silver paper drifts down through the light.
    ctx.globalCompositeOperation = "source-over";
    for (const g of GLITTER) {
      const y = ((g.y + since * g.speed) % 1.1) * h - 10;
      const turn = Math.abs(Math.sin(since * 3 + g.phase));
      ctx.globalAlpha = 0.6 * clamp(since * 2);
      ctx.fillStyle = g.gold ? "#ffd98a" : "#dfe9ff";
      ctx.fillRect(g.x * w + Math.sin(since + g.phase) * 16, y, g.size, g.size * (0.3 + turn * 1.4));
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
