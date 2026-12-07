// "No Tent" (Bonatti, K2 1954): timeline. Every cut and beat is keyed to the narration's word onsets (words.json).
// Sets in one three.js world, far apart: see the anchors below.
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
export const WE = (i: number) => WS[i].e;
export const WF = (i: number, lead = 2) => Math.max(0, Math.round(W(i) * FPS) - lead);
/** the picture cuts to black at the end of the last word; the subscribe pill plays on black */
export const END_BLACK = Math.round((WS[WS.length - 1].e + 0.12) * FPS);
export const TOTAL = END_BLACK + 42;

export type SetName = "ridge" | "slope" | "camp" | "beach" | "piazza" | "summit" | "press" | "court" | "study";
export type ShotDef = { id: number; a: number; b: number; light: LightName; set: SetName };
//  1 face CU, 2 trudge with the bottles, 3 POV empty shoulder, 4 split beach/ridge, 5 thermometer, 6 dawn snowman,
//  7 piazza points, 8 newspaper slam, 9 bottles + "?", 10 base camp, 11 line-up, 12 bottles buckled, 13 tilt to the pair,
// 14 time-lapse, 15 empty shoulder, 16 crane to the tent (masks), 17-18 high angle + lights out, 19 shout, 20 tent answers,
// 21 disbelief, 22 slip, 23 Mahdi, 24 chopping, 25 all night, 26 no tent / no bag, 27 dawn, 28 the bottles taken,
// 29 summit, 30 heroes, 31 press, 32 kiosk, 33 court, 34 report, 35 old man, 36 valve, 37 the masks
const CUTS = [0, 5, 14, 20, 31, 37, 42, 50, 54, 57, 66, 73, 79, 85, 91, 100, 107, 114, 115, 120, 125, 131, 139, 146, 152, 158, 163, 168, 177,
  183, 187, 190, 199, 203, 207, 210, 217];
const SETS: SetName[] = ["ridge", "ridge", "slope", "ridge", "slope", "slope", "piazza", "piazza", "slope", "camp", "camp", "camp", "slope",
  "slope", "slope", "slope", "slope", "slope", "slope", "slope", "slope", "slope", "slope", "slope", "slope", "slope", "slope", "slope", "summit",
  "piazza", "press", "piazza", "court", "study", "study", "slope", "slope"];
const LIGHT: LightName[] = ["dusk", "dusk", "dusk", "dusk", "dusk", "sunrise", "overcast", "overcast", "dusk", "day", "day", "day", "snow",
  "snow", "dusk", "dusk", "dusk", "night", "night", "night", "night", "night", "night", "night", "night", "night", "sunrise", "sunrise", "sunrise",
  "day", "press", "overcast", "court", "study", "study", "flash", "night"];
export const SHOTS: ShotDef[] = CUTS.map((wi, k) => ({
  id: k + 1, a: k === 0 ? 0 : WF(wi, 3), b: k + 1 < CUTS.length ? WF(CUTS[k + 1], 3) : TOTAL, light: LIGHT[k], set: SETS[k],
}));
/** the split screen's left half (sea level) renders as its own shot id, never on the timeline */
export const SPLIT_ID = SHOTS.length + 1;
export const ALL: ShotDef[] = [...SHOTS, { ...SHOTS[3], id: SPLIT_ID, light: "beach", set: "beach" }];
export const shotDef = (id: number) => ALL[id - 1];
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const sa = (id: number) => shotDef(id).a / FPS;
export const sb = (id: number) => shotDef(id).b / FPS;
/** 0..1 through shot id */
export const su = (id: number, t: number) => clamp01((t - sa(id)) / Math.max(0.1, sb(id) - sa(id)));

