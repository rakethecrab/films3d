// "Virginia Hall": timeline. Every cut and beat is keyed to the narration's word onsets (words.json).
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
export const WF = (i: number, lead = 2) => Math.max(0, Math.round(W(i) * FPS) - lead);
export const TOTAL = Math.ceil((WS[WS.length - 1].e + 0.6) * FPS);

export type SetName = "lyon" | "office" | "forest" | "train" | "gestapo" | "market" | "cafe" | "room" | "pyr" | "mhut" | "london" | "beach" | "farmroom" | "farm" | "void";
export type ShotDef = { id: number; a: number; b: number; light: LightName; set: SetName };
//  1 hook street, 2 feet, 3 doorway, 4 Cuthbert tap, 5 forest memory, 6-8 State Dept, 9-10 train, 11-12 Gestapo posters,
// 13-16 market, 17 map web, 18 pilots, 19 Morse, 20 France map greys, 21 packing, 22-24 Pyrenees, 25-26 hut message,
// 27-29 London, 30 she laughs, 31 Spain ridge, 32 beach, 33-34 disguise, 35-36 goats + trucks, 37 barn radio,
// 38 dusty office, 39 medal, 40 spotlight
const CUTS = [0, 7, 12, 16, 20, 31, 37, 41, 45, 52, 59, 66, 71, 78, 86, 92, 98, 102, 105, 110, 116, 119, 128, 130, 132, 138, 146, 151, 156, 160,
  163, 168, 174, 179, 187, 190, 192, 197, 207, 214];
const SETS: SetName[] = ["lyon", "lyon", "lyon", "lyon", "forest", "office", "office", "office", "train", "train", "gestapo", "gestapo",
  "market", "market", "market", "market", "cafe", "cafe", "cafe", "gestapo", "room", "pyr", "pyr", "pyr", "mhut", "mhut", "london", "london", "london", "mhut",
  "pyr", "beach", "farmroom", "farmroom", "farm", "farm", "farm", "office", "void", "void"];
const LIGHT: LightName[] = ["nightw", "nightw", "nightw", "nightw", "sepia", "lamp", "lamp", "lamp", "night", "night", "harsh", "harsh",
  "day", "day", "day", "day", "candle", "candle", "candle", "harsh", "night", "snow", "snow", "dusk", "candle", "candle", "radio", "radio", "radio", "candle",
  "sunrise", "night", "morning", "morning", "morning", "morning", "barn", "dusty", "spot", "spot"];
export const SHOTS: ShotDef[] = CUTS.map((wi, k) => ({
  id: k + 1, a: k === 0 ? 0 : WF(wi, 3), b: k + 1 < CUTS.length ? WF(CUTS[k + 1], 3) : TOTAL, light: LIGHT[k], set: SETS[k],
}));
export const XFADE: Record<number, number> = {};
export const FLASH_AT = -100;
export const REWIND = [-100, -100] as const;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const sa = (id: number) => SHOTS[id - 1].a / FPS;
export const sb = (id: number) => SHOTS[id - 1].b / FPS;
/** 0..1 through shot id */
export const su = (id: number, t: number) => clamp01((t - sa(id)) / Math.max(0.1, sb(id) - sa(id)));

