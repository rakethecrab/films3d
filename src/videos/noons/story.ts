// "The Day With Two Noons": timeline. Every shot boundary, reaction and camera beat is keyed to the narration's word
// onsets (words.json from ElevenLabs alignment, voice sped x1.08). Sets live far apart in one three.js world:
// DESERT (canyon railway, two little towns, telegraph line, bleachers at x = 300), STATION (Pittsburgh hall, x = 1000),
// TOWN (western main street with the town-hall clock, x = -1000).
import WORDS from "./words.json";

export const FPS = 30;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const WS: { w: string; s: number; e: number }[] = WORDS as { w: string; s: number; e: number }[];
/** word onset (s) */
export const W = (i: number) => WS[i].s;
/** word onset as a frame, minus the reaction lead (reactions land 0-3 f before the word) */
export const WF = (i: number, lead = 2) => Math.max(0, Math.round(W(i) * FPS) - lead);
export const TOTAL = Math.ceil((WS[WS.length - 1].e + 0.45) * FPS);

export type Light = "day" | "golden";
export type SetName = "desert" | "station" | "town" | "stands";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName };
const CUTS = [0, 15, 25, 34, 49, 53, 58, 73, 80, 88, 104, 116, 125, 133, 143, 164, 178, 195, 208];
const SETS: SetName[] = ["station", "town", "town", "desert", "desert", "desert", "station", "station", "station", "station", "station", "station",
  "town", "desert", "stands", "stands", "town", "town", "desert"];
const LIGHT: Light[] = ["day", "day", "day", "day", "day", "day", "day", "day", "day", "day", "day", "day", "day", "golden", "day", "day", "day", "day", "golden"];
export const SHOTS: ShotDef[] = CUTS.map((wi, k) => ({
  id: k + 1, a: k === 0 ? 0 : WF(wi, 3), b: k + 1 < CUTS.length ? WF(CUTS[k + 1], 3) : TOTAL, light: LIGHT[k], set: SETS[k],
}));
/** crossfades (frames) INTO shot id, at place changes */
export const XFADE: Record<number, number> = { 4: 8, 7: 8, 13: 8, 14: 8, 15: 8, 17: 8, 19: 8 };
export const FLASH_AT = SHOTS[1].a; // white flash after the hook
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- set anchors ----------------
export const STATION: V3 = [1000, 0, 0];
export const TOWN: V3 = [-1000, 0, 0];
export const STANDS: V3 = [300, 0, 0];
export const PLAT = 1.0;                  // station platform height
export const TRACK_X = 987;               // station track centre
export const CLOCK_WALL_Z = -20;          // six clocks on the back wall
export const SIX_X = [994, 997.4, 1000.8, 1004.2, 1007.6, 1011]; // six clock centres (y = 7.2)
export const SIX_Y = 7.2;
/** the six Pittsburgh clocks: minutes past 11 (all different) */
export const SIX_MIN = [52, 57, 64, 46, 71, 60];
export const SIX_LABEL = ["PENN", "B & O", "LOCAL", "FT. WAYNE", "NEW YORK", "COLUMBUS"];
export const BIGCLOCK: V3 = [1001.5, 4.6, -3];  // hanging platform clock (two faces, +-z)
export const MAP_X = 1015.9;                       // map on the right wall's inner face
export const TOWER: V3 = [-1000, 9.2, -63.6];      // town-hall clock dial centre (faces +z)
export const T1: V3 = [-14, 0, -40], T2: V3 = [-14, 0, -110]; // desert towns (clock towers at x + 2)

// ---------------- the train ----------------
/** locomotive front position (z of the cowcatcher) per shot; the train runs toward -z */
export const trainZ = (id: number, t: number): number | null => {
  switch (id) {
    case 6: return lerp(95, -3, easeOut((t - W(53) + 0.2) / (W(58) - W(53) + 0.1)));
    case 7: return lerp(60, -6, easeOut((t - W(58) + 0.1) / 2.4));
    case 14: return -30 - (t - W(133)) * 8;
    case 19: return -20 - (t - W(208)) * 7;
    default: return null;
  }
};

// ---------------- cameras ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Key = { t: number; dur?: number; pos: V3; look: V3; fov?: number; roll?: number };
/** camera from keys: smootherstep glides of `dur` seconds starting at t, holds creep toward the look point */
const keyed = (keys: Key[], t: number, creep = 0.0045): Cam => {
  let c = keys[0];
  let pos = c.pos, look = c.look, fov = c.fov ?? 40, roll = c.roll ?? 0, hold = keys[0].t;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t < k.t) break;
    const u = k.dur ? glide((t - k.t) / k.dur) : 1;
    pos = lerp3(pos, k.pos, u); look = lerp3(look, k.look, u); fov = lerp(fov, k.fov ?? fov, u); roll = lerp(roll, k.roll ?? roll, u);
    hold = k.t + (k.dur ?? 0);
    c = k;
  }
  // creeping push-in during holds (0.15-0.35 %/f): move toward the look point
  const ht = Math.max(0, t - hold), d = Math.min(0.35, ht * FPS * creep);
  pos = lerp3(pos, look, d * 0.25);
  return { pos, look, fov, roll: (roll * Math.PI) / 180 };
};

