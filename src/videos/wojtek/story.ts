// "Wojtek": timeline. Every cut and beat is keyed to the narration's word onsets (words.json).
// Sets in one three.js world, far apart:
//   DOCK  the harbour quay + troopship at the origin (gangplank, NO ANIMALS sign, notice board)
//   ROAD  the Iranian mountain road with the truck convoy at x = +2000
//   CAMP  the tent camp at x = -2000 (tents, washing line); TENT interior, shower HUT, command tent CMD nearby
//   CASS  Monte Cassino mountainside + supply path at z = +2000
//   ZOO   Edinburgh zoo enclosure at z = -2000
//   PARK  the bronze statue at golden hour at (2000, 0, 2000)
//   BADGE a dark-green void at (0, 0, -5000) for the company badge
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
export const TOTAL = Math.ceil((WS[WS.length - 1].e + 0.6) * FPS);

export type SetName = "dock" | "road" | "camp" | "tent" | "hut" | "cmd" | "cass" | "zoo" | "park" | "badge";
export type ShotDef = { id: number; a: number; b: number; light: LightName; set: SetName };
//                 1  2   3   4   5   6   7   8   9  10  11  12  13  14  15  16   17   18   19   20   21   22   23   24   25   26   27   28   29   30   31   32   33   34   35
const CUTS = [0, 9, 14, 22, 33, 42, 47, 50, 54, 64, 71, 76, 82, 86, 92, 99, 110, 117, 120, 123, 125, 134, 141, 145, 148, 156, 159, 164, 175, 187, 192, 201, 208, 214, 224];
const SETS: SetName[] = ["dock", "dock", "road", "road", "tent", "tent", "camp", "camp", "hut", "hut", "hut", "hut", "cmd", "cmd", "dock", "dock", "cmd", "cmd",
  "cmd", "cmd", "dock", "dock", "cass", "cass", "cass", "cass", "cass", "cass", "camp", "badge", "zoo", "zoo", "zoo", "dock", "park"];
const LIGHT: LightName[] = ["day", "day", "golden", "golden", "tent", "night", "day", "day", "night", "night", "morning", "morning", "tent", "tent", "day", "dream",
  "tent", "tent", "tent", "tent", "day", "day", "smoke", "smoke", "smoke", "smoke", "smoke", "smoke", "day", "badge", "zoo", "zoo", "zoosun", "day", "sunset"];
export const SHOTS: ShotDef[] = CUTS.map((wi, k) => ({
  id: k + 1, a: k === 0 ? 0 : WF(wi, 3), b: k + 1 < CUTS.length ? WF(CUTS[k + 1], 3) : TOTAL, light: LIGHT[k], set: SETS[k],
}));
export const XFADE: Record<number, number> = {};
export const FLASH_AT = -100; // no white flash in this film (no impact)
export const REWIND = [-100, -100] as const;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

// ---------------- transitions (house v2) ----------------
export type TransKind = "slide" | "whip";
export const TRANS: Record<number, { kind: TransKind; dir: 1 | -1; n?: number }> = {
  3: { kind: "slide", dir: -1 }, 5: { kind: "whip", dir: 1 }, 8: { kind: "whip", dir: 1 }, 13: { kind: "slide", dir: 1 }, 23: { kind: "whip", dir: 1 },
  29: { kind: "slide", dir: -1 }, 31: { kind: "slide", dir: 1 }, 34: { kind: "whip", dir: -1 }, 35: { kind: "slide", dir: 1 },
};
export type Layer = { id: number; alpha: number; x: number; blur: number };
export const layersAt = (f: number): Layer[] => {
  for (const [k, tr] of Object.entries(TRANS)) {
    const id = Number(k), s = SHOTS[id - 1];
    if (!s || id < 2) continue;
    const n = tr.n ?? 10, f0 = s.a - Math.floor(n / 2);
    if (f < f0 || f >= f0 + n) continue;
    const u = smooth((f - f0 + 0.5) / n), d = tr.dir;
    // soft dissolve (no slides or whips: fast full-frame motion strobes on the eye)
    void d;
    return [{ id: id - 1, alpha: 1, x: 0, blur: 0 }, { id, alpha: u, x: 0, blur: 0 }];
  }
  return [{ id: shotAt(f).id, alpha: 1, x: 0, blur: 0 }];
};
/** nothing goes dark in this film */
export const darkAt = (_f: number): number => 0;
/** the imagined future on the dock (shot 16): cool blue tint, then a wobble as it is "shaken off" */
export const dreamAt = (f: number): { tint: number; wob: number } => {
  const s = SHOTS[15];
  if (f < s.a || f >= s.b) return { tint: 0, wob: 0 };
  const u = (f - s.a) / (s.b - s.a);
  return { tint: u < 0.82 ? 1 : 1 - (u - 0.82) / 0.18, wob: u > 0.78 ? Math.sin((f - s.a) * 2.1) * (1 - u) * 5 : 0 };
};