// ---------------- transitions (house v2) ----------------
export type TransKind = "slide" | "whip";
export const TRANS: Record<number, { kind: TransKind; dir: 1 | -1; n?: number }> = {
  5: { kind: "slide", dir: -1 }, 9: { kind: "whip", dir: 1 }, 13: { kind: "slide", dir: 1 }, 17: { kind: "whip", dir: -1 }, 22: { kind: "whip", dir: 1 },
  27: { kind: "slide", dir: 1 }, 31: { kind: "whip", dir: 1 }, 33: { kind: "slide", dir: -1 }, 38: { kind: "whip", dir: -1 },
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
/** shot 5 is a sepia memory: tint 1 inside it */
export const dreamAt = (f: number): { tint: number; wob: number } => {
  const s = SHOTS[4];
  return { tint: f >= s.a && f < s.b ? 1 : 0, wob: 0 };
};

// ---------------- set anchors (outdoor sets 1-4 km apart, interiors in a row at z = -3000) ----------------
export const LY: V3 = [0, 0, 0];          // Lyon street at night: street along z, facades at x = +-4.2, doorway recess right at z = 0
export const MK: V3 = [0, 0, 2000];       // market square: stalls, cafe table with two officers at (-2.2, 0, -3.4)
export const PY: V3 = [2000, 0, 2000];    // Pyrenees snowfield; the ESPANA ridge sign at (30, 0, -20)
export const FM: V3 = [-2000, 0, 2000];   // farm: road along x at z = -9, barn interior at (14, 0, 0)
export const BC: V3 = [-2000, 0, -2000];  // night beach: sea for z < -4
export const FO: V3 = [2000, 0, -2000];   // sepia forest memory
export const OF: V3 = [-600, 0, -3000];   // State Department office: desk at z = -1, official behind it
export const TR: V3 = [-300, 0, -3000];   // train compartment: window wall at z = -1.0
export const GS: V3 = [0, 0, -3000];      // Gestapo office: poster wall at z = -2.2, France map on the same wall at x = +1.7
export const CF: V3 = [300, 0, -3000];    // cafe back room: map table at the centre, trapdoor at (1.6, 0, 0.9), radio table at (-1.8, 0, -1.2)
export const RM: V3 = [600, 0, -3000];    // her room (packing)
export const MH: V3 = [900, 0, -3000];    // mountain hut: radio table at (0, 0, -0.9), window on the back wall
export const LD: V3 = [1200, 0, -3000];   // London radio room
export const FR: V3 = [1500, 0, -3000];   // farmhouse room with the mirror on the back wall
export const VD: V3 = [2400, 0, -3000];   // navy void: medal + spotlight
export const at = (o: V3, x: number, y: number, z: number): V3 => [o[0] + x, o[1] + y, o[2] + z];

/** Virginia on the Lyon street (shots 1-4): [x, z] relative to LY */
export const vLyon = (t: number): [number, number] => {
  const t1 = W(7) - 0.12, t2 = W(12) - 0.12;
  if (t < t1) { const u = clamp01(t / t1); return [lerp(0.6, 1.8, u), lerp(-7.5, -3.0, u)]; }
  if (t < t2) { const u = clamp01((t - t1) / (t2 - t1)); return [lerp(1.8, 2.9, u), lerp(-3.0, -0.9, u)]; }
  return [3.8, 0.05];
};
/** France map grey coverage 0..1 (shot 20) */
export const greyMap = (t: number) => smooth((t - sa(20) - 0.15) / 1.2);
/** red string web on the cafe map 0..1 (shot 17) */
export const web = (t: number) => clamp01((t - sa(17)) / 1.0);
/** truck convoy offset along x on the farm road (shot 36) */
export const convoy = (t: number) => (t - sa(36)) * 7 - 12;
/** the medal turn (shot 39), radians */
export const medalTurn = (t: number) => -1.2 + (t - sa(39)) * 0.9;
/** the REJECTED stamp on the desk 0 = not yet .. 1 = stamped (shot 8); the paper blowing off (shot 38) */
export const stamped = (t: number) => (t >= W(43) - 0.05 ? 1 : 0);
export const paperBlow = (t: number) => clamp01((t - W(201)) / 1.4);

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
  const A = (o: V3) => (x: number, y: number, z: number) => at(o, x, y, z);
  const ly = A(LY), mk = A(MK), py = A(PY), fm = A(FM), bc = A(BC), fo = A(FO), of = A(OF), tr = A(TR), gs = A(GS), cf = A(CF), rm = A(RM), mh = A(MH), ld = A(LD), fr = A(FR), vd = A(VD);
  switch (id) {
    case 1: { const [vx, vz] = vLyon(t); return { pos: ly(vx - 1.2, 0.75, vz + 4.4), look: ly(vx - 0.3, 1.35, vz - 2.0), fov: 44, roll: (2 * Math.PI) / 180 }; } // low tracking, she hurries at us
    case 2: { const [vx, vz] = vLyon(t); return { pos: ly(vx - 0.55, 0.28, vz + 1.05), look: ly(vx + 0.05, 0.22, vz - 0.1), fov: 42, roll: 0 }; } // her feet: one shoe, one wooden ankle
    case 3: return P(id, t, ly(1.6, 1.45, 2.3), ly(3.75, 1.35, 0), 40, -2, 0.12); // pressed flat in the doorway
    case 4: return P(id, t, ly(2.5, 1.25, 1.5), ly(3.8, 0.95, 0.05), 40, 2, 0.12); // the tap on Cuthbert
    case 5: return P(id, t, fo(1.2, 1.4, 6.5), fo(0, 0.5, 0), 44, 0, 0.12); // sepia memory: the forest at dawn, the rifle in the leaves
    case 6: return P(id, t, of(0.95, 1.3, 1.7), of(0.1, 1.05, -0.7), 46, -2, 0.1); // hopeful, sliding the application across the giant desk
    case 7: return P(id, t, of(0.55, 0.62, 0.95), of(0, 1.5, -1.8), 46, 2, 0.12); // low angle: the official peers down
    case 8: return P(id, t, of(0.45, 1.8, 0.05), of(0.1, 0.95, -0.75), 40, -2, 0.12); // the REJECTED stamp
    case 9: return P(id, t, tr(0.45, 1.3, 1.3), tr(-0.3, 1.05, -0.5), 56, -2, 0.06); // night train, rain on the window
    case 10: return P(id, t, tr(0.25, 1.45, 0.95), tr(-0.35, 0.95, -0.3), 50, 2, 0.08); // the satchel: press card over the radio
    case 11: return keyed([ // the poster wall, fast push
      { t: t0, pos: gs(0.8, 1.6, 2.7), look: gs(-0.7, 1.5, -2.2), fov: 46, roll: -2 },
      { t: t0 + 0.05, dur: 1.6, ease: easeOut, pos: gs(-0.2, 1.55, 0.4), look: gs(-0.75, 1.5, -2.2), fov: 44, roll: 1 },
    ], t);
    case 12: return P(id, t, gs(-0.35, 1.6, -0.75), gs(-0.55, 1.58, -2.2), 42, 2, 0.12); // LA DAME QUI BOITE, monocle leaning in
    case 13: return P(id, t, mk(0.3, 0.34, 2.7), mk(0, 0.4, 0), 42, 0, 0.1); // the crowd's even feet
    case 14: return P(id, t, mk(1.4, 0.5, 2.4), mk(-0.8, 0.75, -2.2), 46, 2, 0.1); // her feet near, the officer lowers his paper
    case 15: { const x = vMarket(t); return { pos: mk(x + 0.25, 1.5, 1.75), look: mk(x, 1.42, 0.4), fov: 38, roll: (-2 * Math.PI) / 180 }; } // CU, sweat, forcing even steps
    case 16: return P(id, t, mk(-0.4, 1.35, 1.6), mk(-2.0, 1.05, -3.4), 42, 2, 0.1); // he stands... sits; she turns the corner
    case 17: return P(id, t, cf(0.25, 2.9, 2.0), cf(0, 0.72, -0.25), 46, 0, 0.1); // the map web
    case 18: return P(id, t, cf(0.9, 1.55, 2.8), cf(2.0, 0.45, 1.0), 48, -2, 0.08); // trapdoor: two pilots, a finger to the lips
    case 19: return P(id, t, cf(-1.15, 1.25, -0.05), cf(-2.0, 1.0, -1.45), 44, 2, 0.12); // Morse dots float up
    case 20: return P(id, t, gs(1.5, 1.6, 0.9), gs(1.75, 1.6, -2.2), 44, -2, 0.12); // grey spreads over the south of France
    case 21: return P(id, t, rm(0.95, 1.35, 1.45), rm(0.1, 1.15, -1.4), 44, 2, 0.12); // marching outside; she shoves the radio in
    case 22: return P(id, t, py(5, 1.9, 20), py(-1, 7, -60), 50, 0, 0.04); // huge peaks, two tiny figures
    case 23: return P(id, t, py(1.5, 0.55, 2.3), py(0.7, 0.25, 0.3), 42, -2, 0.08); // boots: one print normal, one round
    case 24: return keyed([ // wind whips the scarf, she leans in and climbs
      { t: t0, pos: py(2.2, 1.35, 2.4), look: py(0.5, 1.25, 0), fov: 42, roll: 2 },
      { t: t0 + 0.05, dur: 1.2, pos: py(1.7, 1.4, 1.9), look: py(0.4, 1.3, -0.3), fov: 42, roll: -1 },
    ], t);
    case 25: return P(id, t, mh(-0.5, 1.4, 1.35), mh(-0.1, 1.1, -1.2), 46, -2, 0.08); // the hut: Morse key, a wry look at the leg
    case 26: return P(id, t, mh(0.25, 1.4, 0.55), mh(0.1, 1.5, -1.0), 44, 2, 0.14); // the glowing words
    case 27: return P(id, t, ld(0.5, 1.45, 1.6), ld(0.15, 1.3, -1.6), 46, -2, 0.08); // London: he reads, frowns
    case 28: return P(id, t, ld(1.1, 1.55, 0.9), ld(0.45, 1.4, -1.75), 42, 2, 0.1); // the officer shrugs and points
    case 29: return P(id, t, ld(-0.1, 1.5, 1.2), ld(-0.2, 1.5, -1.4), 46, -2, 0.08); // typed very seriously
    case 30: return P(id, t, mh(-0.55, 1.35, 1.0), mh(-0.25, 1.15, -1.3), 46, 3, 0.1); // she bursts out laughing
    case 31: return P(id, t, py(32.3, 1.0, -16.6), py(30.0, 1.6, -21), 46, -2, 0.1); // sunrise ridge, ESPANA
    case 32: return P(id, t, bc(2.6, 1.3, 2.8), bc(0.2, 0.8, -3.0), 44, 2, 0.1); // night beach landing
    case 33: return P(id, t, fr(-0.2, 1.45, 0.95), fr(0.5, 1.35, -1.6), 42, -2, 0.12); // the mirror: grey dye, headscarf
    case 34: return P(id, t, fr(0.0, 1.2, 1.6), fr(0.0, 0.9, -1.0), 52, 1, 0.08); // the practice shuffle
    case 35: return P(id, t, fm(2.4, 1.4, 3.6), fm(0, 0.9, -2.5), 44, -2, 0.1); // goats
    case 36: return P(id, t, fm(-1.2, 1.3, 1.6), fm(1.5, 1.6, -9), 42, 2, 0.08); // the convoy; a bored glance
    case 37: return P(id, t, fm(14.8, 1.3, 1.6), fm(14.0, 0.7, -0.8), 46, -2, 0.12); // the radio under the hay
    case 38: return P(id, t, of(1.8, 1.4, 1.6), of(0.1, 1.0, -0.9), 42, 2, 0.12); // the dusty office, the paper blows away
    case 39: return P(id, t, vd(0, 1.6, 1.45), vd(0, 1.6, 0), 40, 0, 0.15); // the medal turns into the light
    case 40: return keyed([ // pull back: small in the spotlight
      { t: t0, pos: vd(0, 1.4, 3.0), look: vd(0, 1.05, 0), fov: 44, roll: 0 },
      { t: t0 + 0.05, dur: 2.4, pos: vd(0, 2.3, 8.5), look: vd(0, 0.9, 0), fov: 44, roll: 0 },
    ], t);
  }
  return { pos: [0, 2, 10], look: [0, 1, 0], fov: 40, roll: 0 };
};
/** Virginia walking across the market (shots 13-16): x relative to MK, at z = 0.4 */
export const vMarket = (t: number) => lerp(-3.4, 3.6, clamp01((t - sa(13)) / (sb(16) - sa(13))));

/** no shakes and no rattle in the house style */
export const kickAt = (_t: number) => 0;
export const rattleAt = (_id: number, _t: number) => 0;

// ---------------- depth of field: off in the house style (lens toggles), kept for the post chain API ----------------
type Dof = { cInf: number; focus?: V3 };
export const dofAt = (_f: number): Dof => ({ cInf: 0 });
