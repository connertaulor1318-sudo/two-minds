/**
 * The burn scene model. It is plain maths, so it runs in the UI thread worklet.
 * The same numbers drive the char front, the cracks, the dissolve holes and the
 * ash, ember and smoke particles. Nothing here is random at draw time: the
 * whole scene is generated once with a fixed seed, so every frame is smooth.
 */

/** Full length of the effect, in ms. */
export const BURN_DURATION = 3200;
/** Extra canvas space around the card, so ash can fly off the card. */
export const BLEED = 280;

export const BURN_START = 180;
export const BURN_END = 1650;
export const ASH_START = 1770;
export const BLOW_START = 2350;
export const CARD_FADE_START = 1580;
export const CARD_FADE_END = 1730;

export interface BurnParticle {
  /** Spawn point on the card. */
  sx: number;
  sy: number;
  /** Spawn time and lifetime, in ms. */
  t0: number;
  life: number;
  size: number;
  rot0: number;
  spin: number;
  /** Initial burst speed, px/s. */
  vx: number;
  vy: number;
  /** Drag (1/s), steady acceleration (px/s2), wind (unit vector and px/s). */
  drag: number;
  gy: number;
  wx: number;
  wy: number;
  windA: number;
  wdelay: number;
  /** Turbulence amplitude (px), frequency (rad/s), phase. */
  turb: number;
  freq: number;
  ph: number;
  alpha: number;
  /** 0..1: picks the ash shade or the ember colour. */
  shade: number;
}

export interface BurnCrack {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x3: number;
  y3: number;
  /** Time when the front reaches the crack. */
  tArrive: number;
}

export interface BurnHole {
  cx: number;
  cy: number;
  r: number;
  /** Rotation in degrees. */
  angle: number;
  t0: number;
  dur: number;
}

export interface BurnGrit {
  x: number;
  y: number;
  r: number;
  tArrive: number;
}

export interface BurnScene {
  grit: BurnGrit[];
  ash: BurnParticle[];
  embers: BurnParticle[];
  smoke: BurnParticle[];
  shimmer: BurnParticle[];
  cracks: BurnCrack[];
  holes: BurnHole[];
  scale: number;
}

function ease(p: number): number {
  return p * p * (3 - 2 * p);
}

/** Leading edge of the burn front at height y for progress p (0..1). */
export function frontAt(y: number, p: number, w: number, h: number): number {
  return -0.42 * w + ease(p) * 1.52 * w + (1 - y / h) * 0.22 * w;
}

/** Time when the burn front first reaches the point (x, y). */
export function timeFrontPasses(x: number, y: number, w: number, h: number): number {
  const target = (x + 0.43 * w - (1 - y / h) * 0.22 * w) / (1.52 * w);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (ease(mid) < target) lo = mid;
    else hi = mid;
  }
  return BURN_START + ((lo + hi) / 2) * (BURN_END - BURN_START);
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function blank(wx: number, wy: number): BurnParticle {
  return {
    sx: 0,
    sy: 0,
    t0: 0,
    life: 1000,
    size: 2,
    rot0: 0,
    spin: 0,
    vx: 0,
    vy: 0,
    drag: 1.8,
    gy: 0,
    wx,
    wy,
    windA: 1700,
    wdelay: 0,
    turb: 10,
    freq: 3,
    ph: 0,
    alpha: 1,
    shade: 0.5,
  };
}

