// "The Rope" (Matterhorn, 14 July 1865): timeline. Every cut and beat is keyed to the narration's word onsets (words.json).
// Sets in one three.js world, far apart: see the anchors below. Shot 0 (the Ice Wheel) is a 2D overlay in Matterhorn.tsx.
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
export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export const WS: { w: string; s: number; e: number }[] = WORDS as { w: string; s: number; e: number }[];
export const W = (i: number) => WS[i].s;
export const WE = (i: number) => WS[i].e;
export const WF = (i: number, lead = 2) => Math.max(0, Math.round(W(i) * FPS) - lead);
/** the picture cuts to black at the end of the last word ("snapped"); the subscribe pill plays on black */
export const END_BLACK = Math.round((WS[WS.length - 1].e + 0.1) * FPS);
export const TOTAL = END_BLACK + 42;

// ---------------- the Ice Wheel (shot 0, 2D) ----------------
/** wheel lands on the Matterhorn card on "Matterhorn" (word 7); the push into the card art hands over to shot 1 */
export const WHEEL_LAND = W(7) - 0.04;
export const WHEEL_PUSH = WHEEL_LAND + 0.42;
export const WHEEL_END = Math.round(W(8) * FPS) + 4; // frames: the wheel layer is gone after this

export type SetName = "face" | "summit" | "italians" | "zermatt" | "hotel" | "inquiry" | "harbour" | "museum";
export type ShotDef = { id: number; a: number; b: number; light: LightName; set: SetName };
//  1 track along the rope, 2 the old guide (thin rope), 3 the slip, 4 the guide below knocked over, 5 two more ripped off,
//  6 the old guide braces, 7 macro: the rope snaps, 8 the broken end, 9 summit heroes, 10 drone pull-back, 11 split summit / Italians,
// 12 rocks thrown, 13 Zermatt handover, 14 table: thin vs thick, 15 tied to the old guide, 16 whispers, 17 the notebook, 18 inquiry,
// 19 it doesn't matter, 20 seasons, 21 harbour, 22 museum, 23 macro payoff
const CUTS = [8, 18, 30, 35, 44, 52, 63, 67, 76, 82, 95, 105, 115, 125, 134, 142, 150, 162, 172, 175, 181, 186, 196];
const SETS: SetName[] = ["face", "face", "face", "face", "face", "face", "face", "face", "summit", "summit", "summit", "summit", "zermatt", "zermatt",
  "zermatt", "zermatt", "hotel", "inquiry", "zermatt", "zermatt", "harbour", "museum", "museum"];
const LIGHT: LightName[] = ["afternoon", "afternoon", "afternoon", "afternoon", "afternoon", "afternoon", "afternoon", "grey", "day", "day", "day", "day",
  "evening", "evening", "evening", "dusk", "candle", "inquiry", "dusk", "dusk", "harbour", "museum", "museum"];
export const SHOTS: ShotDef[] = CUTS.map((wi, k) => ({
  id: k + 1, a: k === 0 ? Math.round(WHEEL_PUSH * FPS) : WF(wi, 3), b: k + 1 < CUTS.length ? WF(CUTS[k + 1], 3) : TOTAL, light: LIGHT[k], set: SETS[k],
}));
/** render clips (scripts/shots.py): the Ice Wheel opener is its own clip 0 before shot 1 */
export const CLIPS = [{ id: 0, a: 0, b: SHOTS[0].a, light: SHOTS[0].light, set: SHOTS[0].set }, ...SHOTS];
/** the split screen's bottom half (the Italians) renders as its own shot id, never on the timeline */
export const SPLIT_ID = SHOTS.length + 1;
export const ALL: ShotDef[] = [...SHOTS, { ...SHOTS[10], id: SPLIT_ID, set: "italians" }];
export const shotDef = (id: number) => ALL[id - 1];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? (f < SHOTS[0].a ? SHOTS[0] : SHOTS[SHOTS.length - 1]);
export const sa = (id: number) => shotDef(id).a / FPS;
export const sb = (id: number) => shotDef(id).b / FPS;
export const su = (id: number, t: number) => clamp01((t - sa(id)) / Math.max(0.1, sb(id) - sa(id)));

