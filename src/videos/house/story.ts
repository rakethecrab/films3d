// "Betty Lou Oliver": timeline. Every cut and beat is keyed to the narration's word onsets (words.json).
// Sets in one three.js world, far apart:
//   CITY   foggy New York at the origin: the Empire State Building (ESB) + blocks, the B-25, the 86th-floor deck
//   SHAFT  the elevator shaft at x = 600 (pit at y = 0, machine room at the top), the car moves inside it
//   CORR   the 80th-floor corridor / lobby at x = -600 (marble floor, brass elevator doors, CAR 6, the plaque)
import WORDS from "./words.json";
import type { LightName } from "./lights";

export const FPS = 30;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const easeIn = (u: number) => clamp01(u) ** 2;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const WS: { w: string; s: number; e: number }[] = WORDS as { w: string; s: number; e: number }[];
export const W = (i: number) => WS[i].s;
export const WF = (i: number, lead = 2) => Math.max(0, Math.round(W(i) * FPS) - lead);
export const TOTAL = Math.ceil((WS[WS.length - 1].e + 0.45) * FPS);

export type SetName = "car" | "shaft" | "city" | "corr";
export type ShotDef = { id: number; a: number; b: number; light: LightName; set: SetName };
const CUTS = [0, 6, 11, 13, 16, 18, 26, 31, 39, 42, 49, 53, 55, 61, 66, 78, 91, 96, 99, 109, 113, 115, 119];
const SETS: SetName[] = ["car", "car", "car", "shaft", "car", "city", "city", "corr", "corr", "corr", "car", "shaft", "car", "shaft", "shaft", "shaft",
  "shaft", "car", "corr", "car", "city", "corr", "car"];
const LIGHT: LightName[] = ["cabin", "cabin", "cabin", "shaft", "cabin", "fog", "fog", "dust", "dust", "dust", "cabin", "shaft", "cabin", "shaft", "shaft",
  "shaft", "shaft", "dim", "day", "day", "day", "day", "cabin"];
export const SHOTS: ShotDef[] = CUTS.map((wi, k) => ({
  id: k + 1, a: k === 0 ? 0 : WF(wi, 3), b: k + 1 < CUTS.length ? WF(CUTS[k + 1], 3) : TOTAL, light: LIGHT[k], set: SETS[k],
}));
export const XFADE: Record<number, number> = {};
export const FLASH_AT = SHOTS[5].a;  // white flash + rewind into the flashback
export const REWIND = [SHOTS[5].a, SHOTS[5].a + 14] as const;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
// ---------------- transitions (house v2) ----------------
// ~25 % of cuts should be a slide wipe or whip pan of 6 frames; the rest hard cuts. Keyed by the INCOMING shot id.
//   slide: the new shot pushes the old one off screen (dir 1 = new comes from the right)
//   whip:  both shots smear sideways with motion blur (a fast pan between them)
export type TransKind = "slide" | "whip";
export const TRANS: Record<number, { kind: TransKind; dir: 1 | -1; n?: number }> = {
  4: { kind: "whip", dir: 1 }, 8: { kind: "slide", dir: 1 }, 10: { kind: "slide", dir: -1 }, 15: { kind: "whip", dir: -1 }, 20: { kind: "slide", dir: 1 },
};
export type Layer = { id: number; alpha: number; x: number; blur: number };
/** layers to draw at frame f: one shot, or two during a transition (x = horizontal offset in frame widths) */
export const layersAt = (f: number): Layer[] => {
  for (const [k, tr] of Object.entries(TRANS)) {
    const id = Number(k), s = SHOTS[id - 1];
    if (!s || id < 2) continue;
    const n = tr.n ?? 6, f0 = s.a - Math.floor(n / 2);
    if (f < f0 || f >= f0 + n) continue;
    const u = smooth((f - f0 + 0.5) / n), d = tr.dir;
    if (tr.kind === "slide") return [{ id: id - 1, alpha: 1, x: -d * u, blur: 0 }, { id, alpha: 1, x: d * (1 - u), blur: 0 }];
    const bl = 26 * Math.sin(Math.PI * u); // whip: blur peaks mid-transition
    return [{ id: id - 1, alpha: 1, x: -d * 0.6 * u, blur: bl }, { id, alpha: u > 0.5 ? 1 : 0, x: d * 0.6 * (1 - u), blur: bl }];
  }
  return [{ id: shotAt(f).id, alpha: 1, x: 0, blur: 0 }];
};
/** a locked shot with a slow push-in: the camera travels `k` (default 10 %) of the way toward `look` over the shot */
export const pushIn = (id: number, t: number, pos: V3, look: V3, fov = 45, roll = 0, k = 0.1): { pos: V3; look: V3; fov: number; roll: number } => {
  const s = SHOTS[id - 1], u = clamp01((t - s.a / FPS) / Math.max(0.1, (s.b - s.a) / FPS)), e = k * (u * u * (3 - 2 * u) * 0.35 + u * 0.65);
  return { pos: [pos[0] + (look[0] - pos[0]) * e, pos[1] + (look[1] - pos[1]) * e, pos[2] + (look[2] - pos[2]) * e], look, fov, roll: (roll * Math.PI) / 180 };
};
/** black overlay 0..1: the lights in car 6 flicker as it drops; the dark after the crash */
export const darkAt = (f: number): number => {
  const t = f / FPS, id = shotAt(f).id;
  if (id === 18) { const a = SHOTS[17].a / FPS; return t < a + 0.35 ? 1 : t < W(97) - 0.1 ? 0.55 : 0.25 * (1 - clamp01((t - W(97)) / 0.6)); }
  if (id === 17) { const hit = W(92) - 0.03; return t > hit + 1.0 ? clamp01((t - hit - 1.0) / 0.4) : 0; }
  return 0;
};