// ---------------- set anchors ----------------
export const DK: V3 = [0, 0, 0];          // dock: quay edge at z = 6, ship hull from z = 10, gangplank foot at (0, 0, 1)
export const RD: V3 = [2000, 0, 0];       // road
export const CP: V3 = [-2000, 0, 0];      // camp
export const TN: V3 = [-2000, 0, -300];   // tent interior (floor centre)
export const HU: V3 = [-2000, 0, 300];    // shower hut (floor centre, door on +z at z = +1.6)
export const CM: V3 = [-2000, 0, 600];    // command tent (map board on the back wall z = -2.9)
export const CS: V3 = [0, 0, 2000];       // Monte Cassino supply path
export const ZO: V3 = [0, 0, -2000];      // zoo (fence along z = 0, enclosure z < 0)
export const PK: V3 = [2000, 0, 2000];    // park (plinth at the centre, top at y = 1.6)
export const BG: V3 = [0, 0, -5000];      // badge void
export const SHIP = { z0: 10, z1: 26, x: 48, deck: 7 };
export const at = (o: V3, x: number, y: number, z: number): V3 => [o[0] + x, o[1] + y, o[2] + z];

/** the troopship pulling away into the distance (shot 16, imagined) or sailing past (shot 34): [dx, dz] */
export const shipOff = (id: number, t: number): [number, number] => {
  if (id === 16) return [0, smooth((t - SHOTS[15].a / FPS - 0.2) / 2.6) * 14];
  if (id === 34) return [-(t - SHOTS[33].a / FPS) * 1.6, 0];
  return [0, 0];
};
/** time-lapse in shot 28: 0..1 over the shot */
export const lapse = (t: number) => clamp01((t - SHOTS[27].a / FPS) / ((SHOTS[27].b - SHOTS[27].a) / FPS));
/** shower door (shot 10) 0 = closed .. 1 = open */
export const hutDoor = (id: number, t: number) => id === 10 ? easeOut((t - W(64) + 0.1) / 0.35) : id === 9 ? 0 : id >= 11 && id <= 12 ? 1 : 0;

