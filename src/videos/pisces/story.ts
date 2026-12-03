// "Pisces III": timeline. Every cut, reaction and camera beat is keyed to the narration's word onsets (words.json,
// ElevenLabs alignment). Three sets in one three.js world, far apart:
// SPHERE (inside the steel personnel sphere, centre SP, x = 500), FLOOR (sea bed at the origin, the sub + robot sub),
// SURFACE (ocean at x = -600: support ship, bobbing sub, rescue ships at x = -800).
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

export type SetName = "sphere" | "floor" | "surface";
export type ShotDef = { id: number; a: number; b: number; light: LightName; set: SetName };
const CUTS = [0, 9, 16, 23, 30, 33, 39, 44, 47, 60, 66, 72, 74, 83, 85, 97, 101, 105, 111, 113, 119];
const SETS: SetName[] = ["sphere", "sphere", "floor", "surface", "sphere", "surface", "floor", "sphere", "sphere", "sphere", "sphere", "sphere",
  "surface", "sphere", "floor", "floor", "sphere", "sphere", "sphere", "sphere", "sphere"];
const LIGHT: LightName[] = ["red", "red", "deep", "day", "cabin", "deep", "deep", "cabin", "red", "red", "red", "red",
  "day", "red", "deep", "deep", "day", "day", "day", "day", "red"];
export const SHOTS: ShotDef[] = CUTS.map((wi, k) => ({
  id: k + 1, a: k === 0 ? 0 : WF(wi, 3), b: k + 1 < CUTS.length ? WF(CUTS[k + 1], 3) : TOTAL, light: LIGHT[k], set: SETS[k],
}));
export const XFADE: Record<number, number> = {};
export const FLASH_AT = SHOTS[3].a; // white flash into the flashback at the surface
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
/** black overlay 0..1: the lights flicker and die (shot 8), the emergency lamp buzzes on (shot 9) */
const FLICK = [1, 0, 0.9, 0.2, 1, 1, 0.3, 1];
export const darkAt = (f: number): number => {
  const t = f / FPS, id = shotAt(f).id;
  if (id === 8) {
    const a = W(44) - 0.05, b = W(46) + 0.15;
    if (t < a) return 0;
    if (t < b) { const n = Math.floor((t - a) * FPS / 3); return n < FLICK.length ? FLICK[n] * Math.min(1, (t - a) / (b - a) + 0.4) : 1; }
    return 1;
  }
  if (id === 9) {
    const a = W(47) - 0.05;
    if (t < a) return 1;
    const n = Math.floor((t - a) * FPS / 2);
    return n < 5 ? [0.2, 0.9, 0.1, 0.7, 0][n] : 0;
  }
  return 0;
};

// ---------------- set anchors ----------------
export const SP: V3 = [500, 1.3, 0];  // sphere centre
export const SR = 1.5;                // inner radius
export const FLOOR_Y = 0.35;          // deck plate inside the sphere
export const ORANGE_AT: V3 = [499.72, FLOOR_Y, -0.3];
export const BLUE_AT: V3 = [500.32, FLOOR_Y, -0.72];
/** a point on the sphere's inner wall along direction d (normalised), inset by `inset` */
export const wall = (d: V3, inset = 0.04): V3 => {
  const n = Math.hypot(...d), r = SR - inset;
  return [SP[0] + (d[0] / n) * r, SP[1] + (d[1] / n) * r, SP[2] + (d[2] / n) * r];
};
export const DIR = {
  gauge: [-0.9, 0.15, -0.4] as V3, dial: [0.25, 0.5, -0.83] as V3, port: [0.72, 0.02, -0.69] as V3, screen: [0.55, 0.25, 0.8] as V3,
  card: [-0.3, 0.3, -0.9] as V3, cal: [-0.62, 0.16, -0.77] as V3, lamp: [0.0, 0.7, 0.71] as V3,
};
export const SURF: V3 = [-600, 0, 0];   // the support ship's side: sub bobbing here
export const SHIPS_X = -800;            // rescue ships racing in
export const HATCH_TOP: V3 = [0, 2.62, 1.9]; // the sub's top hatch on the sea floor (sub local = world on the floor)