// ---------------- set anchors ----------------
export const FH = 3.75;                       // floor height (m)
export const IMPACT: V3 = [0, 79 * FH + 1.5, -14.2]; // the 79th floor, north face
export const SH: V3 = [600, 0, 0];            // shaft (pit floor centre)
export const SHW = 1.3;                       // shaft half width
export const CAR = { hx: 0.85, hz: 0.8, h: 2.4 }; // car half sizes / height (door on +z)
export const SH_TOP = 300;                    // machine room floor
export const CO: V3 = [-600, 0, 0];           // corridor origin; doors on the z = -2 wall
export const DOOR_A = -2.2, DOOR_B = 2.4;     // door centres along x (A = her car, B = CAR 6)
export const DECK: V3 = [6, 86 * FH + 0.3, 10.0];     // where she stands on the observation deck

/** car position (pit centre at y = 0) per shot */
export const carY = (id: number, t: number): number => {
  switch (id) {
    case 4: { const t0 = SHOTS[3].a / FPS; return 150 - 9 * (t - t0) ** 2 - 2 * (t - t0); }
    case 14: { const t0 = SHOTS[13].a / FPS; return 140 - 20 * (t - t0); }
    case 15: return 60;
    case 16: { const t0 = SHOTS[15].a / FPS, T = SHOTS[15].b / FPS - t0, u = clamp01((t - t0) / T); return 1.3 + 13 * (1 - easeOut(u)); }
    case 17: {
      const hit = W(92) - 0.03, t0 = SHOTS[16].a / FPS;
      if (t < hit) return 1.15 + 3.2 * (1 - clamp01((t - t0) / (hit - t0))) ** 1.4;
      const k = t - hit; return 1.15 + 0.35 * Math.abs(Math.sin(k * 9)) * Math.exp(-k * 5);
    }
    case 12: return 120;
  }
  return 150;
};
/** coil of broken cable in the pit: 0..1 piled */
export const coilAt = (id: number, t: number) => id === 15 ? clamp01((t - SHOTS[14].a / FPS + 0.2) / 3.4) * 0.85 + 0.15 : id >= 16 && id <= 18 ? 1 : 0;
/** the B-25: position + heading (it flies toward +z) */
export const planeAt = (id: number, t: number): V3 | null => {
  if (id === 6) { const t0 = SHOTS[5].a / FPS; return [IMPACT[0] - 18 + (t - t0) * 2, IMPACT[1] + 6 - (t - t0) * 1.5, IMPACT[2] - 330 + (t - t0) * 85]; }
  if (id === 7) { const hit = W(26) + 0.25, d = (hit - t) * 85; return t < hit ? [IMPACT[0] - 4 + d * 0.02, IMPACT[1] + 1 + d * 0.015, IMPACT[2] - 6 - d] : null; }
  return null;
};
export const IMPACT_T = () => W(26) + 0.25;
/** the floor dial: floor shown (1..102) */
export const dialAt = (id: number, t: number) => {
  if (id === 2) { const u = clamp01((t - SHOTS[1].a / FPS - 0.2) / 1.25); return 75 - 38 * u * u + 0.6 * Math.sin(t * 40); }
  if (id === 20) { const u = clamp01((t - SHOTS[19].a / FPS) / 1.0); return 1 + 85 * easeOut(u); }
  if (id === 1 || id === 23) return 79 + 0.8 * Math.sin(t * 33);
  if (id === 3 || id === 5) return 60 + 3 * Math.sin(t * 23);
  return 80;
};
/** stretcher position (corridor) per shot */
export const stretcherAt = (id: number, t: number): V3 | null => {
  if (id === 9) return [CO[0] - 0.2, 0, CO[2] + 0.2];
  if (id === 10) { const t0 = SHOTS[9].a / FPS; return [CO[0] + lerp(0.2, DOOR_B, smooth((t - t0) / 1.6)), 0, CO[2] + lerp(0.6, -2.4, smooth((t - t0 - 0.5) / 1.4))]; }
  return null;
};
/** door opening 0..1 (A, B) */
export const doorsAt = (id: number, t: number): [number, number] => {
  if (id === 8) return [easeOut((t - W(31) + 0.1) / 0.15), 0];
  if (id === 9) return [1, 0.6];
  if (id === 10) return [0.9, 1];
  if (id === 19) { const tc = W(106); return [t < tc ? 1 : 1 - smooth((t - tc - 0.3) / 0.9), 0]; }
  if (id === 22) return [0, 0];
  return [0, 0];
};