// ---------------- transitions: 10-frame dissolves at jumps in time / place (house rule: no slides or whips) ----------------
const DISSOLVE = new Set([7, 9, 10, 30, 31, 33, 34, 36]);
export type Layer = { id: number; alpha: number; x: number; blur: number; clip?: string };
/** jagged torn-paper divider of the split screen (shot 4): left polygon in % */
const TEAR = (() => { const pts: string[] = []; for (let k = 0; k <= 16; k++) { const y = (k / 16) * 100, x = 50 + (k % 2 ? 3.2 : -2.6) + Math.sin(k * 1.7) * 1.2; pts.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`); } return pts; })();
export const CLIP_L = `polygon(0% 0%, ${TEAR.join(", ")}, 0% 100%)`;
export const CLIP_R = `polygon(100% 0%, ${TEAR.join(", ")}, 100% 100%)`;
export const TEAR_PTS = TEAR;
const viewsOf = (id: number, alpha = 1): Layer[] => id === 4
  ? [{ id: 4, alpha, x: 0, blur: 0, clip: CLIP_R }, { id: SPLIT_ID, alpha, x: 0, blur: 0, clip: CLIP_L }]
  : [{ id, alpha, x: 0, blur: 0 }];
export const layersAt = (f: number): Layer[] => {
  for (const id of DISSOLVE) {
    const s = SHOTS[id - 1], n = 10, f0 = s.a - Math.floor(n / 2);
    if (f < f0 || f >= f0 + n) continue;
    const u = smooth((f - f0 + 0.5) / n);
    return [...viewsOf(id - 1), ...viewsOf(id, u)];
  }
  return viewsOf(shotAt(f).id);
};
/** black after the last word */
export const darkAt = (f: number): number => (f >= END_BLACK ? 1 : 0);
/** shot 36 is a flashback: desaturated */
export const dreamAt = (f: number): { tint: number; wob: number } => {
  const s = SHOTS[35];
  return { tint: f >= s.a && f < s.b ? 1 : 0, wob: 0 };
};

// ---------------- set anchors ----------------
export const RG: V3 = [0, 0, 0];          // K2 upper slope: the meeting shoulder at the origin, rock band z -10..-13, tent ledge above, bivouac step left
export const KR: V3 = [600, 0, 0];        // knife-edge ridge along x (crest at z = 0)
export const SM: V3 = [1400, 0, 0];       // summit dome
export const BC: V3 = [0, 0, 2000];       // base camp on the Baltoro glacier; K2 pyramid far at -z
export const BE: V3 = [2000, 0, 2000];    // sunny beach (split screen)
export const PZ: V3 = [-2000, 0, 2000];   // Italian piazza: stage at (0, 0, -8), kiosk at (6, 0, -2)
export const PR: V3 = [0, 0, -3000];      // printing press room
export const CT: V3 = [300, 0, -3000];    // courtroom
export const ST: V3 = [600, 0, -3000];    // study
export const at = (o: V3, x: number, y: number, z: number): V3 => [o[0] + x, o[1] + y, o[2] + z];

// ---------------- terrain (shared by world.ts meshes and cast.ts feet) ----------------
const sst = (e0: number, e1: number, x: number) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
/** flat patches on the K2 slope: [x, z, radius, height] */
export const PATCH: [number, number, number, number][] = [[0, 0, 5.5, 0], [3.5, -15.5, 3.0, 8.9], [-9, -4.2, 1.1, 2.15]];
export const TENT: V3 = [3.5, 8.9, -15.5];
export const STEP: V3 = [-9, 2.15, -4.2];
/** height of the K2 slope at local (x, z): rises to -z at ~29 deg, a cliff below z = 6 */
export const hRG = (x: number, z: number) => {
  let h = -0.55 * z + 0.22 * Math.sin(x * 0.37 + 1) * Math.cos(z * 0.29) + 0.12 * Math.sin(x * 1.3 + z * 0.7);
  if (z > 6) h -= (z - 6) * 0.95;
  for (const [px, pz, r, ph] of PATCH) { const m = sst(r, r * 0.55, Math.hypot(x - px, z - pz)); h = h * (1 - m) + ph * m; }
  return h;
};
/** knife-edge ridge height at local (x, z): crest flat 0.9 m wide, ~52 deg flanks, slowly rising to -x */
export const hKR = (x: number, z: number) => -Math.max(0, Math.abs(z) - 0.45) * 1.3 - x * 0.06 + 0.1 * Math.sin(x * 0.8);
/** summit dome */
export const hSM = (x: number, z: number) => -0.09 * (x * x + z * z * 1.6) - 0.02 * Math.max(0, x * x * x) * 0;
/** ground height at a world point for the set the point is in */
export const groundAt = (x: number, z: number) => {
  if (Math.abs(x - KR[0]) < 200 && Math.abs(z - KR[2]) < 200) return hKR(x - KR[0], z - KR[2]);
  if (Math.abs(x - SM[0]) < 200 && Math.abs(z - SM[2]) < 200) return Math.max(-30, hSM(x - SM[0], z - SM[2]));
  if (Math.abs(x - RG[0]) < 200 && Math.abs(z - RG[2]) < 200) return hRG(x - RG[0], z - RG[2]);
  return 0;
};
/** a point on the K2 slope (local x, z) at ground + dy */
export const rg = (x: number, z: number, dy = 0): V3 => [RG[0] + x, hRG(x, z) + dy, RG[2] + z];
export const kr = (x: number, z: number, dy = 0): V3 => [KR[0] + x, hKR(x, z) + dy, KR[2] + z];
export const sm = (x: number, z: number, dy = 0): V3 => [SM[0] + x, hSM(x, z) + dy, SM[2] + z];

// ---------------- motion paths ----------------
/** the climber on the knife ridge (shots 1, 2, 4): x along the crest */
export const crestX = (t: number) => 1.2 + t * 0.42;
/** the pair cresting onto the empty shoulder (shot 15): z */
export const crestZ = (t: number) => lerp(4.2, 1.2, smooth((t - sa(15)) / 1.3));
/** the zig-zag climb (shot 14): local (x, z) of a climber `lag` behind along the path, 0..1 over the shot */
export const zig = (t: number, lag = 0): [number, number] => {
  const u = clamp01((t - sa(14)) / (sb(14) - sa(14)) * 0.9 + 0.05 - lag), v = (u * 3) % 1;
  return [18 + 3.2 * (1 - 4 * Math.abs(v - 0.5)) - 1.6, -26 - 14 * u];
};
/** thermometer liquid 0 (0 C) .. 1 (-50 C) (shot 5) */
export const thermo = (t: number) => smooth((t - sa(5) - 0.15) / 1.0);
/** bottle buckle: 0 = on the ground, 1 = on the pack (shot 12) */
export const buckled = (t: number) => (t >= W(76) - 0.05 ? 1 : 0);
/** the summit pair carrying the bottles up (shot 28): 0..1 */
export const carryUp = (t: number) => smooth((t - W(171)) / 1.6);
/** report stamp (shot 34) */
export const stampAt = () => W(205) - 0.1;

// ---------------- cameras ----------------
type Key = { t: number; dur?: number; pos: V3; look: V3; fov?: number; nocap?: boolean };
type Cam = { pos: V3; look: V3; fov: number; roll: number };
const keyed = (keys: Key[], t: number): Cam => {
  let pos = keys[0].pos, look = keys[0].look, fov = keys[0].fov ?? 40;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t < k.t) break;
    // speed cap (house rule): no glide faster than 22 % of the viewing distance per second (camera), 35 % (aim), 18 deg/s zoom,
    // measured against the larger of the start / end viewing distance; always a smootherstep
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
/** a locked shot with a slow push-in: the camera travels `k` (default 10 %) of the way toward `look` over the shot */
export const pushIn = (id: number, t: number, pos: V3, look: V3, fov = 45, k = 0.1): Cam => {
  const s = shotDef(id), u = clamp01((t - s.a / FPS) / Math.max(0.1, (s.b - s.a) / FPS)), e = k * (u * u * (3 - 2 * u) * 0.35 + u * 0.65);
  return { pos: lerp3(pos, look, e), look, fov, roll: 0 };
};
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export const camAt = (id: number, f: number): Cam => {
  const t = f / FPS, t0 = ts(id), P = pushIn;
  const A = (o: V3) => (x: number, y: number, z: number) => at(o, x, y, z);
  const bc = A(BC), be = A(BE), pz = A(PZ), pr = A(PR), ct = A(CT), st = A(ST);
  switch (id) {
    case 1: { // frame one: his face fills the frame, then a pull back to a medium-full shot on the crest
      const x = crestX(t), c = kr(x, 0), hd = add3(c, [0, 1.42, 0]);
      return keyed([
        { t: t0, pos: add3(hd, [0.82, 0.02, 0.12]), look: hd, fov: 42 },
        { t: t0 + 0.4, dur: 1.5, pos: add3(c, [3.1, 1.25, 1.1]), look: add3(c, [0, 1.0, 0]), fov: 42, nocap: true },
      ], t);
    }
    case 2: { const x = crestX(t), c = kr(x, 0); return { pos: add3(kr(x + 2.6 - (t - t0) * 0.2, 0.05), [0, 0.45, 0]), look: add3(c, [0, 1.25, 0]), fov: 46, roll: 0 }; } // low, ahead of him on the crest
    case 3: return keyed([ // POV: glance down at the axe and boots, then up at the empty shoulder
      { t: t0, pos: rg(0.1, 3.0, 1.55), look: rg(0.15, 2.2, 0.15), fov: 50 },
      { t: t0 + 0.45, dur: 0.9, pos: rg(0.1, 2.95, 1.6), look: rg(-0.2, -3.0, 0.6), fov: 50, nocap: true },
    ], t);
    case 4: { const x = crestX(t), c = kr(x, 0); return P(id, t, add3(c, [2.3, 1.3, 1.6]), add3(c, [-0.15, 1.15, 0]), 44, 0.12); } // right half: gasping on the ridge
    case 5: return keyed([ // macro on the giant thermometer, rack to him stamping behind it
      { t: t0, pos: rg(1.95, 2.25, 1.25), look: rg(1.6, 0.6, 1.05), fov: 40 },
      { t: t0 + 1.15, dur: 0.6, pos: rg(2.1, 2.5, 1.35), look: rg(0.2, -1.6, 1.0), fov: 42 },
    ], t);
    case 6: return P(id, t, add3(STEP, [0.6, 0.85, 3.0]), add3(STEP, [-0.2, 0.6, 0]), 42, 0.12); // dawn: a snowman with one eye opening
    case 7: return P(id, t, pz(0.55, 1.55, 4.9), pz(0.3, 1.45, -1.5), 50, 0.12); // the crowd turns and points
    case 8: return P(id, t, pz(5.0, 1.55, 2.6), pz(6.1, 1.35, -1.4), 44, 0.08); // the kiosk: the paper slams the lens
    case 9: return P(id, t, rg(0.95, 2.75, 1.0), rg(0.6, 0.7, 0.3), 42, 0.15); // the bottles in the snow, a red "?"
    case 10: return keyed([ // drone fly-through over the tents, tilt up to K2
      { t: t0, pos: bc(-3, 2.4, 14), look: bc(0, 1.4, 0), fov: 52 },
      { t: t0 + 0.05, dur: 2.6, pos: bc(-0.5, 2.0, 3.5), look: bc(0, 30, -120), fov: 52 },
    ], t);
    case 11: return keyed([ // lateral track along the line-up to the youngest at the end
      { t: t0, pos: bc(-4.6, 1.45, 3.2), look: bc(-4.6, 1.3, -1.0), fov: 44 },
      { t: t0 + 0.05, dur: 1.7, pos: bc(2.25, 1.45, 3.0), look: bc(2.25, 1.3, -1.0), fov: 44 },
      { t: t0 + 1.75, dur: 0.6, pos: bc(2.35, 1.42, 2.2), look: bc(2.35, 1.3, -1.0), fov: 44 },
    ], t);
    case 12: return P(id, t, bc(6.7, 1.15, 3.3), bc(6.2, 1.05, 0.9), 44, 0.1); // bottles buckled, he heaves
    case 13: return P(id, t, rg(0.3, 3.8, 1.6), rg(0.1, -14, -5.5), 54, 0.06); // behind the two, up the slope to the pair far above, the dotted route drawing itself
    case 14: return P(id, t, rg(24, -22, 2.2), rg(17.5, -33, 3.0), 46, 0.1); // time-lapse: low beside the route, ice towers framing the zig-zag
    case 15: return P(id, t, rg(0.5, -1.9, 1.3), rg(0.2, 2.2, 0.9), 48, 0.1); // on the empty shoulder: they come up over the edge to nothing
    case 16: return keyed([ // crane up over the rock band to the hidden tent; hold on the masks
      { t: t0, pos: rg(1.5, 1.4, 2.0), look: rg(2.6, -9, 2.5), fov: 46 },
      { t: t0 + 0.05, dur: 1.4, pos: add3(TENT, [0.3, 1.25, 3.4]), look: add3(TENT, [0, 0.75, 0]), fov: 44, nocap: true },
    ], t);
    case 17: case 18: return P(id, t, add3(TENT, [-1.6, 1.8, 1.6]), rg(0, 0.5, 0.8), 40, 0.04); // from beside the tent, down to them
    case 19: return P(id, t, rg(1.9, 1.5, 0.95), rg(0.2, -9, 4.2), 50, 0.08); // low, past him to the rock band and the tent glow
    case 20: return P(id, t, add3(TENT, [1.6, 1.0, 3.6]), add3(TENT, [0, 0.8, 0]), 44, 0.12); // the tent answers
    case 21: return P(id, t, rg(0.15, 2.35, 1.45), rg(0.05, 0.35, 1.38), 44, 0.12); // two faces in disbelief
    case 22: return P(id, t, add3(STEP, [1.0, -1.2, 3.0]), add3(STEP, [0.1, 0.7, -0.1]), 46, 0.08); // from below the edge: the slip
    case 23: return P(id, t, add3(STEP, [0.1, 0.95, 1.9]), add3(STEP, [-0.45, 0.6, 0]), 44, 0.12); // Amir Mahdi
    case 24: return P(id, t, add3(STEP, [1.5, 0.85, 1.6]), add3(STEP, [0.1, 0.45, 0]), 44, 0.1); // chopping the step
    case 25: return P(id, t, add3(STEP, [0.9, 1.6, 6.0]), add3(STEP, [0, 1.6, 0]), 46, 0.06); // all night (time-lapse)
    case 26: return P(id, t, add3(STEP, [0.15, 1.0, 2.5]), add3(STEP, [0, 0.75, 0]), 44, 0.1); // no tent, no sleeping bag
    case 27: return P(id, t, add3(STEP, [0.4, 0.55, 3.0]), add3(STEP, [0, 0.95, 0]), 46, 0.08); // dawn: they stand
    case 28: return P(id, t, add3(STEP, [2.6, 0.9, 2.6]), add3(STEP, [1.4, 1.1, -1.0]), 46, 0.06); // the bottles taken up
    case 29: { const a = 0.4 + (t - t0) * 0.32; return { pos: sm(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 1.6), look: sm(0, 0, 1.2), fov: 46, roll: 0 }; } // summit orbit
    case 30: return keyed([ // the celebration, then a slow pan to him at the edge
      { t: t0, pos: pz(0.2, 1.8, 3.8), look: pz(0, 1.8, -8), fov: 50 },
      { t: t0 + 0.6, dur: 1.2, pos: pz(2.2, 1.55, 3.5), look: pz(6.2, 1.3, -1.4), fov: 46 },
    ], t);
    case 31: return P(id, t, pr(1.4, 1.25, 1.9), pr(0, 1.0, -0.4), 46, 0.12); // the printing press
    case 32: return P(id, t, pz(6.65, 1.5, 0.9), pz(6.0, 1.42, -1.2), 42, 0.14); // he reads the headline
    case 33: return P(id, t, ct(0.9, 0.85, 2.6), ct(0, 1.6, -1.2), 48, 0.1); // the gavel, the sunbeam
    case 34: return P(id, t, st(0.05, 2.05, -0.45), st(0.05, 0.78, -0.75), 40, 0.12); // top-down: the report and the stamp
    case 35: return P(id, t, st(0.5, 1.45, 1.4), st(-0.3, 1.3, -1.0), 44, 0.1); // the old man nods at K2
    case 36: return keyed([ // macro on the bare valve, then medium on him shrugging
      { t: t0, pos: add3(STEP, [1.1, 0.62, 0.48]), look: add3(STEP, [0.78, 0.52, 0.12]), fov: 38 },
      { t: t0 + 0.75, pos: add3(STEP, [0.5, 1.0, 2.1]), look: add3(STEP, [0.2, 0.75, 0]), fov: 44 }, // a cut inside the shot: macro -> medium
    ], t);
    case 37: return P(id, t, add3(TENT, [0.0, 1.0, 3.2]), add3(TENT, [0, 0.85, 0.2]), 40, 0.42); // push in through the flap to the masks
    case SPLIT_ID: return P(id, t, be(-0.6, 1.2, 3.0), be(0.35, 0.95, 0), 44, 0.1); // left half: the beach
  }
  return { pos: [0, 2, 10], look: [0, 1, 0], fov: 40, roll: 0 };
};

/** no shakes in the house style */
export const kickAt = (_t: number) => 0;
type Dof = { cInf: number; focus?: V3 };
/** background blur per shot (user, Dec 2026: "blur the background in most of the shots"): blur-disc radius at infinity
 *  in px at 1080x1920; focus defaults to the camera's look target */
const DOF: Record<number, number> = { 1: 26, 2: 22, 3: 0, 4: 22, 5: 26, 6: 22, 7: 16, 8: 0, 9: 26, 10: 18, 11: 24, 12: 26, 13: 20, 14: 14, 15: 22, 16: 22, 17: 10, 18: 10,
  19: 20, 20: 18, 21: 26, 22: 20, 23: 24, 24: 22, 25: 18, 26: 24, 27: 22, 28: 22, 29: 20, 30: 16, 31: 20, 32: 24, 33: 20, 34: 10, 35: 22, 36: 24, 37: 16 };
export const dofAt = (id: number, f: number): Dof => {
  const t = f / FPS, x = id === SPLIT_ID ? 4 : id;
  const focus: V3 | undefined = id === 10 ? at(BC, 0, 1.2, 1.0) : id === 16 ? add3(TENT, [0, 0.8, 0.6]) : id === 14 ? rg(...zig(t, 0), 1.2) : id === 13 ? rg(0.2, 1.4, 1.2) : id === 19 ? rg(0.55, -0.6, 1.1) : id === 9 ? rg(0.65, 1.25, 0.15) : undefined;
  return { cInf: x === 4 ? 22 : DOF[x] ?? 18, focus };
};