/** where the sub is (position, pitch rad, roll rad) and its aft hatch angle per shot */
export type SubPose = { pos: V3; pitch: number; roll: number; aft: number; lamp: boolean; portRed: boolean };
export const subY16 = (t: number) => 15 * easeIn((t - W(98) + 0.05) / 1.5);
export const subPose = (id: number, t: number): SubPose | null => {
  switch (id) {
    case 3: return { pos: [0, 0, 0], pitch: -0.05, roll: 0.06, aft: 0, lamp: true, portRed: true };
    case 4: {
      const pop = easeOut((t - W(28) + 0.08) / 0.25), sink = smooth((t - W(28)) / 1.0);
      return { pos: [SURF[0], -0.95 + 0.08 * Math.sin(t * 3.1) - 0.5 * sink, 0], pitch: -0.03 * Math.sin(t * 2.3) - 0.22 * sink, roll: 0.04 * Math.sin(t * 2.7), aft: 1.75 * pop, lamp: false, portRed: false };
    }
    case 6: {
      const u = (t - SHOTS[5].a / FPS) / ((SHOTS[5].b - SHOTS[5].a) / FPS);
      return { pos: [SURF[0], -2 - 30 * easeIn(u) - 4 * u, 0], pitch: -0.55 - 0.35 * smooth(u * 2), roll: 0.1 * Math.sin(t * 4), aft: 1.75, lamp: false, portRed: false };
    }
    case 7: {
      const hit = W(40) - 0.04, u = clamp01((t - SHOTS[6].a / FPS) / (hit - SHOTS[6].a / FPS));
      const y = t < hit ? 10 * (1 - u * u) : 0, b = t >= hit ? 0.08 * Math.exp(-(t - hit) * 7) * Math.cos((t - hit) * 30) : 0;
      return { pos: [0, y, 0], pitch: t < hit ? -0.5 * (1 - u) - 0.05 : -0.05 + b, roll: 0.06, aft: 1.75, lamp: true, portRed: false };
    }
    case 15: return { pos: [0, 0, 0], pitch: -0.05, roll: 0.06, aft: 1.75, lamp: true, portRed: true };
    case 16: return { pos: [0, subY16(t), 0], pitch: -0.05 * (1 - smooth((t - W(98)) / 1.2)), roll: 0.06, aft: 1.75, lamp: true, portRed: true };
  }
  return null;
};
/** robot sub (CURV) origin per shot; its claw tip is 1.0 m below and 0.9 m in front (+z) of the origin */
export const curvAt = (id: number, t: number): V3 | null => {
  if (id === 15) {
    const t0 = SHOTS[14].a / FPS;
    if (t < W(91)) return lerp3([-6, 6, -24], [0, 4.7, 0.6], easeOut((t - t0) / (W(91) - t0)));
    return lerp3([0, 4.7, 0.6], [HATCH_TOP[0], HATCH_TOP[1] + 1.0, HATCH_TOP[2] - 0.9], smooth((t - W(91)) / (W(96) - W(91) - 0.12)));
  }
  if (id === 16) return [-3.5, 4.5 + (t - W(97)) * 0.4, -1.5];
  return null;
};