const S = (i: number) => SHOTS[i - 1];
const ts = (i: number) => S(i).a / FPS;
const st = STATION, tw = TOWN, sd = STANDS;
const P = (o: V3, x: number, y: number, z: number): V3 => [o[0] + x, o[1] + y, o[2] + z];

export const camAt = (id: number, f: number): Cam => {
  const t = f / FPS, t0 = ts(id);
  switch (id) {
    case 1: return keyed([ // hook: from the platform up to the wall of six clocks; conductor at the bottom of frame
      { t: t0, pos: [1001.2, 2.4, 3], look: [1001.6, 5.2, -20], fov: 50, roll: -3 },
      { t: t0 + 0.2, dur: 3.4, pos: [1001.5, 2.9, -5.0], look: [1001.6, 5.1, -20], fov: 48, roll: 2 },
    ], t);
    case 2: return keyed([ // town hall clock, the town clockmaker on his ladder looks up at the sun
      { t: t0, pos: P(tw, 5, 3.0, -48), look: P(tw, 0.2, 8.4, -64), fov: 42, roll: 4 },
      { t: t0 + 0.1, dur: 2.4, pos: P(tw, 3.4, 5.6, -53.5), look: P(tw, 0.2, 9.0, -64), fov: 40, roll: 3 },
    ], t);
    case 3: return keyed([ // tilt up from the dial to the noon sun, back down on "noon"
      { t: t0, pos: P(tw, -1.5, 1.7, -44), look: P(tw, 0, 9.5, -64), fov: 48 },
      { t: t0 + 0.05, dur: 1.2, pos: P(tw, -1.5, 1.6, -44), look: P(tw, 0, 30, -70), fov: 50, roll: -3 },
      { t: W(32) - 0.25, dur: 0.5, pos: P(tw, -0.8, 2.6, -50), look: P(tw, 0, 9.0, -64), fov: 40, roll: 0 },
    ], t);
    case 4: return keyed([ // glide along the line from town 1 to town 2 (noon here, noon a few minutes later there)
      { t: t0, pos: [15, 7.5, -24], look: [-12, 5.5, -40], fov: 46, roll: -4 },
      { t: W(42), dur: 1.0, pos: [15, 7.5, -94], look: [-12, 5.5, -110], fov: 46, roll: 3 },
    ], t);
    case 5: return keyed([{ t: t0, pos: [13.5, 1.5, 26.5], look: [10, 1.45, 20], fov: 38 }], t, 0.008);
    case 6: return keyed([ // low on the sleepers, the train charges in; kick on "nightmare"
      { t: t0, pos: [0.4, 0.75, -12], look: [0, 2.0, 40], fov: 44, roll: -4 },
    ], t, 0.002);
    case 7: return keyed([ // train rolls into Pittsburgh, then pan to the six clocks on "six clocks"
      { t: t0, pos: [994, 2.0, 12], look: [987, 2.4, -4], fov: 46, roll: 3 },
      { t: W(65) - 0.35, dur: 1.0, pos: [1002.5, 3.3, -6], look: [1002.5, 6.4, -20], fov: 44, roll: -2 },
    ], t);
    case 8: return keyed([ // MS conductor + stationmaster under the clocks
      { t: t0, pos: [1001.6, 2.7, -8.6], look: [1001.6, 2.45, -15], fov: 40 },
    ], t, 0.007);
    case 9: return keyed([ // CU conductor with his watch, roll on "Good luck"
      { t: t0, pos: [1000.6, 2.75, -11.9], look: [1000.4, 2.62, -15], fov: 36 },
      { t: W(86) - 0.07, dur: 0.25, pos: [1000.6, 2.7, -12.4], look: [1000.4, 2.62, -15], fov: 40, roll: 6 },
    ], t, 0.006);
    case 10: return keyed([ // the railroad bosses and the big map; zones paint in
      { t: t0, pos: [997.5, 2.6, 1.2], look: [1015.5, 4.9, -2.2], fov: 54, roll: -2 },
      { t: t0 + 0.2, dur: 2.2, pos: [999.0, 2.8, 0.2], look: [1015.5, 5.2, -2.2], fov: 54, roll: 0 },
    ], t);
    case 11: return keyed([ // the hanging platform clock and the stationmaster on his ladder
      { t: t0, pos: [1004.5, 3.0, 6.0], look: [1002.2, 4.0, -3], fov: 44, roll: -3 },
      { t: t0 + 0.2, dur: 2.0, pos: [1003.8, 3.8, 3.0], look: [1002.0, 4.2, -3], fov: 40, roll: 0 },
    ], t);
    case 12: return keyed([
      { t: t0, pos: [1002.2, 4.4, 1.2], look: [1001.6, 4.5, -3], fov: 42 },
      { t: W(122) - 0.1, dur: 0.3, pos: [1002.0, 4.4, 0.4], look: [1001.6, 4.55, -3], fov: 44, roll: 4 },
    ], t, 0.005);
    case 13: return keyed([ // double lunch at the table on main street
      { t: t0, pos: P(tw, 1.4, 1.55, -5.6), look: P(tw, -0.4, 1.45, -11), fov: 44, roll: 2 },
      { t: t0 + 0.1, dur: 2.0, pos: P(tw, 0.7, 1.45, -6.6), look: P(tw, -0.4, 1.5, -11), fov: 42, roll: -1 },
    ], t);
    case 14: return keyed([ // high wide over the canyon at sunrise-ish golden light: the sun reaches towns one by one
      { t: t0, pos: [30, 38, 60], look: [-10, 4, -120], fov: 48, roll: -3 },
      { t: t0 + 0.1, dur: 2.3, pos: [24, 30, 10], look: [-10, 4, -160], fov: 48, roll: 2 },
    ], t);
    case 15: { // track the stadium wave along the bleachers (wave runs toward -x = "west")
      const x = waveX(t);
      return keyed([{ t: t0, pos: P(sd, x + 1.5, 2.6, -7.5), look: P(sd, x - 0.5, 2.0, 2), fov: 50, roll: -2 }], t, 0);
    }
    case 16: return keyed([
      { t: t0, pos: P(sd, 0, 3.6, -15), look: P(sd, 0, 2.2, 3), fov: 62 },
      { t: t0 + 0.1, dur: 1.8, pos: P(sd, 0, 3.3, -13), look: P(sd, 0, 2.2, 3), fov: 64, roll: 0 },
    ], t);
    case 17: return keyed([ // Louisville: the mayor in front of the town hall
      { t: t0, pos: P(tw, 1.6, 1.9, -50.5), look: P(tw, 0.2, 2.6, -58), fov: 42, roll: 3 },
      { t: W(188) - 0.3, dur: 0.9, pos: P(tw, 3.5, 2.4, -48), look: P(tw, 0, 7, -62), fov: 46, roll: -2 },
    ], t);
    case 18: return keyed([ // the government official dozing on the bench, years flipping
      { t: t0, pos: P(tw, -1.6, 1.55, -42.0), look: P(tw, -5.4, 1.45, -44.6), fov: 44, roll: -2 },
      { t: t0 + 0.1, dur: 2.0, pos: P(tw, -2.3, 1.5, -42.6), look: P(tw, -5.4, 1.5, -44.6), fov: 42 },
    ], t);
    case 19: return keyed([ // the last train at golden hour, townsfolk set their watches by it
      { t: t0, pos: [-6.0, 1.9, -63], look: [0.5, 2.4, -40], fov: 50, roll: 2 },
      { t: t0 + 0.2, dur: 3.0, pos: [-6.6, 2.3, -60], look: [0.5, 2.7, -38], fov: 52, roll: -2 },
    ], t);
  }
  return { pos: [0, 2, 10], look: [0, 1, 0], fov: 40, roll: 0 };
};