// ---------------- cameras ----------------
type Key = { t: number; dur?: number; ease?: (u: number) => number; pos: V3; look: V3; fov?: number; roll?: number };
type Cam = { pos: V3; look: V3; fov: number; roll: number };
const keyed = (keys: Key[], t: number): Cam => {
  let pos = keys[0].pos, look = keys[0].look, fov = keys[0].fov ?? 40, roll = keys[0].roll ?? 0;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t < k.t) break;
    // speed cap: no glide faster than 22 % of the viewing distance per second (camera), 35 % (aim) or 18 deg/s (zoom), and
    // always a smootherstep (no snap starts): fast moves strobe repeating detail back and forth at 30 fps
    let dur = k.dur ?? 0;
    if (dur) { const D = Math.max(0.5, Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]));
      const dp = Math.hypot(k.pos[0] - pos[0], k.pos[1] - pos[1], k.pos[2] - pos[2]), dl = Math.hypot(k.look[0] - look[0], k.look[1] - look[1], k.look[2] - look[2]);
      dur = Math.max(dur, 0.8, dp / (0.22 * D), dl / (0.35 * D), Math.abs((k.fov ?? fov) - fov) / 18); }
    const u = dur ? glide((t - k.t) / dur) : 1;
    pos = lerp3(pos, k.pos, u); look = lerp3(look, k.look, u); fov = lerp(fov, k.fov ?? fov, u); roll = lerp(roll, k.roll ?? roll, u);
  }
  return { pos, look, fov, roll: 0 * roll /* user: no tilting, it reads as shaking */ };
};
const ts = (i: number) => SHOTS[i - 1].a / FPS;
/** a locked shot with a slow push-in: the camera travels `k` (default 10 %) of the way toward `look` over the shot */
export const pushIn = (id: number, t: number, pos: V3, look: V3, fov = 45, roll = 0, k = 0.1): Cam => {
  const s = SHOTS[id - 1], u = clamp01((t - s.a / FPS) / Math.max(0.1, (s.b - s.a) / FPS)), e = k * (u * u * (3 - 2 * u) * 0.35 + u * 0.65);
  return { pos: lerp3(pos, look, e), look, fov, roll: 0 * roll /* user: no tilting, it reads as shaking */ };
};