/** depth tint for the water (0 = deep navy, 1 = bright shallow teal) */
export const waterLight = (id: number, t: number) => {
  if (id === 6) return 1 - clamp01((t - SHOTS[5].a / FPS) / ((SHOTS[5].b - SHOTS[5].a) / FPS)) * 0.85;
  if (id === 16) return clamp01(subY16(t) / 15) * 0.55;
  return 0;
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
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const nrm = (d: V3): V3 => { const n = Math.hypot(...d); return [d[0] / n, d[1] / n, d[2] / n]; };
/** camera in front of a wall prop at distance d (inside the sphere), slightly offset */
const before = (dir: V3, d: number, off: V3 = [0, 0, 0]): V3 => add(add(wall(dir), nrm(dir), -d), off);
const S = (x: number, y: number, z: number): V3 => [SP[0] + x, SP[1] + y, SP[2] + z];
const HOOK: Key[] = [
  { t: 0, pos: S(0.08, 0.04, 1.18), look: S(-0.18, -0.1, -0.3), fov: 50, roll: -3 },
  { t: 0.05, dur: 3.2, pos: S(0.04, 0.02, 0.95), look: S(-0.2, -0.1, -0.3), fov: 48, roll: 2 },
];

export const camAt = (id: number, f: number): Cam => {
  const t = f / FPS, t0 = ts(id);
  switch (id) {
    case 1: return keyed(HOOK, t);
    case 21: return keyed(HOOK.map((k) => ({ ...k, t: k.t + t0 })), t);
    case 2: { // snap zoom onto the O2 gauge
      const g = wall(DIR.gauge);
      return keyed([
        { t: t0, pos: S(0.1, 0.05, 0.6), look: g, fov: 52, roll: 3 },
        { t: t0 + 0.06, dur: 0.24, ease: easeOut, pos: before(DIR.gauge, 0.85, [0, -0.02, 0]), look: g, fov: 30, roll: -2 },
      ], t, 0.006);
    }
    case 3: return keyed([ // fast pull-back from the porthole to the tiny sub alone on the dark sea floor
      { t: t0, pos: [0.22, 1.42, 3.75], look: [0, 1.35, 2.9], fov: 42, roll: 2 },
      { t: t0 + 0.08, dur: 1.5, ease: easeOut, pos: [9, 7.5, 17], look: [0, 0.9, 0], fov: 46, roll: -3 },
    ], t, 0.002);
    case 4: return keyed([ // flashback: the sub bobbing beside the ship, rear hatch blows open
      { t: t0, pos: [SURF[0] + 8.0, 2.7, -8.0], look: [SURF[0] - 0.6, 0.8, -0.8], fov: 48, roll: -2 },
      { t: W(28) - 0.12, dur: 0.3, pos: [SURF[0] + 6.6, 2.2, -7.0], look: [SURF[0] - 0.4, 0.8, -1.4], fov: 44, roll: 2 },
    ], t);
    case 5: { // the AFT FLOODED screen
      const s = wall(DIR.screen);
      return keyed([
        { t: t0, pos: before(DIR.screen, 1.25, [-0.05, -0.05, 0]), look: s, fov: 40, roll: -3 },
        { t: t0 + 0.05, dur: 1.0, pos: before(DIR.screen, 1.05, [-0.03, -0.03, 0]), look: s, fov: 40, roll: 1 },
      ], t, 0.006);
    }
    case 6: { // falling with the sub
      const p = subPose(6, t)!.pos;
      return keyed([{ t: t0, pos: [p[0] + 8.5, p[1] + 2.4, p[2] - 6.5], look: [p[0], p[1] + 0.2, p[2]], fov: 50, roll: -5 }], t, 0);
    }
    case 7: return keyed([{ t: t0, pos: [7.5, 1.1, 7.8], look: [0, 1.7, 0], fov: 50, roll: 3 }], t, 0.003);
    case 8: return keyed([ // two-shot in the cabin light: the lights flicker and die
      { t: t0, pos: S(-0.05, 0.05, 1.25), look: S(0.0, -0.15, -0.5), fov: 58 },
    ], t, 0.005);
    case 9: return keyed([ // red light: crammed knees to chest; push to the partner on "one other man"
      { t: t0, pos: S(-0.08, 0.02, 1.3), look: S(0.0, -0.12, -0.5), fov: 60, roll: -2 },
      { t: W(55) - 0.2, dur: 0.9, pos: S(0.1, 0.0, 0.75), look: S(0.32, -0.1, -0.72), fov: 52, roll: 2 },
    ], t);
    case 10: { // the scribbled card on the wall
      const c = wall(DIR.card);
      return keyed([
        { t: t0, pos: before(DIR.card, 1.35, [0.05, -0.05, 0]), look: c, fov: 40, roll: 3 },
        { t: W(63) - 0.15, dur: 0.35, pos: before(DIR.card, 1.1, [0.02, -0.03, 0]), look: c, fov: 40, roll: -1 },
      ], t, 0.005);
    }
    case 11: return keyed([ // both lying curled on the deck, eyes open, breath clouding
      { t: t0, pos: S(0.0, 0.55, 1.15), look: S(0.0, -0.72, -0.4), fov: 58, roll: 2 },
    ], t, 0.006);
    case 12: return keyed([ // frost on the porthole, the partner shivering
      { t: t0, pos: S(-0.3, 0.06, 1.0), look: S(0.45, -0.05, -0.75), fov: 50, roll: -2 },
    ], t, 0.008);
    case 13: return keyed([ // ships racing in, newspaper spins in
      { t: t0, pos: [SHIPS_X + 4, 2.2, 46], look: [SHIPS_X - 6, 4.5, 0], fov: 52, roll: 3 },
      { t: t0 + 0.1, dur: 2.6, pos: [SHIPS_X + 2, 2.8, 40], look: [SHIPS_X - 6, 5.0, 0], fov: 52, roll: -2 },
    ], t);
    case 14: { // the calendar flips to DAY 3
      const c = wall(DIR.cal);
      return keyed([{ t: t0, pos: before(DIR.cal, 1.2, [0.02, -0.1, 0]), look: c, fov: 40, roll: 2 }], t, 0.007);
    }
    case 15: return keyed([ // the robot sub glides out of the dark and locks the cable onto the hatch
      { t: t0, pos: [6.5, 3.4, 9.5], look: [-1.5, 3.4, -4], fov: 50, roll: -2 },
      { t: W(91) - 0.2, dur: 1.2, pos: [3.0, 4.1, 5.2], look: [0, 3.0, 1.4], fov: 42, roll: 2 },
    ], t);
    case 16: { // winched up: the camera rises with the sub
      const y = subY16(t);
      return keyed([{ t: t0, pos: [6.8, 2.6 + y * 0.92, 8.2], look: [0, 1.9 + y, 0.5], fov: 50, roll: -3 }], t, 0.002);
    }
    case 17: return keyed([ // looking up: the hatch swings open into daylight
      { t: t0, pos: S(0.15, -0.35, 0.35), look: S(0.0, 1.4, -0.12), fov: 62, roll: 0 },
      { t: t0 + 0.1, dur: 1.0, pos: S(0.1, -0.2, 0.3), look: S(0.0, 1.4, -0.12), fov: 58, roll: -3 },
    ], t);
    case 18: { // gauge close-up: 0:12
      const g = wall(DIR.gauge);
      return keyed([{ t: t0, pos: before(DIR.gauge, 0.72, [0, -0.01, 0]), look: g, fov: 32, roll: 2 }], t, 0.008);
    }
    case 19: return keyed([ // both faces, laughing in disbelief
      { t: t0, pos: S(0.0, 0.0, 0.9), look: S(0.02, -0.1, -0.5), fov: 54, roll: 3 },
    ], t, 0.008);
    case 20: return keyed([ // name cards
      { t: t0, pos: S(-0.05, 0.05, 1.3), look: S(0.0, -0.1, -0.5), fov: 60, roll: -2 },
      { t: t0 + 0.1, dur: 3.0, pos: S(-0.03, 0.03, 1.1), look: S(0.0, -0.1, -0.5), fov: 58, roll: 1 },
    ], t);
  }
  return { pos: [0, 2, 10], look: [0, 1, 0], fov: 40, roll: 0 };
};

/** impact shakes: sign flips every frame, decays over 7 f */
export const KICKS: number[] = [W(28) - 0.08, W(40) - 0.04, W(96) - 0.03, W(98), W(103)].map((x) => x - 0.03);
export const kickAt = (t: number) => {
  let a = 0;
  for (const k of KICKS) { const n = Math.round((t - k) * FPS); if (n >= 0 && n < 7) a += 0.012 * (1 - n / 7) * (n % 2 ? -1 : 1); }
  return a;
};

// ---------------- depth of field ----------------
export type Dof = { cInf: number; focus?: V3 };
export const DOF: Record<number, Dof> = {
  1: { cInf: 13, focus: S(-0.28, -0.09, -0.3) }, 2: { cInf: 10 }, 3: { cInf: 0 }, 4: { cInf: 4 }, 5: { cInf: 10 }, 6: { cInf: 3 }, 7: { cInf: 3 },
  8: { cInf: 9, focus: S(-0.28, -0.09, -0.3) }, 9: { cInf: 10, focus: S(-0.28, -0.09, -0.3) }, 10: { cInf: 10 }, 11: { cInf: 8 }, 12: { cInf: 12, focus: S(0.32, -0.09, -0.72) },
  13: { cInf: 0 }, 14: { cInf: 10 }, 15: { cInf: 3 }, 16: { cInf: 2 }, 17: { cInf: 6 }, 18: { cInf: 10 }, 19: { cInf: 10, focus: S(-0.28, -0.09, -0.3) },
  20: { cInf: 9, focus: S(-0.28, -0.09, -0.3) }, 21: { cInf: 13, focus: S(-0.28, -0.09, -0.3) },
};
export const dofAt = (f: number) => DOF[shotAt(f).id];