// ---------------- cameras ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Key = { t: number; dur?: number; pos: V3; look: V3; fov?: number; roll?: number; ease?: (u: number) => number };
const keyed = (keys: Key[], t: number, creep = 0.0045): Cam => {
  let pos = keys[0].pos, look = keys[0].look, fov = keys[0].fov ?? 40, roll = keys[0].roll ?? 0, hold = keys[0].t;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t < k.t) break;
    const u = k.dur ? (k.ease ?? glide)((t - k.t) / k.dur) : 1;
    pos = lerp3(pos, k.pos, u); look = lerp3(look, k.look, u); fov = lerp(fov, k.fov ?? fov, u); roll = lerp(roll, k.roll ?? roll, u);
    hold = k.t + (k.dur ?? 0);
  }
  const ht = Math.max(0, t - hold), d = Math.min(0.35, ht * FPS * creep);
  pos = lerp3(pos, look, d * 0.25);
  return { pos, look, fov, roll: (roll * Math.PI) / 180 };
};
const ts = (i: number) => SHOTS[i - 1].a / FPS;
/** a point inside the car (car-local; floor at y = 0, door on +z) */
export const C = (id: number, t: number, x: number, y: number, z: number): V3 => [SH[0] + x, carY(id, t) + y, SH[2] + z];
const P = (x: number, y: number, z: number): V3 => [SH[0] + x, y, SH[2] + z];
const K = (x: number, y: number, z: number): V3 => [CO[0] + x, y, CO[2] + z];
/** where she stands in the car (facing the camera, her back to the door) */
export const BETTY_CAR: [number, number, number] = [0.05, 0, 0.32];
const HOOK = (id: number, t0: number, t: number): Cam => {
  const c = keyed([
    { t: t0, pos: [0.12, 1.42, -0.55], look: [0.0, 1.55, 0.6], fov: 54, roll: -4 },
    { t: t0 + 0.05, dur: 1.4, pos: [0.06, 1.4, -0.42], look: [0.0, 1.6, 0.6], fov: 52, roll: 3 },
  ], t, 0.006);
  return { ...c, pos: C(id, t, ...c.pos), look: C(id, t, ...c.look) };
};
const inCar = (id: number, keys: Key[], t: number, creep?: number): Cam => {
  const c = keyed(keys, t, creep);
  return { ...c, pos: C(id, t, ...c.pos), look: C(id, t, ...c.look) };
};