// ---------------- transitions ----------------
const DISSOLVE = new Set([9, 13, 17, 18, 21, 22]);
export type Layer = { id: number; alpha: number; clip?: string; fo?: number };
/** jagged torn-paper divider of the split screen (shot 11), horizontal: top polygon in % */
const TEAR = (() => { const pts: string[] = []; for (let k = 0; k <= 12; k++) { const x = (k / 12) * 100, y = 50 + (k % 2 ? 2.2 : -1.8) + Math.sin(k * 1.7) * 0.9; pts.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`); } return pts; })();
export const CLIP_T = `polygon(0% 0%, 100% 0%, ${[...TEAR].reverse().join(", ")})`;
export const CLIP_B = `polygon(0% 100%, 100% 100%, ${[...TEAR].reverse().join(", ")})`;
export const TEAR_PTS = TEAR;
const viewsOf = (id: number, alpha = 1): Layer[] => id === 11
  ? [{ id: 11, alpha, clip: CLIP_T }, { id: SPLIT_ID, alpha, clip: CLIP_B }]
  : [{ id, alpha }];
/** the payoff's 6-frame match cut back to the snap (shot 7 at the moment it parts) */
export const MATCH_AT = WF(198, 0) + 4;
export const SNAP = W(66) + 0.08;
export const layersAt = (f: number): Layer[] => {
  if (f >= MATCH_AT && f < MATCH_AT + 6) return [{ id: 7, alpha: 1, fo: Math.round(SNAP * FPS) + (f - MATCH_AT) - 1 }];
  for (const id of DISSOLVE) {
    const s = SHOTS[id - 1], n = 10, f0 = s.a - Math.floor(n / 2);
    if (f < f0 || f >= f0 + n) continue;
    const u = smooth((f - f0 + 0.5) / n);
    return [...viewsOf(id - 1), ...viewsOf(id, u)];
  }
  return viewsOf(shotAt(f).id);
};
export const darkAt = (f: number): number => (f >= END_BLACK ? 1 : 0);
/** shot 8: the sun goes in, colours drain 30 % */
export const drainAt = (f: number): number => { const s = SHOTS[7]; return f >= s.a && f < s.b ? 0.3 * smooth((f - s.a) / 20) : 0; };
/** shot 9 opens on a rewind flash: a white speed-ramp wipe */
export const rewindAt = (f: number): number => { const a = SHOTS[8].a; return f >= a - 6 && f < a + 8 ? 1 - Math.abs(f - a) / 8 : 0; };

// ---------------- set anchors ----------------
export const MF: V3 = [0, 0, 0];          // the Matterhorn north-east face: steep icy slab rising to -z, cloud sea far below
export const SU: V3 = [4000, 0, 0];        // the summit ridge (along x) on top of the great horn
export const IT: V3 = [4000 - 52, -150, 67]; // the Italians' ledge far below on the other ridge
export const ZM: V3 = [0, 0, 2000];       // Zermatt lane (along z, the Matterhorn far at -z)
export const HB: V3 = [2000, 0, 2000];    // the harbour
export const HO: V3 = [0, 0, -3000];      // hotel room
export const IQ: V3 = [300, 0, -3000];    // inquiry room
export const MU: V3 = [600, 0, -3000];    // museum
export const at = (o: V3, x: number, y: number, z: number): V3 => [o[0] + x, o[1] + y, o[2] + z];

// ---------------- terrain ----------------
const sst = (e0: number, e1: number, x: number) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
/** the seven on the rope, top -> bottom: son, leader, OLD GUIDE, | thin rope | lord, clergyman, the inexperienced one, lead guide */
export const ROPE_X = [-3.4, -2.1, -0.75, 0.85, 2.25, 3.65, 5.0];
export const ROPE_Z = [-2.7, -2.0, -1.4, -0.5, 0.2, 0.95, 1.7];
/** footholds: small flattened ledges under each climber */
const HOLD: [number, number, number][] = ROPE_X.map((x, k) => [x, ROPE_Z[k], 0.42]);
/** the face height at local (x, z): ~37 deg rising to -z, ribbed; it breaks off into the void below z = 7 */
const slab = (x: number, z: number) => -0.75 * z + 0.25 * Math.sin(x * 0.5 + 1) * Math.cos(z * 0.4) + 0.1 * Math.sin(x * 1.7 + z * 0.9) - (z > 7 ? (z - 7) * 1.8 : 0);
export const hMF = (x: number, z: number) => {
  let h = slab(x, z);
  for (const [px, pz, r] of HOLD) { const m = sst(r, r * 0.4, Math.hypot(x - px, z - pz)); h = h * (1 - m) + slab(px, pz) * m; }
  return h;
};
/** the summit ridge: a narrow crest along x, steep flanks */
export const hSU = (x: number, z: number) => -Math.max(0, Math.abs(z) - 0.9) * 1.1 - 0.01 * x * x - 0.05 * Math.max(0, Math.abs(x) - 5) ** 2;
export const groundAt = (x: number, z: number) => {
  if (Math.abs(x - SU[0]) < 40 && Math.abs(z - SU[2]) < 40) return Math.max(-30, hSU(x - SU[0], z - SU[2]));
  if (Math.abs(x - MF[0]) < 200 && Math.abs(z - MF[2]) < 200) return hMF(x - MF[0], z - MF[2]);
  if (Math.abs(x - IT[0]) < 20 && Math.abs(z - IT[2]) < 20) return IT[1];
  return 0;
};
export const mf = (x: number, z: number, dy = 0): V3 => [MF[0] + x, hMF(x, z) + dy, MF[2] + z];
export const su3 = (x: number, z: number, dy = 0): V3 => [SU[0] + x, hSU(x, z) + dy, SU[2] + z];

// ---------------- the fall ----------------
export const T_SLIP = W(34) - 0.12;                // "slips"
export const T_KNOCK = W(36) + 0.05;               // "knocks": the lead guide goes over
export const T_RIP1 = W(48) - 0.1, T_RIP2 = W(48) + 0.3; // "ripped": clergyman, then the lord
export const T_SNAP = SNAP;                        // "snaps"
/** where climber k stands on the face at time t (shots 1-8): slow side-steps down, then the fall pulls the lower four away */
export const climberAt = (k: number, t: number): V3 => {
  let x = ROPE_X[k], z = ROPE_Z[k];
  const fall = (u: number) => (u <= 0 ? 0 : 0.8 * u + 2.2 * u * u);
  if (k === 5 && t > T_SLIP) { // he skids down onto the lead guide's back
    const u = smooth((Math.min(t, T_KNOCK) - T_SLIP) / (T_KNOCK - T_SLIP)) * 0.8;
    x = lerp(x, ROPE_X[6] - 0.45, u); z = lerp(z, ROPE_Z[6] - 0.3, u);
  }
  // the four below hang on the taut rope over the lip (out of sight) until it snaps, then fall on
  const start = [Infinity, Infinity, Infinity, T_RIP2, T_RIP1, T_KNOCK, T_KNOCK][k], CAP = [0, 0, 0, 9, 9.5, 9.5, 10][k];
  const d = k < 3 ? 0 : t < T_SNAP ? Math.min(CAP, fall(t - start)) : CAP + fall(t - T_SNAP);
  return mf(x + d * 0.3, z + d);
};
/** a fallen climber is gone once he has slid off the bottom of the slab */
export const fallen = (k: number, t: number) => climberAt(k, t)[2] - MF[2] > 7.5;
/** waist (rope tie-in) height above the feet */
export const WAIST = 0.62;

// ---------------- cameras ----------------
type Key = { t: number; dur?: number; pos: V3; look: V3; fov?: number; nocap?: boolean };
type Cam = { pos: V3; look: V3; fov: number; roll: number };
const keyed = (keys: Key[], t: number): Cam => {
  let pos = keys[0].pos, look = keys[0].look, fov = keys[0].fov ?? 40;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t < k.t) break;
    let dur = k.dur ?? 0;
    if (dur && !k.nocap) { const D = Math.max(0.5, Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]), Math.hypot(k.pos[0] - k.look[0], k.pos[1] - k.look[1], k.pos[2] - k.look[2]));
      const dp = Math.hypot(k.pos[0] - pos[0], k.pos[1] - pos[1], k.pos[2] - pos[2]), dl = Math.hypot(k.look[0] - look[0], k.look[1] - look[1], k.look[2] - look[2]);
      dur = Math.max(dur, 0.6, dp / (0.3 * D), dl / (0.45 * D), Math.abs((k.fov ?? fov) - fov) / 18); }
    const u = dur ? glide((t - k.t) / dur) : 1;
    pos = lerp3(pos, k.pos, u); look = lerp3(look, k.look, u); fov = lerp(fov, k.fov ?? fov, u);
  }
  return { pos, look, fov, roll: 0 };
};
const ts = (i: number) => shotDef(i).a / FPS;
export const pushIn = (id: number, t: number, pos: V3, look: V3, fov = 45, k = 0.1): Cam => {
  const s = shotDef(id), u = clamp01((t - s.a / FPS) / Math.max(0.1, (s.b - s.a) / FPS)), e = k * (u * u * (3 - 2 * u) * 0.35 + u * 0.65);
  return { pos: lerp3(pos, look, e), look, fov, roll: 0 };
};
/** the guide's waist knot (shots 2, 6, 7, 8) */
export const knot = (t = 0): V3 => add3(climberAt(2, t), [0.05, WAIST, 0.05]);
/** the thin rope's midpoint before it parts (shot 7 macro target) */
export const snapPt = (): V3 => { const a = add3(climberAt(2, 0), [-0.04, WAIST, 0.05]), b = add3(climberAt(3, T_SNAP - 0.01), [0.04, WAIST, 0.05]), x = lerp(a[0], b[0], 4 / 18), z = lerp(a[2], b[2], 4 / 18);
  return [x, Math.max(lerp(a[1], b[1], 4 / 18), hMF(x - MF[0], z - MF[2]) + 0.045), z]; }; // as the rope is posed: never under the slab

export const camAt = (id: number, f: number): Cam => {
  const t = f / FPS, t0 = ts(id), P = pushIn;
  const A = (o: V3) => (x: number, y: number, z: number) => at(o, x, y, z);
  const zm = A(ZM), hb = A(HB), ho = A(HO), iq = A(IQ), mu = A(MU), it = A(IT);
  switch (id) {
    case 1: return keyed([ // lateral track along the rope, top -> bottom, slowing a beat on the thin section
      { t: t0, pos: mf(-3.4, 3.4, 1.0), look: mf(-3.0, -2.4, 0.9), fov: 44 },
      { t: t0 + 0.02, dur: 1.2, pos: mf(-0.1, 3.9, 0.6), look: mf(0.1, -0.9, 0.75), fov: 44, nocap: true },
      { t: t0 + 1.6, dur: 1.1, pos: mf(3.6, 4.6, 0.0), look: mf(4.0, 1.2, 0.6), fov: 44, nocap: true },
    ], t);
    case 2: return P(id, t, mf(-0.05, 0.25, 1.15), mf(-0.75, -1.4, 1.1), 40, 0.22); // MCU, the old guide braced, the thin rope running down
    case 3: return P(id, t, mf(5.2, 3.3, 0.85), mf(3.9, 1.0, 0.75), 42, 0.1); // the slip
    case 4: return P(id, t, mf(3.3, 0.2, 1.75), mf(5.5, 4.4, 3.4), 72, 0.06); // from above and behind: the two slide away toward the lip and the cloud sea
    case 5: return P(id, t, mf(3.4, 2.6, 1.3), mf(1.6, -0.2, 0.7), 44, 0.06); // the clergyman and the lord yanked off
    case 6: return P(id, t, mf(0.6, 1.4, 0.3), mf(-0.9, -1.6, 1.15), 42, 0.25); // from below along the straining rope
    case 7: { const p = snapPt(); return P(id, t, add3(p, [0.26, 0.16, 0.12]), p, 30, 0.05); } // macro: the rope snaps
    case 8: return keyed([ // over his shoulder at the broken end and the empty cloud, then reverse onto his face
      { t: t0, pos: mf(-1.15, -2.3, 1.75), look: mf(0.4, 1.2, 0.2), fov: 44 },
      { t: t0 + 1.3, pos: mf(-0.3, -0.2, 1.3), look: mf(-0.75, -1.4, 1.2), fov: 42 },
    ], t);
    case 9: return P(id, t, su3(0.3, 3.2, 0.9), su3(0, 0.2, 1.0), 50, 0.08); // low hero shot from below the summit
    case 10: { const u = glide((t - t0) / (sb(10) - t0)), a = 0.5 + 0.55 * u, d = lerp(9, 620, u ** 1.6); // drone pull-back and orbit
      return { pos: at(SU, Math.cos(a) * d, lerp(2.5, 140, u), Math.sin(a) * d), look: at(SU, 0, lerp(0.8, -20, u ** 1.3), 0), fov: 50, roll: 0 }; }
    case 11: return P(id, t, su3(0.6, -4.4, 1.3), su3(0.1, 0.2, 0.7), 46, 0.06); // top half: the seven grinning and pointing down
    case SPLIT_ID: return P(id, t, it(2.6, 1.2, 4.4), it(0, 2.0, 0), 44, 0.1); // bottom half: the Italians freeze, looking up
    case 12: return keyed([ // over the throwers' shoulders, then a long lens on the Italians turning back
      { t: t0, pos: su3(-0.6, -3.2, 1.5), look: su3(0.4, 4.5, -0.6), fov: 46 },
      { t: t0 + 1.25, pos: it(5, 3.2, 22), look: it(0, 2.4, 0), fov: 18 },
    ], t);
    case 13: return keyed([ // the three walk in; medium on the handover
      { t: t0, pos: zm(1.6, 1.5, 9.5), look: zm(0, 1.6, -4), fov: 46 },
      { t: t0 + 1.4, dur: 1.0, pos: zm(0.9, 1.45, 4.2), look: zm(-0.1, 1.3, 1.0), fov: 42 },
    ], t);
    case 14: return P(id, t, zm(-2.5, 2.05, -1.95), zm(-2.5, 0.8, -2.0), 42, 0.12); // top-down on the table
    case 15: return keyed([ // shot / reverse shot
      { t: t0, pos: zm(-2.0, 1.45, -0.4), look: zm(-2.9, 1.35, -1.9), fov: 40 },
      { t: t0 + 1.15, pos: zm(-2.7, 1.4, -1.5), look: zm(-1.6, 1.3, -0.3), fov: 40 },
    ], t);
    case 16: return keyed([ // tracking alongside him down the lane, whisperers in the foreground
      { t: t0, pos: zm(2.6, 1.4, -4.0), look: zm(0, 1.3, -6.5), fov: 44 },
      { t: t0 + 0.05, dur: 2.3, pos: zm(2.6, 1.4, -6.6), look: zm(0, 1.3, -9.4), fov: 44, nocap: true },
    ], t);
    case 17: return keyed([ // medium on the desk, then macro on the page
      { t: t0, pos: ho(1.2, 1.5, 1.4), look: ho(0, 1.1, -0.6), fov: 44 },
      { t: W(156) - 0.25, pos: ho(0.1, 1.28, -0.25), look: ho(0.1, 0.78, -0.62), fov: 40 },
    ], t);
    case 18: return keyed([ // wide over the table, close on the stamp
      { t: t0, pos: iq(1.8, 1.7, 3.4), look: iq(0, 1.1, -0.6), fov: 46 },
      { t: W(170) - 0.35, pos: iq(0.25, 1.35, 0.15), look: iq(0.0, 0.8, -0.85), fov: 40 },
    ], t);
    case 19: return P(id, t, zm(-1.0, 1.55, -1.5), zm(3.4, 1.3, -6.0), 44, 0.06); // from behind the crowd, him small in the doorway
    case 20: return P(id, t, zm(-0.6, 1.5, 3.0), zm(0.6, 1.3, -6.5), 46, 0.08); // locked time-lapse in the lane
    case 21: return P(id, t, hb(2.4, 0.5, 4.5), hb(-0.2, 2.2, -1.0), 46, 0.08); // low angle on the gangway
    case 22: return P(id, t, mu(0.2, 1.5, 4.5), mu(0, 1.15, 0), 42, 0.42); // dolly to the case
    case 23: return P(id, t, mu(0.42, 1.12, 0.22), mu(0.18, 0.98, -0.02), 32, 0.12); // macro through the glass onto the frayed end
  }
  return { pos: [0, 2, 10], look: [0, 1, 0], fov: 40, roll: 0 };
};

type Dof = { cInf: number; focus?: V3 };
const DOF: Record<number, number> = { 1: 20, 2: 26, 3: 22, 4: 18, 5: 20, 6: 22, 7: 30, 8: 22, 9: 16, 10: 0, 11: 18, 12: 12, 13: 18, 14: 14, 15: 26, 16: 22,
  17: 20, 18: 16, 19: 18, 20: 14, 21: 16, 22: 18, 23: 30 };
export const dofAt = (id: number, f: number): Dof => {
  const t = f / FPS;
  const focus: V3 | undefined = id === 8 && t < ts(8) + 1.3 ? add3(climberAt(2, t), [0.1, 1.0, 0.25]) : id === 6 ? knot(t) : undefined;
  return { cInf: id === SPLIT_ID ? 18 : DOF[id] ?? 18, focus };
};