export const camAt = (id: number, f: number): Cam => {
  const t = f / FPS, t0 = ts(id), P = pushIn;
  const d = (x: number, y: number, z: number) => at(DK, x, y, z), r = (x: number, y: number, z: number) => at(RD, x, y, z);
  const c = (x: number, y: number, z: number) => at(CP, x, y, z), n = (x: number, y: number, z: number) => at(TN, x, y, z);
  const h = (x: number, y: number, z: number) => at(HU, x, y, z), m = (x: number, y: number, z: number) => at(CM, x, y, z);
  const s = (x: number, y: number, z: number) => at(CS, x, y, z), z_ = (x: number, y: number, z: number) => at(ZO, x, y, z);
  const k = (x: number, y: number, z: number) => at(PK, x, y, z);
  switch (id) {
    case 1: return keyed([ // Wojtek at the foot of the gangplank; the MP's glove stops him, fast push in
      { t: t0, pos: d(0.25, 1.3, -2.7), look: d(-0.5, 1.15, 0.4), fov: 46, roll: -2 },
      { t: W(4) - 0.2, dur: 0.5, ease: easeOut, pos: d(-0.1, 1.5, -1.5), look: d(-0.35, 1.45, 0.4), fov: 44, roll: 2 },
    ], t);
    case 2: return P(id, t, d(-0.6, 1.7, -2.4), d(-0.6, 1.5, 1.2), 44, -2, 0.12); // sheepish bear + the NO ANIMALS sign
    case 3: return keyed([ // wide: the truck convoy in the dust, crane down
      { t: t0, pos: r(-3, 4.0, 10), look: r(0.6, 1.4, -1.5), fov: 44, roll: 2 },
      { t: t0 + 0.05, dur: 2.4, pos: r(-0.8, 1.6, 5.0), look: r(0.2, 1.2, 0), fov: 40, roll: -1 },
    ], t);
    case 4: return P(id, t, r(0.3, 1.4, 3.6), r(0.1, 1.2, 0), 40, 2, 0.14); // the cub handed over
    case 5: return P(id, t, n(0.55, 0.9, 1.55), n(0.02, 0.62, 0.3), 42, -2, 0.12); // vodka-bottle milk
    case 6: return keyed([ // top-down drift over the cots at night, ending on the cub
      { t: t0, pos: n(-1.6, 4.2, 0.6), look: n(-1.2, 0, 0.3), fov: 52, roll: 0 },
      { t: t0 + 0.05, dur: 1.4, pos: n(0.5, 3.6, 0.5), look: n(0.6, 0, 0.2), fov: 50, roll: 0 },
    ], t);
    case 7: return P(id, t, c(0.4, 1.2, 3.7), c(0, 0.85, 0), 40, -3, 0.1); // wrestling in the sand
    case 8: return P(id, t, c(2.8, 1.35, 3.2), c(3.2, 1.05, 0.2), 40, 2, 0.12); // the beer
    case 9: return P(id, t, h(1.9, 0.55, 6.6), h(0.1, 1.2, 1.6), 48, -3, 0.14); // spy creeps to the hut, low from behind a crate
    case 10: return keyed([ // inside, from the back corner: the bear in the tub (left) and the spy in the doorway; snap zoom on his eyes
      { t: t0, pos: h(1.0, 1.5, -1.1), look: h(-0.15, 1.2, 1.4), fov: 52, roll: 2 },
      { t: W(67) - 0.05, dur: 0.25, ease: easeOut, pos: h(0.45, 1.62, 0.3), look: h(0.12, 1.6, 1.9), fov: 32, roll: -3 },
    ], t);
    case 11: return P(id, t, h(1.2, 1.45, 1.4), h(-0.1, 0.9, -0.4), 50, 2, 0.1); // morning: the keeper hands him a beer
    case 12: return keyed([ // the shower chain; pull back to reveal the cheering soldiers
      { t: t0, pos: h(0.9, 1.5, 0.6), look: h(-0.1, 1.2, -0.5), fov: 48, roll: -2 },
      { t: t0 + 0.05, dur: 1.6, pos: h(1.1, 1.65, 1.5), look: h(-0.1, 1.15, -0.5), fov: 56, roll: 2 },
    ], t);
    case 13: return P(id, t, m(1.4, 1.75, 2.6), m(0, 1.2, -1.4), 48, -2, 0.1); // the orders slapped on the table
    case 14: return keyed([ // fast push in on the red arrow
      { t: t0, pos: m(0.4, 1.9, 0.2), look: m(0.3, 1.75, -2.9), fov: 46, roll: 2 },
      { t: t0 + 0.05, dur: 0.9, ease: easeOut, pos: m(0.55, 1.75, -1.6), look: m(0.55, 1.72, -2.9), fov: 40, roll: -2 },
    ], t);
    case 15: return P(id, t, d(3.4, 0.55, -2.4), d(2.3, 2.2, 1.4), 54, 3, 0.08); // low angle: the officer taps the notice board
    case 16: return keyed([ // the imagined future: pull back, the bear alone on the empty quay
      { t: t0, pos: d(-6, 1.6, -1.6), look: d(-10, 0.9, 3.6), fov: 46, roll: 0 },
      { t: t0 + 0.05, dur: 3.2, pos: d(-3.8, 2.6, -6.5), look: d(-10, 1.0, 3.6), fov: 50, roll: 0 },
    ], t);
    case 17: return P(id, t, m(-1.05, 1.5, 2.95), m(-1.1, 1.1, -0.6), 52, 2, 0.1); // typing; Wojtek at attention
    case 18: return P(id, t, m(-1.6, 1.25, 0.25), m(-1.55, 0.85, -0.6), 36, -2, 0.12); // the serial number typed (insert)
    case 19: return P(id, t, m(-0.55, 1.35, 0.25), m(-0.5, 0.82, -0.45), 38, 2, 0.12); // the paybook stamped
    case 20: return P(id, t, m(0.6, 1.6, 1.8), m(0.65, 1.55, -1.2), 40, -2, 0.2); // the salute, slow push in
    case 21: return P(id, t, d(2.6, 1.55, -3.4), d(2.65, 1.15, -4.35), 34, -3, 0.12); // pen ticks down the list (insert)
    case 22: return keyed([ // tilt up with the officer's gaze to the bear towering over him
      { t: t0, pos: d(2.3, 1.2, -5.6), look: d(2.6, 1.3, -3.6), fov: 46, roll: -2 },
      { t: W(138) - 0.1, dur: 1.4, pos: d(2.1, 1.0, -6.2), look: d(2.5, 2.4, -3.6), fov: 50, roll: 2 },
    ], t);
    case 23: return P(id, t, s(-3, 2.2, 16), s(2, 20, -190), 54, 2, 0.012); // wide: Monte Cassino, the monastery in smoke
    case 24: return P(id, t, s(-2.2, 1.4, 6.6), s(1.6, 1.1, -2), 40, -2, 0.1); // soldiers in a line under the shells
    case 25: return P(id, t, s(3.0, 1.5, 3.5), s(1.6, 1.0, -0.6), 42, 2, 0.1); // hauling crates off the truck
    case 26: return P(id, t, s(-2.9, 1.8, 2.6), s(-1.6, 1.5, -0.6), 42, -2, 0.12); // the bear watches, head tilting
    case 27: return keyed([ // low-angle hero shot as he lifts the crate
      { t: t0, pos: s(-1.4, 0.8, 2.4), look: s(-1.6, 1.25, -0.5), fov: 50, roll: 3 },
      { t: t0 + 0.05, dur: 1.8, pos: s(-1.2, 0.75, 2.1), look: s(-1.6, 1.45, -0.5), fov: 48, roll: -2 },
    ], t);
    case 28: return keyed([ // fixed wide time-lapse, quick push at sunset
      { t: t0, pos: s(1.6, 1.6, 7.2), look: s(1.9, 1.0, 0), fov: 44, roll: 0 },
      { t: ts(29) - 0.9, dur: 0.8, ease: easeOut, pos: s(2.0, 1.55, 5.8), look: s(2.3, 1.15, 0), fov: 44, roll: 2 },
    ], t);
    case 29: return P(id, t, c(1.0, 1.7, 2.7), c(0.1, 1.5, 0), 40, -2, 0.12); // corporal's stripes on the armband
    case 30: return P(id, t, at(BG, 0, 1.6, 3.2), at(BG, 0, 1.6, 0), 40, 0, 0.12); // the badge
    case 31: return keyed([ // the zoo in mist, slow drift along the fence
      { t: t0, pos: z_(-4.5, 1.7, 3.6), look: z_(-0.5, 0.8, -3.6), fov: 46, roll: 0 },
      { t: t0 + 0.05, dur: 2.8, pos: z_(-1.8, 1.7, 3.4), look: z_(0.0, 0.8, -3.6), fov: 46, roll: 0 },
    ], t);
    case 32: return P(id, t, z_(2.6, 1.6, 3.4), z_(0.6, 1.4, 0), 44, 2, 0.1); // the veteran calls at the fence
    case 33: return keyed([ // over the veteran's shoulder; the bear walks over, ending in a close two-shot
      { t: t0, pos: z_(1.8, 1.75, 2.8), look: z_(-0.4, 1.0, -3.0), fov: 46, roll: -2 },
      { t: t0 + 0.05, dur: 1.9, pos: z_(1.4, 1.65, 2.0), look: z_(-0.1, 1.25, -0.6), fov: 44, roll: 2 },
    ], t);
    case 34: return keyed([ // tracking past the NO ANIMALS sign; the ship sails with Wojtek at the rail
      { t: t0, pos: d(1.2, 1.6, -2.6), look: d(0.5, 3.6, 12), fov: 48, roll: 2 },
      { t: t0 + 0.05, dur: 3.0, pos: d(-3.2, 1.6, -2.8), look: d(-2.4, 3.6, 12), fov: 48, roll: -2 },
    ], t);
    case 35: return keyed([ // crane up the plinth to the statue's face against the sunset
      { t: t0, pos: k(0.6, 0.6, 5.2), look: k(0, 1.5, 0), fov: 46, roll: 2 },
      { t: t0 + 0.05, dur: 2.6, pos: k(0.9, 2.1, 4.4), look: k(0, 3.4, 0), fov: 44, roll: -2 },
    ], t);
  }
  return { pos: [0, 2, 10], look: [0, 1, 0], fov: 40, roll: 0 };
};

/** no shakes and no rattle in the house style */
export const kickAt = (_t: number) => 0;
export const rattleAt = (_id: number, _t: number) => 0;

// ---------------- depth of field: off in the house style (lens toggles), kept for the post chain API ----------------
type Dof = { cInf: number; focus?: V3 };
export const dofAt = (_f: number): Dof => ({ cInf: 0 });