export const camAt = (id: number, f: number): Cam => {
  const t = f / FPS, t0 = ts(id);
  switch (id) {
    case 1: return HOOK(1, 0, t);
    case 23: return HOOK(23, t0, t);
    case 2: return inCar(2, [ // looking up at the floor dial above the door
      { t: t0, pos: [0.0, 1.55, -0.2], look: [0.0, 2.12, 0.79], fov: 44, roll: 3 },
      { t: t0 + 0.05, dur: 0.3, ease: easeOut, pos: [0.0, 1.75, 0.15], look: [0.0, 2.12, 0.79], fov: 34, roll: -3 },
    ], t, 0.006);
    case 3: return inCar(3, [ // she grabs the rail, the hat flies off
      { t: t0, pos: [-0.35, 1.25, -0.6], look: [0.15, 1.4, 0.45], fov: 62, roll: 6 },
      { t: t0 + 0.1, dur: 0.9, pos: [-0.3, 1.3, -0.5], look: [0.15, 1.55, 0.45], fov: 60, roll: -5 },
    ], t, 0.006);
    case 4: { // pull-back up through the roof: a small lit box dropping away down the dark shaft
      const y0 = 150, u = easeOut((t - t0) / 1.0);
      return { pos: P(0.25, y0 + 1.9 + 9 * u, -0.3 + 0.2 * u), look: P(0.0, carY(4, t) + 1.0, 0.0), fov: 58 - 8 * u, roll: (4 * Math.PI) / 180 };
    }
    case 5: return inCar(5, [ // hard cut back to her face: eyes narrow
      { t: t0, pos: [0.08, 1.45, -0.62], look: [0.03, 1.55, 0.6], fov: 52, roll: 2 },
      { t: t0 + 0.05, dur: 1.4, pos: [0.07, 1.46, -0.5], look: [0.03, 1.55, 0.6], fov: 50, roll: 0 },
    ], t, 0.006);
    case 6: return keyed([ // foggy New York: the bomber appears out of the fog heading for the building
      { t: t0, pos: [30, IMPACT[1] + 7, -26], look: [-8, IMPACT[1] + 1, -300], fov: 30, roll: -3 },
      { t: t0 + 0.05, dur: 1.4, pos: [29, IMPACT[1] + 6, -30], look: [-10, IMPACT[1] + 2, -300], fov: 28, roll: 2 },
    ], t);
    case 7: return keyed([ // closer: impact, fireball out of the windows, the 79 sign
      { t: t0, pos: [-70, IMPACT[1] - 8, -95], look: [IMPACT[0], IMPACT[1], IMPACT[2]], fov: 44, roll: 2 },
      { t: IMPACT_T() - 0.05, dur: 1.4, pos: [-62, IMPACT[1] - 6, -88], look: [IMPACT[0], IMPACT[1] + 2, IMPACT[2]], fov: 42, roll: -3 },
    ], t);
    case 8: return keyed([ // corridor, low: her doors burst open, she tumbles out
      { t: t0, pos: K(DOOR_A + 2.6, 1.0, 2.6), look: K(DOOR_A, 1.1, -1.8), fov: 56, roll: -3 },
      { t: W(31) - 0.1, dur: 0.6, ease: easeOut, pos: K(DOOR_A + 2.5, 0.9, 2.8), look: K(DOOR_A + 0.2, 0.6, -0.8), fov: 58, roll: 3 },
    ], t);
    case 9: return keyed([ // rescuers lift her onto the stretcher
      { t: t0, pos: K(0.2, 1.9, 4.2), look: K(-0.3, 0.9, -0.2), fov: 52, roll: 2 },
      { t: t0 + 0.1, dur: 1.5, pos: K(0.2, 1.85, 3.9), look: K(-0.3, 0.9, -0.2), fov: 52, roll: -2 },
    ], t);
    case 10: return keyed([ // wheeled into CAR 6
      { t: t0, pos: K(DOOR_B - 2.4, 1.8, 4.3), look: K(DOOR_B - 0.2, 1.1, -1.6), fov: 54, roll: -2 },
      { t: t0 + 0.1, dur: 1.8, pos: K(DOOR_B - 2.1, 1.8, 4.1), look: K(DOOR_B, 1.2, -1.8), fov: 52, roll: 2 },
    ], t);
    case 11: return inCar(11, [ // the gloved finger on the brass button
      { t: t0, pos: [0.25, 1.2, 0.35], look: [0.84, 1.15, 0.55], fov: 40, roll: -3 },
      { t: t0 + 0.05, dur: 1.0, pos: [0.4, 1.18, 0.45], look: [0.84, 1.15, 0.55], fov: 40, roll: 2 },
    ], t, 0.008);
    case 12: return keyed([ // top of the shaft: the frayed cable goes PING
      { t: t0, pos: P(2.8, SH_TOP + 1.7, 3.6), look: P(0, SH_TOP + 0.1, 0.9), fov: 46, roll: -4 },
      { t: W(54) - 0.05, dur: 0.25, ease: easeOut, pos: P(2.4, SH_TOP + 1.5, 3.1), look: P(0, SH_TOP - 0.1, 0.9), fov: 44, roll: 4 },
    ], t);
    case 13: return inCar(13, [ // her face, eyes huge, hair lifting
      { t: t0, pos: [0.12, 1.35, -0.65], look: [0.0, 1.45, 0.5], fov: 56, roll: -5 },
      { t: W(59) - 0.1, dur: 0.2, ease: easeOut, pos: [0.08, 1.4, -0.5], look: [0.0, 1.5, 0.5], fov: 52, roll: 6 },
    ], t, 0.006);
    case 14: { // locked to the side of the car: floor numbers flashing past
      const y = carY(14, t);
      return { pos: P(0.35, y + 2.0, 3.8), look: P(0, y + 3.7, -1.25), fov: 62, roll: (-5 * Math.PI) / 180 };
    }
    case 15: return keyed([ // bottom of the shaft: the snapped cable piling into a coil
      { t: t0, pos: P(-0.9, 1.6, 1.1), look: P(0.1, 0.35, -0.2), fov: 60, roll: 3 },
      { t: t0 + 0.1, dur: 3.0, pos: P(-0.8, 1.3, 1.0), look: P(0.1, 0.3, -0.2), fov: 58, roll: -2 },
    ], t);
    case 16: return keyed([ // cutaway: the air squeezed under the falling car (the near wall is cut away)
      { t: t0, pos: P(5.5, 7.5, 6.5), look: P(0, 6, 0), fov: 52, roll: 2 },
      { t: t0 + 0.1, dur: 3.0, pos: P(5.0, 5.0, 6.0), look: P(0, 3.6, 0), fov: 52, roll: -2 },
    ], t);
    case 17: return keyed([ // the car hits the coil and bounces, dust bursts out
      { t: t0, pos: P(3.2, 1.6, 4.4), look: P(0, 2.0, 0), fov: 54, roll: -3 },
    ], t, 0.003);
    case 18: return inCar(18, [ // dark: her eyes snap open
      { t: t0, pos: [0.35, 0.95, 0.55], look: [-0.3, 0.55, -0.45], fov: 54, roll: 4 },
    ], t, 0.008);
    case 19: return keyed([ // months later, a sunny lobby: she steps into a shining elevator
      { t: t0, pos: K(DOOR_A + 1.2, 1.55, 3.0), look: K(DOOR_A, 1.4, -1.6), fov: 48, roll: -2 },
      { t: t0 + 0.1, dur: 2.2, pos: K(DOOR_A + 0.8, 1.55, 2.6), look: K(DOOR_A, 1.4, -1.8), fov: 46, roll: 2 },
    ], t);
    case 20: return inCar(20, [ // the dial ticks up to 86
      { t: t0, pos: [0.0, 1.65, 0.1], look: [0.0, 2.12, 0.79], fov: 38, roll: -3 },
      { t: t0 + 0.05, dur: 1.0, pos: [0.0, 1.72, 0.2], look: [0.0, 2.12, 0.79], fov: 36, roll: 2 },
    ], t, 0.006);
    case 21: return keyed([ // the observation deck on a bright day: on the deck, along the parapet, sky and city beyond
      { t: t0, pos: [DECK[0] - 4.8, DECK[1] + 1.6, DECK[2] - 1.9], look: [DECK[0] + 0.6, DECK[1] + 1.3, DECK[2] + 1.2], fov: 50, roll: 3 },
      { t: t0 + 0.05, dur: 1.0, pos: [DECK[0] - 4.4, DECK[1] + 1.6, DECK[2] - 1.7], look: [DECK[0] + 0.6, DECK[1] + 1.3, DECK[2] + 1.2], fov: 48, roll: -2 },
    ], t);
    case 22: return keyed([ // brass plaque on the marble
      { t: t0, pos: K(0.12, 1.42, -0.85), look: K(0.0, 1.45, -1.99), fov: 40, roll: -2 },
      { t: t0 + 0.05, dur: 1.4, pos: K(0.08, 1.44, -0.95), look: K(0.0, 1.45, -1.99), fov: 40, roll: 1 },
    ], t);
  }
  return { pos: [0, 2, 10], look: [0, 1, 0], fov: 40, roll: 0 };
};

