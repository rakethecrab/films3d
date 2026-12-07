// The Virginia Hall cast as lit flat sprites in the 3D world (canvas pool, lit billboard Actors, unlit Fx cards, contact
// shadows: the bridge cast.ts machinery), plus stage(id, t): who stands where in each shot, what they do and when.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, Outfit, Expr, FrontOpts, SideOpts, Prop, INK, SKINS, fxPuff, fxContact, fxShadow, fxSweat, fxSplash, fxBurst, fxZ, mix } from "./toon";
import { FPS, V3, W, SHOTS, smooth, clamp01, lerp, easeOut, at, LY, MK, PY, FM, BC, FO, OF, TR, GS, CF, RM, MH, LD, FR, VD, vLyon, vMarket, convoy, sa, sb } from "./story";
import type { LightName } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number; pitch?: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 1.7 ? [2400, 4000, 4.0] : d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
export let LNAME: LightName = "day";
export const setLight = (l: LightName) => { LNAME = l; };
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1, extra?: [string, (p: Pen) => void]): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = (view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`) + (extra ? "|" + extra[0] : "");
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => { if (view.side) bodySide(p, who.o, s2); else bodyFront(p, who.o, f2); if (extra) extra[1](p); },
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<LightName, [number, number, number]> = { day: [0.2, 0.21, 0.33], night: [0.25, 0.25, 0.4], nightw: [0.3, 0.27, 0.25], sepia: [0.35, 0.3, 0.25], lamp: [0.28, 0.24, 0.24], harsh: [0.25, 0.28, 0.3], candle: [0.28, 0.24, 0.24], snow: [0.35, 0.42, 0.6], dusk: [0.3, 0.32, 0.5], radio: [0.25, 0.3, 0.3], sunrise: [0.3, 0.26, 0.4], morning: [0.28, 0.27, 0.33], barn: [0.3, 0.26, 0.24], dusty: [0.3, 0.27, 0.27], spot: [0.15, 0.15, 0.2] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day" && false) {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// =====================================================================================================================
// Virginia Hall cast: Virginia (four looks), the State Dept official, the Gestapo officer, London, pilots, helpers, goats
// =====================================================================================================================
export type Stage = { places: Place[]; fx: FxPlace[] };
const MUSTARD = "#E0A526";
export const VIRG: Outfit = { jacket: "#C19A6B", dress: "#C19A6B", pants: "#4A3426", boots: "#5a3a22", hat: "bob", hair: "#6B3E26", scarfCol: MUSTARD, woodLeg: true, coatBelt: "#8a6a44", pockets: false, brows: "#2a1a12" };
export const VIRG_SUIT: Outfit = { ...VIRG, jacket: "#2D3A5A", dress: "#2D3A5A", coatBelt: undefined };
export const VIRG_SNOW: Outfit = { ...VIRG, jacket: "#3E5641", dress: "#3E5641", hat: "cap", cap: "#7a5236", coatBelt: "#2e3e30" };
export const VIRG_GREY: Outfit = { ...VIRG, hair: "#A8A8A8" };
export const VIRG_OLD: Outfit = { jacket: "#1c1c1e", dress: "#6B5440", pants: "#8a8a8a", boots: "#1c1c1e", hat: "hair", hair: "#5B7DA6", age: "old", woodLeg: true, pockets: false, brows: "#7a7a7a" };
export const OFFICIAL: Outfit = { jacket: "#2F3238", pants: "#2F3238", boots: "#1c1c1e", hat: "hair", hair: "#3a3430", moustache: "#2a2420", pockets: false, buttons: "#1c1c1e", build: "stout" };
export const GESTAPO: Outfit = { jacket: "#1C1C1E", pants: "#1C1C1E", boots: "#111113", hat: "peaked", cap: "#3a3c40", belt: "#0e0e10", buttons: "#3a3a3e", pockets: false };
export const OPERATOR: Outfit = { jacket: "#8B7B4E", pants: "#6e6140", boots: "#2a1e16", hat: "hair", hair: "#1d1b1f", pockets: true, buttons: "#6a5a3a" };
export const LOFFICER: Outfit = { jacket: "#8B7B4E", pants: "#6e6140", boots: "#2a1e16", hat: "peaked", cap: "#8B7B4E", moustache: "#3a2a1e", belt: "#5a4a2e", buttons: "#e8c45a", build: "stout" };
export const PILOT: Outfit = { jacket: "#6B4A2E", pants: "#4a3a2a", boots: "#2a1e16", hat: "hair", hair: "#c9a060", scarfCol: "#f4f1ea", pockets: false };
const HELP = ["#4a5a6a", "#6a5a3a", "#3a4a3a"];
export const helper = (v: number): Outfit => ({ jacket: HELP[v % 3], pants: "#3a3430", boots: "#2a1e16", hat: "flatcap", cap: v % 2 ? "#1c1c1e" : "#3a2a3a", pockets: v % 2 === 0, moustache: v === 1 ? "#3a2a1e" : undefined });
export const GUIDE: Outfit = { jacket: "#9a8a6a", pants: "#4a3a2a", boots: "#2a1e16", hat: "flatcap", cap: "#1c1c1e", moustache: "#2a1e16", pockets: false, build: "stout" };
export const SAILOR: Outfit = { jacket: "#2a3450", pants: "#2a3450", boots: "#1c1c1e", hat: "flatcap", cap: "#1c1c1e", pockets: false };
const TOWN = [["#7a5a8a", "#3b3f52"], ["#b4583a", "#4a3a2a"], ["#5a7a9a", "#3a3430"], ["#9a8a3a", "#5a4a3a"], ["#4a6a5a", "#2a2a30"], ["#a87a5a", "#4a4440"]];
export const town = (v: number): Outfit => v % 2
  ? { jacket: TOWN[v % 6][0], dress: TOWN[(v + 2) % 6][0], pants: "#3a3430", boots: "#3a2418", hat: "bob", hair: ["#3a2418", "#8a5a2a", "#1d1b1f"][v % 3], pockets: false }
  : { jacket: TOWN[v % 6][0], pants: TOWN[v % 6][1], boots: "#2a1e16", hat: v % 4 ? "flatcap" : "hair", cap: "#4a4440", hair: "#3a2418", moustache: v % 3 ? undefined : "#3a2a1e" };
const VEND: Outfit = { jacket: "#e9e2d4", pants: "#4a4440", boots: "#2a1e16", hat: "flatcap", cap: "#5a4a3a", moustache: "#3a2a1e", build: "stout", pockets: false, sash: "#A23B32" };

type ExprT = Expr | [number, Expr][];
type Spec = {
  o: Outfit; at: V3; i: number; expr?: ExprT; mode?: "stand" | "sit" | "fall" | "stroll"; prop?: Prop; wave?: number; look?: number; phase?: number;
  facing?: -1 | 0 | 1; scale?: number; headTilt?: number; tilt?: number; blink?: number; noBlob?: boolean; roll?: number; pitch?: number; yaw?: number; extra?: [string, (p: Pen) => void];
};
const exprOf = <E extends string>(e: E | [number, E][] | undefined, t: number, def: E): E => {
  if (!e) return def;
  if (typeof e === "string") return e;
  let cur = e[0][1];
  for (const [ts, x] of e) if (t >= ts - LEAD) cur = x;
  return cur;
};
const swapsOf = <E>(e: E | [number, E][] | undefined) => (Array.isArray(e) ? e.slice(1).map((x) => x[0]) : []);
const place = (out: Stage, cam: CamInfo, s: Spec, t: number) => {
  const who = { i: s.i, o: s.o, okey: JSON.stringify(s.o) };
  const lid = s.blink ?? lidAt(t, s.i, swapsOf(s.expr));
  const fo: FrontOpts = { mode: s.mode ?? "stand", expr: exprOf(s.expr, t, "neutral" as Expr), look: s.look ?? 0, blink: lid, prop: s.prop ?? null, wave: s.wave,
    facing: s.facing ?? 0, headTilt: s.headTilt ?? 0, tilt: s.tilt ?? 0, phase: s.phase ?? 0 };
  const pl = person(cam, who, s.at[0], s.at[1], s.at[2], { side: false, mirror: false }, fo, {}, s.scale ?? 1, s.extra);
  if (s.roll) pl.roll = s.roll;
  if (s.pitch !== undefined) { pl.pitch = s.pitch; pl.yaw = s.yaw ?? 0; }
  out.places.push(pl);
  if (!s.noBlob) blob(out, s.at[0], s.at[1], s.at[2], s.scale ?? 1);
};
const fx = (out: Stage, t: number, t0: number, life: number, key: string, cw: number, ch: number, draw: (p: Pen, u: number) => void, p: V3, w: number, h: number, steps = 12, soft = false) => {
  if (t < t0 - LEAD || t > t0 + life) return;
  const u = Math.round(clamp01((t - t0 + LEAD) / life) * steps) / steps;
  out.fx.push({ key: `${key}|${u}`, cw, ch, draw: (q) => draw(q, u), x: p[0], y: p[1], z: p[2], w, h, soft });
};
const still = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, p: V3, w: number, h: number, o: { flat?: boolean; rot?: number; soft?: boolean } = {}) =>
  out.fx.push({ key, cw, ch, draw, x: p[0], y: p[1], z: p[2], w, h, ...o });

// ---------------- effect drawings ----------------
const FONT = (px: number, wt = 900) => `${wt} ${px}px "WojCap", "Inter", sans-serif`;
const text = (p: Pen, s: string, x: number, y: number, px: number, col = "#1c1612", align: CanvasTextAlign = "center", wt = 900) => {
  const g = p.g; g.save(); g.font = FONT(px, wt); g.fillStyle = col; g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y); g.restore();
};
const rad2 = (d: number) => (d * Math.PI) / 180;
const fxStampTool = (p: Pen) => { p.ell(100, 50, 40, 40, "#8a5a34", 7); p.poly([[85, 80], [115, 80], [118, 190], [82, 190]], "#8a5a34", 7); p.poly([[30, 190], [170, 190], [170, 240], [30, 240]], "#3a3a3a", 7); p.poly([[34, 236], [166, 236], [166, 252], [34, 252]], "#c4202c", 4); };
/** the officer's list, k ticks so far, circle on the last line (512 x 640) */
/** any custom card standing on the ground (goats): sized by distance like a person */
const custom = (out: Stage, cam: CamInfo, key: string, draw: (p: Pen) => void, p: V3, scale = 1, mirror = false, blobK = 0.8) => {
  const d = cam.pos.distanceTo(tmp.set(p[0], p[1] + 0.6 * scale, p[2])) / scale, [w, h, k] = tier(d * 1.6);
  out.places.push({ key: `C|${key}`, x: p[0], y: p[1], z: p[2], scale, mirror, size: [w, h, k], draw });
  blob(out, p[0], p[1], p[2], scale * blobK);
};

// ---------------- effect drawings ----------------
/** a white goat in side view on the 600 x 1000 card (feet at y = 975), phase = walk */
const goat = (p: Pen, ph: number, look = 0) => {
  const W2 = "#f4f1ea", I = "#231B1D", sw = Math.sin(ph * Math.PI * 2) * 14;
  for (const [x, s] of [[200, 1], [250, -1], [380, -1], [430, 1]] as const) p.stroke([[x, 800], [x + s * sw, 972]], 13, I);
  p.ell(315, 760, 165, 95, W2, 9);
  p.ell(300, 800, 120, 40, "#e2ddd2", 0);
  p.stroke([[150, 720], [128, 690]], 12, W2); p.stroke([[150, 720], [128, 690]], 3, I);
  const hx = 470 + look * 10, hy = 630;
  p.poly([[440, 700], [470, 640], [520, 650], [500, 720]], W2, 9);
  p.ell(hx + 20, hy, 52, 40, W2, 9);
  p.stroke([[hx - 4, hy - 34], [hx - 34, hy - 80], [hx - 54, hy - 70]], 11, "#9a8a6a");
  p.ell(hx - 18, hy - 6, 22, 10, "#e2ddd2", 6);
  p.dot(hx + 26, hy - 10, 7, I); p.poly([[hx + 40, hy + 30], [hx + 50, hy + 80], [hx + 26, hy + 40]], W2, 6);
  p.stroke([[hx + 56, hy + 12], [hx + 66, hy + 14]], 5, I);
};
/** rain sheet (soft): slanted streaks shifting with the step u */
const fxRain = (p: Pen, u: number) => {
  for (let k = 0; k < 70; k++) { const x = ((k * 53) % 600) + 10, y = ((k * 97 + u * 900) % 1100) - 100; p.stroke([[x, y], [x - 14, y + 70]], 3.2, "rgba(190,210,255,0.55)"); }
};
/** a long cast shadow of a man in a hat (flat on the ground, 200 x 800, feet at the bottom) */
const fxFigShadow = (p: Pen) => {
  const g = p.g; g.fillStyle = "rgba(8,10,20,0.75)"; g.beginPath(); g.moveTo(80, 800); g.lineTo(120, 800); g.lineTo(128, 300); g.lineTo(150, 230); g.lineTo(132, 120);
  g.lineTo(160, 96); g.lineTo(40, 96); g.lineTo(68, 120); g.lineTo(50, 230); g.lineTo(72, 300); g.closePath(); g.fill();
};
/** Morse dots and dashes floating up and fading (300 x 600) */
const fxMorse = (p: Pen, u: number) => {
  const pat = [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1];
  for (let k = 0; k < pat.length; k++) { const y = 560 - ((u * 900 + k * 70) % 600), a = Math.max(0, Math.min(1, y / 200)), x = 150 + Math.sin(k * 1.7 + u * 3) * 70;
    const c = `rgba(255,236,140,${(0.95 * a).toFixed(2)})`;
    if (pat[k]) p.ell(x, y, 13, 13, c, 0); else p.band([[x - 26, y], [x + 26, y]], c, 13, 0, "round"); }
};
/** glowing typed message on a dark band, n characters shown (1200 x 360) */
const fxTyped = (p: Pen, lines: string[], n: number) => {
  const g = p.g; g.fillStyle = "rgba(14,16,26,0.82)"; g.beginPath(); g.roundRect(10, 10, 880, 90 + 130 * lines.length, 30); g.fill();
  g.strokeStyle = "#E0A526"; g.lineWidth = 6; g.stroke();
  let left = n;
  lines.forEach((ln, i) => { const s = ln.slice(0, Math.max(0, left)); left -= ln.length;
    g.save(); g.font = `700 70px "Courier New", monospace`; g.fillStyle = "#ffe8a0"; g.shadowColor = "#ffcf5a"; g.shadowBlur = 18; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(s, 60, 110 + i * 130); g.restore(); });
};
/** the open satchel: press card lifted to show the radio underneath (500 x 400), lift 0..1 */
const fxSatchel = (p: Pen, lift: number) => {
  p.poly([[40, 150], [460, 150], [440, 390], [60, 390]], "#6a4430", 8);
  p.poly([[70, 170], [430, 170], [420, 300], [80, 300]], "#2a1c14", 0);
  p.poly([[110, 190], [390, 190], [390, 290], [110, 290]], "#3a3c3e", 6); // the radio
  for (let k = 0; k < 3; k++) { p.ell(160 + k * 70, 230, 22, 22, "#103020", 4); p.ell(160 + k * 70, 230, 15, 15, "#6CFF9C", 0); }
  p.band([[300, 270], [370, 270]], "#c9c4b8", 10, 3);
  const y = 210 - lift * 150, r = -0.15 * lift;
  const g = p.g; g.save(); g.translate(250, y); g.rotate(r);
  p.poly([[-150, -80], [150, -80], [150, 80], [-150, 80]], "#f2e8d5", 7); p.poly([[-150, -80], [150, -80], [150, -40], [-150, -40]], "#b22222", 0);
  text(p, "NEW YORK POST", 0, -60, 30, "#ffffff"); text(p, "PRESS", 20, 20, 72); p.poly([[-130, -25], [-80, -25], [-80, 50], [-130, 50]], "#6a6258", 0);
  g.restore();
  p.poly([[30, 130], [470, 130], [480, 170], [20, 170]], "#7a5236", 8); // the flap
};
/** footprint decal (flat): a boot print or Cuthbert's neat round print (120 x 200) */
const fxPrint = (p: Pen, round: boolean) => {
  const c = "rgba(110,130,170,0.75)";
  if (round) { p.ell(60, 100, 34, 34, c, 0); p.ell(60, 100, 22, 22, "rgba(150,170,205,0.6)", 0); return; }
  p.ell(60, 70, 34, 52, c, 0); p.ell(60, 160, 26, 30, c, 0);
};
/** falling leaf (soft) */
const fxLeafV = (p: Pen) => { p.poly([[64, 10], [100, 50], [90, 100], [64, 118], [38, 100], [28, 50]], "#c8883a", 6); p.stroke([[64, 20], [64, 116]], 4, "#7a4a1a"); };
/** dust motes in a sunbeam (soft, 400 x 600) */
const fxMotes = (p: Pen, u: number) => { for (let k = 0; k < 40; k++) { const x = (k * 89) % 400, y = (k * 137 + u * 120) % 600; p.ell(x, y, 3 + (k % 3), 3 + (k % 3), "rgba(255,240,210,0.7)", 0); } };
/** a monocle glint (128 x 128) */
const fxGlint = (p: Pen) => { for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; p.band([[64, 64], [64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60]], "#ffffff", 10, 0, "round"); } p.ell(64, 64, 16, 16, "#ffffff", 0); };
/** wind-blown snow (soft, 600 x 400) */
const fxSnowWind = (p: Pen, u: number) => { for (let k = 0; k < 60; k++) { const y = (k * 61) % 400, x = ((k * 113) + u * 1400) % 640 - 20; p.band([[x, y], [x + 30, y + 6]], "rgba(255,255,255,0.85)", 5, 0, "round"); } };
/** gloved fingers counting (soft insert near the hand) */
const fxCount = (p: Pen, n: number) => { for (let k = 0; k < 5; k++) p.band([[60 + k * 26, 200], [60 + k * 26, k < n ? 70 : 150]], "#4a3a2e", 22, 4, "round"); p.ell(110, 220, 80, 50, "#4a3a2e", 4); };

/** the medal pinned on her coat (design canvas, left chest) */
const medalPin = (p: Pen) => {
  const x = 250, y = 600;
  p.poly([[x - 16, y - 40], [x + 16, y - 40], [x + 16, y - 6], [x - 16, y - 6]], "#1F3F8A", 3);
  p.band([[x - 12, y - 40], [x - 12, y - 6]], "#c0262c", 3, 0); p.band([[x + 12, y - 40], [x + 12, y - 6]], "#c0262c", 3, 0);
  p.poly([[x - 7, y - 6], [x + 7, y - 6], [x + 9, y + 30], [x - 9, y + 30]], "#c8964a", 3);
  p.poly([[x - 22, y + 6], [x + 22, y + 6], [x + 22, y + 18], [x - 22, y + 18]], "#c8964a", 3);
  p.ell(x, y + 12, 8, 8, "#e0b070", 2.5);
};
// ---------------- the shots ----------------
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  findSun(cam, SUN);
  const add = (s: Spec) => place(out, cam, s, t);
  const sd = SHOTS[id - 1], t0 = sd.a / FPS;
  const A = (o: V3) => (x: number, y: number, z: number) => at(o, x, y, z);
  const ly = A(LY), mk = A(MK), py = A(PY), fm = A(FM), bc = A(BC), fo = A(FO), of = A(OF), tr = A(TR), gs = A(GS), cf = A(CF), rm = A(RM), mh = A(MH), ld = A(LD), fr = A(FR), vd = A(VD);
  const step = (rate = 1.9) => (t * rate) % 1;
  const rain = (p: V3) => { const u = Math.round(((t * 3) % 1) * 8) / 8; for (const [dx, dz, s] of [[0, 1.0, 3], [-1.6, -2.5, 4.5], [1.2, -6, 6]] as const) out.fx.push({ key: `rain|${u}`, cw: 600, ch: 1000, draw: (q) => fxRain(q, u), x: p[0] + dx, y: 1.6 + s * 0.2, z: p[2] + dz, w: s * 0.7, h: s, soft: true }); };
  const morse = (p: V3, life = 9) => { const u = Math.round(((t - t0) / life) * 60) / 60; out.fx.push({ key: `morse|${u}`, cw: 300, ch: 600, draw: (q) => fxMorse(q, u), x: p[0], y: p[1] + 0.35, z: p[2], w: 0.35, h: 0.7, soft: true }); };
  const typed = (p: V3, lines: string[], tStart: number, cps: number, w = 1.0) => { const n = Math.max(0, Math.floor((t - tStart) * cps)); if (n <= 0) return;
    const ch = 110 + 130 * lines.length; out.fx.push({ key: `typed|${lines[0]}|${n}`, cw: 900, ch, draw: (q) => fxTyped(q, lines, n), x: p[0], y: p[1], z: p[2], w, h: (w * ch) / 900 }); };
  const crowdMarket = () => {
    for (let q = 0; q < 7; q++) { const dir = q % 2 ? 1 : -1, span = 16, x0 = ((q * 3.7 + (t - sa(13)) * 1.1 * dir) % span + span) % span - span / 2, z = 0.9 + (q % 3) * 0.7 - (q > 3 ? 2.0 : 0);
      add({ i: 30 + q, o: town(q), at: mk(x0, 0, z), mode: "stroll", phase: step(1.8 + q * 0.07), expr: q % 3 ? "neutral" : "smile" }); }
    for (let k = 0; k < 4; k++) add({ i: 40 + k, o: { ...VEND, jacket: ["#e9e2d4", "#d9c6a0", "#c9d6e0", "#e2d0c0"][k] }, at: mk(-7 + k * 3.4 + 0.3, 0, -7.6 + ((k % 2) * 0.6)), expr: k % 2 ? "grin" : "smile", wave: k === 1 ? 0.5 + 0.5 * Math.sin(t * 5) : undefined });
  };
  switch (id) {
    // ---------------- Lyon, the hook ----------------
    case 1: case 2: {
      const [vx, vz] = vLyon(t);
      add({ i: 1, o: VIRG, at: ly(vx, 0, vz), mode: "stroll", phase: step(2.3), expr: id === 1 ? [[0, "nervous"], [1.3, "scared"], [2.2, "nervous"]] : "nervous", look: id === 1 && t > 1.3 && t < 2.2 ? -1 : 0 });
      if (id === 1) for (const [dx, dz] of [[-0.6, 0], [0.5, 0.4]]) out.fx.push({ key: "figshadow", cw: 200, ch: 800, draw: fxFigShadow, x: LY[0] + dx, y: 0.02, z: LY[2] - 14 + dz + t * 0.8, w: 0.8, h: 3.4, flat: true, rot: Math.PI + 0.15 });
      break;
    }
    case 3: case 4:
      add({ i: 1, o: VIRG, at: ly(3.8, 0, 0.05), expr: id === 3 ? "scared" : [[0, "neutral"], [W(18), "smile_closed"]], look: id === 3 ? -1 : 0, headTilt: id === 4 ? -10 : 0, tilt: id === 3 ? -3 : 0 });
      break;
    // ---------------- the memory ----------------
    case 5: for (let k = 0; k < 5; k++) { const y = 3.2 - (((t - t0) * 0.5 + k * 0.6) % 3.2); out.fx.push({ key: "leafV", cw: 128, ch: 128, draw: fxLeafV, x: FO[0] - 1.2 + k * 0.6, y, z: FO[2] + 1.5 - (k % 2), w: 0.12, h: 0.12, rot: t * 2 + k, soft: true }); } break;
    // ---------------- the State Department ----------------
    case 6: case 7:
      add({ i: 1, o: VIRG_SUIT, at: id === 6 ? of(0.25, 0.12, -0.1) : of(0.55, 0, 0.25), mode: "sit", expr: id === 6 ? "smile" : [[0, "smile"], [W(39), "nervous"]], prop: id === 6 ? "paper" : null, look: -1 });
      add({ i: 2, o: OFFICIAL, at: of(-0.15, 0.08, -1.8), mode: "sit", expr: id === 6 ? "neutral" : "stern", look: 1, headTilt: id === 7 ? 6 : 0 });
      break;
    case 8: {
      const ds = smooth((t - (W(43) - 0.3)) / 0.25), up = t > W(43) + 0.25 ? smooth((t - W(43) - 0.25) / 0.3) : 0;
      out.fx.push({ key: "stamptool", cw: 200, ch: 260, draw: fxStampTool, x: OF[0] + 0.12, y: 1.42 - 0.38 * ds + 0.3 * up, z: OF[2] - 0.72, w: 0.22, h: 0.29 });
      add({ i: 1, o: VIRG_SUIT, at: of(0.95, 0, -0.1), mode: "sit", expr: [[0, "nervous"], [W(43) + 0.15, "stern"]], look: -1 });
      break;
    }
    // ---------------- the train ----------------
    case 9: add({ i: 1, o: VIRG, at: tr(-0.35, 0.3, -0.22), mode: "sit", expr: [[0, "neutral"], [W(49), "smile_closed"]], look: -1 }); break;
    case 10: {
      add({ i: 1, o: VIRG, at: tr(-0.35, 0.3, -0.22), mode: "sit", expr: [[0, "smile_closed"], [W(55), "grin"]], look: 1 });
      const lift = Math.round(smooth((t - t0 - 0.3) / 0.8) * 12) / 12;
      out.fx.push({ key: `satchel|${lift}`, cw: 500, ch: 400, draw: (q) => fxSatchel(q, lift), x: TR[0] - 0.28, y: 0.72, z: TR[2] - 0.25, w: 0.52, h: 0.42 });
      break;
    }
    // ---------------- the Gestapo office ----------------
    case 11: add({ i: 3, o: GESTAPO, at: gs(-0.15, 0, -1.6), expr: "stern", wave: t > W(62) ? 0.2 : 0.9, look: -1 }); break;
    case 12: add({ i: 3, o: GESTAPO, at: gs(-1.15, 0, -1.55), expr: [[0, "stern"], [W(69), "grin"]], look: 1, tilt: 6 });
      if (t > W(69) - 0.1) out.fx.push({ key: "glint", cw: 128, ch: 128, draw: fxGlint, x: GS[0] - 1.08, y: 1.72, z: GS[2] - 1.4, w: 0.07 + 0.05 * Math.sin((t - W(69)) * 9) ** 2, h: 0.07 + 0.05 * Math.sin((t - W(69)) * 9) ** 2 }); break;
    case 20: add({ i: 3, o: GESTAPO, at: gs(0.75, 0, -1.4), expr: [[0, "stern"], [W(116), "grin"]], look: 1, wave: 0.6 }); break;
    // ---------------- the market ----------------
    case 13: case 14: case 15: case 16: {
      crowdMarket();
      const x = vMarket(t), walk = id < 16 || x < 3.5;
      add({ i: 1, o: VIRG, at: mk(x, 0, 0.4), mode: walk ? "stroll" : "stand", phase: step(2.0), expr: id === 13 ? "neutral" : id === 14 ? "nervous" : id === 15 ? "pained" : [[0, "nervous"], [W(97), "relief"]] });
      const standUp = id === 16 && t > W(94) && t < W(97) - 0.1;
      add({ i: 4, o: GESTAPO, at: mk(-2.6, standUp ? 0 : 0.05, -3.05), mode: standUp ? "stand" : "sit", prop: id === 13 || (id === 14 && t < W(83)) ? "paper" : null, expr: id >= 14 && (id > 14 || t > W(83)) ? "stern" : "neutral", look: 1 });
      add({ i: 5, o: { ...GESTAPO, hat: "flatcap", cap: "#2a2a2e" }, at: mk(-1.8, 0.05, -3.1), mode: "sit", expr: "neutral", look: -1 });
      if (id === 15) { const p = mk(x, 0, 0.4); out.fx.push({ key: "sweat", cw: 120, ch: 160, draw: fxSweat, x: p[0] + 0.15, y: 1.72 - 0.25 * ((t * 1.3) % 1), z: p[2] + 0.05, w: 0.05, h: 0.07 }); }
      break;
    }
    // ---------------- the cafe back room ----------------
    case 17:
      add({ i: 1, o: VIRG, at: cf(0, 0, -1.05), expr: "smile", wave: 0.3 });
      for (const [q, x, z] of [[0, -1.0, -0.7], [1, 1.0, -0.65], [2, 0.75, 0.75]] as const) add({ i: 10 + q, o: helper(q), at: cf(x, 0, z), expr: q === 1 ? "grin" : "smile", headTilt: 6 * Math.sin(t * 4 + q) });
      break;
    case 18:
      add({ i: 1, o: VIRG, at: cf(2.55, 0, 0.55), expr: "whistle", look: -1, wave: 0.0 });
      add({ i: 12, o: PILOT, at: cf(1.65, -0.78, 1.3), expr: "nervous", look: 1 });
      add({ i: 13, o: { ...PILOT, hair: "#3a2418" }, at: cf(1.95, -0.82, 1.12), expr: "scared", look: 1, noBlob: true });
      break;
    case 19: add({ i: 1, o: VIRG, at: cf(-2.0, 0.02, -2.05), mode: "sit", expr: "neutral", look: 1 }); morse(cf(-1.95, 1.05, -1.6)); break;
    case 21: add({ i: 1, o: VIRG, at: rm(0.45, 0, -0.65), expr: [[0, "scared"], [W(117), "stern"]], look: 1 }); break;
    // ---------------- the Pyrenees ----------------
    case 22: add({ i: 6, o: GUIDE, at: py(-1.2, 0, -2.4 - (t - t0) * 0.4), mode: "stroll", phase: step(1.5), expr: "stern" });
      add({ i: 1, o: VIRG_SNOW, at: py(0.2, 0, -0.6 - (t - t0) * 0.4), mode: "stroll", phase: step(1.4), expr: "pained" }); break;
    case 23: {
      const z = 0.25 - (t - t0) * 0.45;
      add({ i: 1, o: VIRG_SNOW, at: py(0.7, 0, z), mode: "stroll", phase: step(1.4), expr: "pained" });
      for (let k = 0; k < 6; k++) { const pz = z + 0.35 + k * 0.32, round = k % 2 === 0; out.fx.push({ key: `print${round}`, cw: 120, ch: 200, draw: (q) => fxPrint(q, round), x: PY[0] + 0.7 + (round ? 0.09 : -0.09), y: 0.012, z: PY[2] + pz, w: round ? 0.1 : 0.12, h: round ? 0.1 : 0.22, flat: true, rot: 0 }); }
      break;
    }
    case 24: { const u = Math.round(((t * 1.6) % 1) * 10) / 10;
      add({ i: 1, o: VIRG_SNOW, at: py(0.5, 0, -(t - t0) * 0.3), mode: "stroll", phase: step(1.3), expr: "pained", tilt: 9 });
      add({ i: 6, o: GUIDE, at: py(-1.3, 0, -2.6 - (t - t0) * 0.3), mode: "stroll", phase: step(1.4), expr: "stern" });
      out.fx.push({ key: `snowwind|${u}`, cw: 600, ch: 400, draw: (q) => fxSnowWind(q, u), x: PY[0] + 1.0, y: 1.3, z: PY[2] + 0.8, w: 2.4, h: 1.6, soft: true }); break; }
    case 31: add({ i: 1, o: VIRG_SNOW, at: py(30.4, 0, -20.1), expr: [[0, "smile"], [W(167), "grin"]], wave: smooth((t - t0 - 0.2) / 0.4) }); break;
    // ---------------- the mountain hut ----------------
    case 25: add({ i: 1, o: { ...VIRG_SNOW, hat: "bob" }, at: mh(-0.3, 0.22, -1.4), mode: "sit", expr: [[0, "neutral"], [W(136), "smile_closed"]], look: -1, headTilt: -6 }); morse(mh(0.3, 1.05, -0.92)); break;
    case 26: add({ i: 1, o: { ...VIRG_SNOW, hat: "bob" }, at: mh(-0.3, 0.22, -1.4), mode: "sit", expr: "smile_closed", look: 1 });
      typed(mh(0.18, 1.62, -0.75), ["CUTHBERT BEING", "TIRESOME BUT", "I CAN COPE."], W(138) - 0.1, 14, 0.4); break;
    case 30: add({ i: 1, o: { ...VIRG_SNOW, hat: "bob" }, at: mh(-0.3, 0.22, -1.4), mode: "sit", expr: [[0, "shock"], [W(161), "laugh"]], tilt: t > W(161) ? 8 + 4 * Math.sin(t * 9) : 0 }); break;
    // ---------------- London ----------------
    case 27: case 28: case 29:
      add({ i: 7, o: OPERATOR, at: ld(-0.2, 0.22, -1.55), mode: "sit", expr: id === 27 ? [[0, "neutral"], [W(149), "nervous"]] : id === 28 ? "nervous" : "stern", look: id === 28 ? 1 : 0, headTilt: id === 27 && t > W(149) ? 8 : 0 });
      add({ i: 8, o: LOFFICER, at: ld(0.6, 0, -1.8), expr: id === 28 ? "stern" : "neutral", wave: id === 28 ? (t < W(154) ? 0.2 : 1) : undefined, look: -1, headTilt: id === 28 && t < W(154) ? 10 : 0 });
      if (id === 29) typed(ld(-0.15, 1.8, -0.9), ["IF CUTHBERT", "TIRESOME, HAVE", "HIM ELIMINATED."], W(156), 13, 0.55);
      break;
    // ---------------- the beach ----------------
    case 32: add({ i: 1, o: VIRG, at: bc(0.3, 0, lerp(-3.3, -2.3, smooth((t - t0) / 1.4))), mode: "stroll", phase: step(1.6), expr: "stern" });
      add({ i: 9, o: SAILOR, at: bc(1.1, 0.12, -4.2), mode: "sit", expr: "neutral", look: -1 }); break;
    // ---------------- the disguise ----------------
    case 33: { const sw = t > W(177); if (Math.abs(t - W(177)) < 0.35) fx(out, t, W(177) - 0.1, 0.4, "puff", 300, 300, (q, u) => fxPuff(q, u), fr(0.35, 1.75, -0.9), 0.6, 0.6);
      add({ i: 1, o: sw ? VIRG_GREY : VIRG, at: fr(0.35, 0, -1.0), expr: sw ? "smile_closed" : "neutral", look: 1 }); break; }
    case 34: { const x = lerp(-1.1, 0.9, clamp01((t - t0) / 2.2)), done = t > W(185);
      add({ i: 1, o: VIRG_OLD, at: fr(x, 0, -0.9), mode: done ? "stand" : "stroll", phase: step(1.0), tilt: 11, expr: done ? "smile_closed" : "neutral", headTilt: done ? 8 : 0 }); break; }
    // ---------------- the farm ----------------
    case 35: case 36: {
      const vx = id === 35 ? lerp(-0.6, 0.6, clamp01((t - t0) / 1.2)) : 0.8;
      add({ i: 1, o: VIRG_OLD, at: fm(vx, 0, -2.2), mode: id === 35 ? "stroll" : "stand", phase: step(1.0), tilt: 10, expr: id === 36 && t > W(194) ? "smile_closed" : "neutral", look: id === 36 ? -1 : 0 });
      for (let g = 0; g < 5; g++) { const gx = vx + [-1.4, -0.7, 0.9, 1.5, -0.2][g] + (id === 35 ? (t - t0) * 0.5 : 0), gz = -2.2 + [0.6, -0.5, 0.4, -0.7, 1.0][g], ph = (t * 1.5 + g * 0.27) % 1;
        custom(out, cam, `goat|${g % 2}|${Math.round(ph * 8)}`, (q) => goat(q, Math.round(ph * 8) / 8, g % 2), fm(gx, 0, gz), 0.75, g % 2 === 1); }
      if (id === 36) { const cx = convoy(t) + FM[0] - 18 + 5.0; add({ i: 11, o: GESTAPO, at: [cx, 0.85, FM[2] - 9 + 1.15], expr: [[0, "neutral"], [W(191), "stern"], [W(192) - 0.2, "neutral"]], look: 1, noBlob: true });
        if (t > W(194)) { const n = Math.min(3, Math.floor((t - W(194)) * 5) + 1); out.fx.push({ key: `count${n}`, cw: 220, ch: 260, draw: (q) => fxCount(q, n), x: FM[0] + 1.15, y: 1.15, z: FM[2] - 2.1, w: 0.14, h: 0.17 }); } }
      break;
    }
    case 37: add({ i: 1, o: VIRG_OLD, at: fm(13.85, 0.02, -1.15), mode: "sit", expr: "stern", look: 1 }); morse(fm(14.35, 0.35, -0.85)); break;
    case 38: { add({ i: 2, o: { ...OFFICIAL, hair: "#9a9a9a", moustache: "#9a9a9a", brows: "#8a8a8a" }, at: of(-0.15, 0.32, -1.8), mode: "sit", expr: t > W(201) ? "shock" : "nervous", look: 1 });
      const u = Math.round(((t - t0) / 3) * 30) / 30; out.fx.push({ key: `motes|${u}`, cw: 400, ch: 600, draw: (q) => fxMotes(q, u), x: OF[0] + 1.0, y: 1.5, z: OF[2] - 0.6, w: 1.4, h: 2.1, soft: true }); break; }
    case 40: { const off = t > W(220) ? (t - W(220)) * 1.2 : 0;
      add({ i: 1, o: VIRG, extra: ["medal", medalPin], at: vd(-off, 0, 0), mode: off > 0 ? "stroll" : "stand", phase: step(1.8), expr: [[0, "smile_closed"], [W(216), "smile"]], headTilt: t > W(217) && t < W(219) ? 10 : 0 }); break; }
  }
  return out;
};