/** Build the full burn scene for a card of the given size. */
export function buildBurnScene(w: number, h: number): BurnScene {
  const rnd = makeRng(0x51f15e);
  const width = Math.max(1, w);
  const height = Math.max(1, h);
  const scale = Math.min(1.25, Math.max(0.85, width / 350));

  const windAngle = (r: number) => -0.52 + (r - 0.5) * 0.34;

  const ash: BurnParticle[] = [];
  const embers: BurnParticle[] = [];
  const smoke: BurnParticle[] = [];
  const shimmer: BurnParticle[] = [];

  // Soot specks that lift off the front while it burns.
  for (let i = 0; i < 56; i += 1) {
    const p = 0.04 + rnd() * 0.9;
    const sy = rnd() * height;
    const ang = windAngle(rnd());
    const pt = blank(Math.cos(ang), Math.sin(ang));
    pt.sx = frontAt(sy, p, width, height) + (rnd() - 0.5) * 26;
    pt.sy = sy;
    pt.t0 = BURN_START + p * (BURN_END - BURN_START) + rnd() * 110;
    pt.life = 380 + rnd() * 520;
    pt.size = (1.1 + rnd() * 1.6) * scale;
    pt.rot0 = rnd() * 6.283;
    pt.spin = (rnd() - 0.5) * 14;
    pt.vx = 6 + rnd() * 34;
    pt.vy = -24 - rnd() * 58;
    pt.drag = 1.7 + rnd() * 1.2;
    pt.gy = -12 - rnd() * 18;
    pt.windA = 1850 + rnd() * 700;
    pt.wdelay = 0.05 + rnd() * 0.18;
    pt.turb = 5 + rnd() * 12;
    pt.freq = 3 + rnd() * 3;
    pt.ph = rnd() * 6.283;
    pt.alpha = 0.5 + rnd() * 0.3;
    pt.shade = rnd() * 0.35;
    ash.push(pt);
  }

  // Fine ash flakes that break out of the char as it collapses.
  for (let i = 0; i < 150; i += 1) {
    const sx = rnd() * width;
    const sy = rnd() * height;
    const ang = windAngle(rnd());
    const pt = blank(Math.cos(ang), Math.sin(ang));
    const tPass = timeFrontPasses(sx, sy, width, height);
    let t0 = Math.max(ASH_START + rnd() * 440, tPass + 160 + rnd() * 380);
    if (t0 > 2600) t0 = 2600 - rnd() * 280;
    pt.sx = sx;
    pt.sy = sy;
    pt.t0 = t0;
    pt.life = Math.max(
      320,
      Math.min(1150 + rnd() * 1250, BURN_DURATION - t0 - 30),
    );
    pt.size = (0.9 + rnd() * 2.0) * scale;
    pt.rot0 = rnd() * 6.283;
    pt.spin = (rnd() - 0.5) * 11;
    pt.vx = (rnd() - 0.4) * 60;
    pt.vy = -10 - rnd() * 45;
    pt.drag = 1.7 + rnd() * 1.3;
    pt.gy = 26 + rnd() * 50;
    pt.windA = 1950 + rnd() * 950;
    pt.wdelay = rnd() * 0.16;
    pt.turb = 8 + rnd() * 22;
    pt.freq = 2 + rnd() * 3;
    pt.ph = rnd() * 6.283;
    pt.alpha = 0.52 + rnd() * 0.26;
    pt.shade = rnd();
    ash.push(pt);
  }

  // Small glowing embers that crackle along the burn front.
  for (let i = 0; i < 58; i += 1) {
    const p = 0.04 + rnd() * 0.9;
    const sy = rnd() * height;
    const ang = windAngle(rnd());
    const pt = blank(Math.cos(ang), Math.sin(ang));
    pt.sx = frontAt(sy, p, width, height) + (rnd() - 0.5) * 22;
    pt.sy = sy;
    pt.t0 = BURN_START + p * (BURN_END - BURN_START) + rnd() * 90;
    pt.life = 420 + rnd() * 700;
    pt.size = (0.95 + rnd() * 1.45) * scale;
    pt.vx = (rnd() - 0.2) * 40;
    pt.vy = -30 - rnd() * 70;
    pt.drag = 1.4 + rnd() * 1.0;
    pt.gy = -22 - rnd() * 34;
    pt.windA = 1750 + rnd() * 800;
    pt.wdelay = rnd() * 0.14;
    pt.turb = 6 + rnd() * 16;
    pt.freq = 3 + rnd() * 4;
    pt.ph = rnd() * 6.283;
    pt.alpha = 0.82 + rnd() * 0.18;
    pt.shade = rnd();
    embers.push(pt);
  }

  // Last embers that float off with the gust.
  for (let i = 0; i < 18; i += 1) {
    const ang = windAngle(rnd());
    const pt = blank(Math.cos(ang), Math.sin(ang));
    pt.sx = rnd() * width;
    pt.sy = rnd() * height;
    pt.t0 = 2060 + rnd() * 600;
    pt.life = Math.max(420, BURN_DURATION - pt.t0 - 20);
    pt.size = (0.85 + rnd() * 1.25) * scale;
    pt.vx = (rnd() - 0.3) * 30;
    pt.vy = -22 - rnd() * 52;
    pt.drag = 1.5;
    pt.gy = -18;
    pt.windA = 1750 + rnd() * 650;
    pt.wdelay = 0.02 + rnd() * 0.16;
    pt.turb = 6 + rnd() * 14;
    pt.freq = 3 + rnd() * 3;
    pt.ph = rnd() * 6.283;
    pt.alpha = 0.78 + rnd() * 0.22;
    pt.shade = rnd();
    embers.push(pt);
  }

  // Thin smoke wisps that rise while the card collapses.
  for (let i = 0; i < 24; i += 1) {
    const ang = windAngle(rnd());
    const pt = blank(Math.cos(ang), Math.sin(ang) * 0.7);
    pt.sx = rnd() * width;
    pt.sy = rnd() * height;
    pt.t0 = 950 + rnd() * 1450;
    pt.life = Math.max(
      500,
      Math.min(1350 + rnd() * 900, BURN_DURATION - pt.t0 - 20),
    );
    pt.size = (5 + rnd() * 9) * scale;
    pt.vx = 4 + rnd() * 18;
    pt.vy = -28 - rnd() * 50;
    pt.drag = 1.0 + rnd() * 0.4;
    pt.gy = -14;
    pt.windA = 1400 + rnd() * 650;
    pt.wdelay = rnd() * 0.12;
    pt.turb = 10 + rnd() * 18;
    pt.freq = 1 + rnd() * 1.5;
    pt.ph = rnd() * 6.283;
    pt.alpha = 0.07 + rnd() * 0.07;
    pt.shade = rnd();
    smoke.push(pt);
  }

  // Soft heat shimmer streaks that lift off the hot edge.
  for (let i = 0; i < 16; i += 1) {
    const p = 0.08 + rnd() * 0.8;
    const sy = rnd() * height;
    const ang = windAngle(rnd());
    const pt = blank(Math.cos(ang), Math.sin(ang) * 0.6);
    pt.sx = frontAt(sy, p, width, height) + (rnd() - 0.5) * 16;
    pt.sy = sy;
    pt.t0 = BURN_START + p * (BURN_END - BURN_START);
    pt.life = 380 + rnd() * 260;
    pt.size = (6 + rnd() * 5) * scale;
    pt.vx = 8;
    pt.vy = -55 - rnd() * 45;
    pt.drag = 1.2;
    pt.gy = -20;
    pt.windA = 1450 + rnd() * 450;
    pt.wdelay = 0.03 + rnd() * 0.1;
    pt.turb = 6 + rnd() * 10;
    pt.freq = 2.5 + rnd() * 2;
    pt.ph = rnd() * 6.283;
    pt.alpha = 0.05 + rnd() * 0.05;
    shimmer.push(pt);
  }

  // Glowing cracks in the char.
  const cracks: BurnCrack[] = [];
  for (let i = 0; i < 26; i += 1) {
    const x = 6 + rnd() * (width - 12);
    const y = 6 + rnd() * (height - 12);
    const dx1 = (rnd() - 0.5) * 8;
    const dy1 = 3 + rnd() * 5;
    const dx2 = (rnd() - 0.5) * 8;
    const dy2 = 3 + rnd() * 5;
    cracks.push({
      x1: x,
      y1: y,
      x2: x + dx1,
      y2: y + dy1,
      x3: x + dx1 + dx2,
      y3: y + dy1 + dy2,
      tArrive: timeFrontPasses(x, y, width, height),
    });
  }

  // Holes that open in the char as it breaks into ash.
  const holes: BurnHole[] = [];
  for (let i = 0; i < 124; i += 1) {
    const cx = rnd() * width;
    const cy = rnd() * height;
    const tPass = timeFrontPasses(cx, cy, width, height);
    holes.push({
      cx,
      cy,
      r: (24 + rnd() * 52) * scale,
      angle: rnd() * 180,
      dur: 400 + rnd() * 380,
      t0: Math.max(ASH_START + rnd() * 420, tPass + 170 + rnd() * 380),
    });
  }

  // Fine soot grain on the charred paper.
  const grit: BurnGrit[] = [];
  for (let i = 0; i < 150; i += 1) {
    const x = rnd() * width;
    const y = rnd() * height;
    grit.push({
      x,
      y,
      r: (0.6 + rnd() * 1.3) * scale,
      tArrive: timeFrontPasses(x, y, width, height) + 40 + rnd() * 120,
    });
  }

  return { grit, ash, embers, smoke, shimmer, cracks, holes, scale };
}