/** impact shakes: sign flips every frame, decays over 7 f */
export const KICKS: number[] = [0.05, W(11) - 0.05, IMPACT_T(), W(31) - 0.05, W(54) - 0.05, W(59), W(92) - 0.03, W(119)].map((x) => x - 0.03);
export const kickAt = (t: number) => { if (t >= 0) return 0; // no shakes: the camera only glides
  let a = 0;
  for (const k of KICKS) { const n = Math.round((t - k) * FPS); if (n >= 0 && n < 7) a += 0.012 * (1 - n / 7) * (n % 2 ? -1 : 1); }
  return a;
};
/** continuous rattle (the falling car) */
export const rattleAt = (id: number, t: number) => false && (id === 1 || id === 23 || id === 3 || id === 13 || id === 5 && t < W(16)) ? 0.006 * Math.sin(t * 61) * Math.sin(t * 17 + 1) : 0;

// ---------------- depth of field ----------------
export type Dof = { cInf: number; focus?: V3 };
const DOF: Record<number, Dof> = {
  1: { cInf: 13 }, 2: { cInf: 10 }, 3: { cInf: 10 }, 4: { cInf: 0 }, 5: { cInf: 13 }, 6: { cInf: 0 }, 7: { cInf: 0 }, 8: { cInf: 8 }, 9: { cInf: 9 },
  10: { cInf: 8 }, 11: { cInf: 12 }, 12: { cInf: 10 }, 13: { cInf: 13 }, 14: { cInf: 6 }, 15: { cInf: 9 }, 16: { cInf: 0 }, 17: { cInf: 4 }, 18: { cInf: 12 },
  19: { cInf: 8 }, 20: { cInf: 10 }, 21: { cInf: 6 }, 22: { cInf: 12 }, 23: { cInf: 13 },
};
export const dofAt = (f: number) => DOF[shotAt(f).id];