/** impact shakes: sign flips every frame, decays over 7 f */
export const KICKS: number[] = [W(57), W(86), W(122), W(87), W(33)].map((x) => x - 0.03);
export const kickAt = (t: number) => {
  let a = 0;
  for (const k of KICKS) { const n = Math.round((t - k) * FPS); if (n >= 0 && n < 7) a += 0.012 * (1 - n / 7) * (n % 2 ? -1 : 1); }
  return a;
};

// ---------------- stadium wave ----------------
export const SEATS = 32;                 // people on the bleachers, x from +15.5 to -15.5 (1 m apart), 2 rows
/** x (relative to the stands) of the wave crest at time t: it rolls west (-x) */
export const waveX = (t: number) => lerp(14, -14, clamp01((t - W(143) - 0.6) / (W(164) - W(143) - 0.8)));
/** standing amount 0..1 of seat at x */
export const standAt = (id: number, t: number, x: number, block: number) => {
  if (id === 15) return Math.max(0, 1 - Math.abs(x - waveX(t)) / 2.6);
  if (id === 16) { const on = [W(173), W(174), W(175), W(177)][block]; return smooth((t - on + 0.06) / 0.18); }
  return 0;
};

// ---------------- depth of field ----------------
export type Dof = { cInf: number; focus?: V3 };
export const DOF: Record<number, Dof> = {
  1: { cInf: 0 }, 2: { cInf: 6 }, 3: { cInf: 0 }, 4: { cInf: 0 }, 5: { cInf: 13, focus: [10, 1.9, 20] }, 6: { cInf: 2 },
  7: { cInf: 6 }, 8: { cInf: 12 }, 9: { cInf: 14 }, 10: { cInf: 9 }, 11: { cInf: 10 }, 12: { cInf: 12 }, 13: { cInf: 12 },
  14: { cInf: 0 }, 15: { cInf: 6 }, 16: { cInf: 0 }, 17: { cInf: 10 }, 18: { cInf: 12 }, 19: { cInf: 3 },
};
export const dofAt = (f: number) => DOF[shotAt(f).id];
