// The Wojtek cast as lit flat sprites in the 3D world (canvas pool, lit billboard Actors, unlit Fx cards, contact
// shadows: the bridge cast.ts machinery), plus stage(id, t): who stands where in each shot, what they do and when.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, Outfit, Expr, FrontOpts, SideOpts, Prop, INK, SKINS, fxPuff, fxContact, fxShadow, fxSweat, fxSplash, fxBurst, fxZ, mix } from "./toon";
import { FPS, V3, W, SHOTS, smooth, clamp01, lerp, easeOut, at, DK, RD, CP, TN, HU, CM, CS, ZO, PK, BG, SHIP, lapse, shipOff } from "./story";
import { bearFront, BearOpts, crate, vodkaBottle } from "./bear";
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
const CONTACT: Record<LightName, [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], tent: [0.3, 0.27, 0.33], night: [0.25, 0.25, 0.4], morning: [0.28, 0.26, 0.33], dream: [0.3, 0.33, 0.45], smoke: [0.3, 0.27, 0.33], badge: [0.3, 0.3, 0.3], zoo: [0.35, 0.36, 0.42], zoosun: [0.3, 0.29, 0.36], sunset: [0.3, 0.22, 0.33] };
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
// Wojtek cast: the bear (bear.ts), the Keeper, Polish soldiers, the boy, the spy, the British officer, the old veteran
// =====================================================================================================================
export type Stage = { places: Place[]; fx: FxPlace[] };
export const KEEPER: Outfit = { jacket: "#C2A878", pants: "#9c875a", boots: "#3a2a1e", hat: "sidecap", cap: "#B89B66", patch: true, scarf: true, moustache: "#3a2a1e", build: "stout", buttons: "#8a7448" };
const SOLD = ["#b5a06e", "#c7ae80", "#a99566", "#bba574"];
export const soldierW = (v: number): Outfit => ({ jacket: SOLD[v % 4], pants: "#8f7d55", boots: "#3a2a1e", hat: "sidecap", cap: v % 2 ? "#a8915e" : "#B89B66", patch: true,
  moustache: v % 3 === 1 ? "#3a2a1e" : undefined, skin: v % 4 === 3 ? SKINS[2] : undefined, buttons: "#8a7448", build: v % 5 === 4 ? "stout" : "adult" });
export const BOY: Outfit = { jacket: "#EDE3D0", pants: "#d9cdb4", boots: "#6a4a30", hat: "hair", hair: "#1d1b1f", sash: "#3E4E7A", build: "kid", pockets: false };
export const SPY: Outfit = { jacket: "#3A3A40", pants: "#2c2c30", boots: "#1e1e22", hat: "flatcap", cap: "#4a4a52", pockets: false, buttons: "#1e1e22" };
export const SPY_BARE: Outfit = { ...SPY, hat: "hair", hair: "#2a2420" };
export const BRIT: Outfit = { jacket: "#8B7B4E", pants: "#6e6140", boots: "#2a1e16", hat: "peaked", cap: "#8B7B4E", moustache: "#3a2a1e", belt: "#5a4a2e", buttons: "#e8c45a" };
export const VET: Outfit = { jacket: "#5C4632", pants: "#4a3a2a", boots: "#2a1e16", hat: "flatcap", cap: "#8c8c8c", moustache: "#c4c4c4", brows: "#9a9a9a", age: "old", build: "stout", pockets: false };
export const BRONZE: Outfit = { jacket: "#8a5a2a", pants: "#7a4e24", boots: "#5a3a1c", hat: "sidecap", cap: "#8a5a2a", skin: "#a8743a", brows: "#5a3a1c", buttons: "#6a4420", pockets: true };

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
type BearExprT = NonNullable<BearOpts["expr"]>;
type BSpec = Omit<BearOpts, "expr"> & { at: V3; scale?: number; expr?: BearExprT | [number, BearExprT][]; noBlob?: boolean; pitch?: number; yaw?: number; i?: number };
const placeBear = (out: Stage, cam: CamInfo, s: BSpec, t: number) => {
  const { at: p, scale = 1.3, noBlob, pitch, yaw, i = 7, ...o } = s;
  const expr = exprOf(s.expr, t, "happy" as BearExprT);
  const blink = o.blink ?? (o.bronze ? 0 : lidAt(t, i, swapsOf(s.expr)));
  const d = cam.pos.distanceTo(tmp.set(p[0], p[1] + 1.2 * scale, p[2])) / scale;
  const [w, h, k] = tier(d * (o.cub ? 1.6 : 1));
  const light = light2D(cam, false);
  const bo: BearOpts = { ...o, expr, blink, light };
  const pl: Place = { key: `BEAR|${fkey(bo)}`, x: p[0], y: p[1], z: p[2], scale, size: [w, h, k], draw: (pen) => bearFront(pen, bo) };
  if (pitch !== undefined) { pl.pitch = pitch; pl.yaw = yaw ?? 0; }
  out.places.push(pl);
  if (!noBlob) blob(out, p[0], p[1], p[2], scale * (o.cub ? 0.8 : 1.5));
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
/** white-gloved MP hand, palm out, arm coming in from the right (400 x 400) */
const fxStopHand = (p: Pen) => {
  p.poly([[400, 250], [255, 236], [250, 330], [400, 340]], "#8B7B4E", 9);
  p.band([[262, 232], [256, 334]], "#a8975e", 18, 3);
  for (let k = 0; k < 4; k++) { const x = 140 + k * 36; p.poly([[x - 15, 220], [x - 15, 92 + Math.abs(k - 1.5) * 16], [x + 15, 92 + Math.abs(k - 1.5) * 16], [x + 15, 220]], "#ffffff", 9); p.ell(x, 92 + Math.abs(k - 1.5) * 16, 15, 14, "#ffffff", 9, 180, 360); }
  p.poly([[110, 290], [100, 210], [105, 196], [125, 200], [140, 240]], "#ffffff", 9);
  p.ell(185, 255, 88, 72, "#ffffff", 9);
  p.ell(185, 255, 86, 70, "#ffffff", 0);
  for (let k = 0; k < 3; k++) p.stroke([[158 + k * 36, 200], [158 + k * 36, 226]], 4, "#c9c4b8");
};
/** the spy's flat cap flying off (200 x 120) */
const fxCap = (p: Pen) => { p.ell(100, 70, 86, 38, "#4a4a52", 8); p.ell(112, 86, 60, 12, "#33333a", 6, 0, 180); };
/** grey smoke billow (400 x 400) */
const fxSmoke = (p: Pen, t: number, c = "70,68,74") => {
  for (let i = 0; i < 7; i++) {
    const a = rad2(200 + i * 25), d = 50 + 120 * t, r = (60 + 15 * (i % 3)) * (0.8 + 0.6 * t);
    p.ell(200 + d * Math.cos(a), 260 + d * Math.sin(a) * 0.9 - 80 * t, r, r * 0.85, `rgba(${c},${(0.8 * (1 - t * 0.7)).toFixed(3)})`, 0);
  }
};
/** sand / dust puff (300 x 300) */
const fxDust = (p: Pen, t: number) => {
  for (let i = 0; i < 8; i++) {
    const a = rad2(150 + i * 30), d = 30 + 110 * t, r = (40 + 18 * (i % 3)) * (0.7 + 0.7 * t);
    p.ell(150 + d * Math.cos(a) * 1.2, 200 + d * Math.sin(a) * 0.5 - 40 * t, r, r * 0.8, `rgba(226,204,160,${(0.9 * (1 - t)).toFixed(3)})`, 0);
  }
};
/** shower water from the bucket (256 x 512) */
const fxShower = (p: Pen, t: number) => {
  for (let k = 0; k < 9; k++) { const x = 40 + k * 22, y = ((t * 900 + k * 97) % 520) - 80; p.stroke([[x, y], [x - 4, y + 70]], 7, "rgba(170,220,255,0.85)"); }
  for (let k = 0; k < 6; k++) p.ell(30 + k * 40, 490, 16, 9, "rgba(220,242,255,0.8)", 0);
};
/** steam wisps (400 x 400) */
const fxSteamW = (p: Pen, t: number) => {
  for (let i = 0; i < 6; i++) { const x = 60 + i * 55 + 20 * Math.sin(t * 6 + i), y = 330 - ((t * 200 + i * 60) % 300), r = 22 + (i % 3) * 8, a = 0.22 * Math.sin(Math.PI * (330 - y) / 300); p.ell(x, y, r, r * 0.8, `rgba(245,245,250,${Math.max(0, a).toFixed(3)})`, 0); }
};
/** soap bubble pop (120 x 120) */
const fxPop = (p: Pen, t: number) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, r0 = 20 + 30 * t; p.stroke([[60 + Math.cos(a) * r0, 60 + Math.sin(a) * r0], [60 + Math.cos(a) * (r0 + 14), 60 + Math.sin(a) * (r0 + 14)]], 6); } };
/** the orders (600 x 420) */
const fxOrders = (p: Pen) => {
  p.poly([[10, 10], [590, 14], [586, 410], [14, 406]], "#f6f1e2", 6);
  text(p, "ORDERS:", 300, 110, 92); text(p, "EMBARK FOR ITALY", 300, 230, 62);
  for (let k = 0; k < 3; k++) p.stroke([[80, 300 + k * 30], [520 - k * 60, 300 + k * 30]], 6, "#9a917e");
  p.ell(480, 360, 44, 30, null, 5); text(p, "HQ", 480, 360, 30, "#7a2b24");
};
/** the form in the typewriter, n = characters shown (512 x 384) */
const fxTyped = (p: Pen, n: number) => {
  p.poly([[0, 0], [512, 0], [512, 384], [0, 384]], "#f6f1e2", 0);
  for (let k = 0; k < 6; k++) p.stroke([[30, 60 + k * 52], [482, 60 + k * 52]], 2, "#cfc6b0");
  text(p, "RANK:", 40, 92, 38, "#6a6458", "left", 700); text(p, "SERIAL No.", 40, 196, 38, "#6a6458", "left", 700);
  const a = "PRIVATE", b = "22";
  text(p, a.slice(0, Math.min(a.length, n)), 190, 92, 48, "#1c1612", "left");
  if (n > a.length) text(p, b.slice(0, n - a.length), 290, 196, 64, "#1c1612", "left");
};
/** the paybook (512 x 360), stamped or not */
const fxPaybook = (p: Pen, stamped: boolean) => {
  p.poly([[10, 10], [502, 10], [502, 350], [10, 350]], "#a5774a", 8);
  p.stroke([[40, 10], [40, 350]], 5, "#7d5733");
  text(p, "PAYBOOK", 270, 110, 80, "#2a1c10"); text(p, "PTE. WOJTEK", 270, 210, 56, "#2a1c10");
  if (stamped) { const g = p.g; g.save(); g.translate(300, 285); g.rotate(-0.12); g.strokeStyle = "#c4202c"; g.lineWidth = 8; g.strokeRect(-150, -38, 300, 76); text(p, "APPROVED", 0, 2, 54, "#c4202c"); g.restore(); }
};
/** rubber stamp (200 x 260) */
const fxStampTool = (p: Pen) => { p.ell(100, 50, 40, 40, "#8a5a34", 7); p.poly([[85, 80], [115, 80], [118, 190], [82, 190]], "#8a5a34", 7); p.poly([[30, 190], [170, 190], [170, 240], [30, 240]], "#3a3a3a", 7); p.poly([[34, 236], [166, 236], [166, 252], [34, 252]], "#c4202c", 4); };
/** the officer's list, k ticks so far, circle on the last line (512 x 640) */
const NAMES = ["KOWALSKI", "NOWAK", "WÓJCIK", "KAMIŃSKI", "ZIELIŃSKI", "MAZUR", "PTE. WOJTEK"];
const fxList = (p: Pen, k: number, circle: number) => {
  p.poly([[10, 10], [502, 10], [502, 630], [10, 630]], "#8a6a44", 10);
  p.poly([[40, 60], [472, 60], [472, 610], [40, 610]], "#f6f1e2", 4);
  p.poly([[190, 20], [322, 20], [322, 70], [190, 70]], "#b9bcc2", 6);
  NAMES.forEach((n, i) => {
    const y = 120 + i * 70;
    text(p, n, 70, y, i === 6 ? 46 : 40, "#2a2620", "left", i === 6 ? 900 : 700);
    p.poly([[400, y - 22], [444, y - 22], [444, y + 22], [400, y + 22]], null, 4);
    if (i < k) p.stroke([[404, y], [418, y + 16], [446, y - 26]], 9, "#1c3f8a");
  });
  if (circle > 0) { const pts: [number, number][] = []; for (let i = 0; i <= 40 * circle; i++) { const a = -2.6 + (i / 40) * Math.PI * 2.1; pts.push([210 + Math.cos(a) * 170, 540 + Math.sin(a) * 44]); } p.stroke(pts, 8, "#c4202c"); }
};
/** fountain pen (80 x 320), nib at the bottom */
const fxPen = (p: Pen) => { p.poly([[28, 10], [52, 10], [54, 230], [26, 230]], "#1f2a44", 6); p.poly([[30, 230], [50, 230], [40, 300]], "#e8c45a", 5); p.stroke([[30, 40], [50, 40]], 4, "#e8c45a"); };
/** the company badge: gold circle, a brown bear upright carrying a large shell (600 x 600) */
const fxBadge = (p: Pen) => {
  p.ell(300, 300, 280, 280, "#d9a93a", 14); p.ell(300, 300, 236, 236, "#f2e2b0", 10); p.ell(300, 300, 262, 262, null, 5);
  const g = p.g; g.save(); g.translate(300 - 0.43 * 300, 300 - 0.43 * 600); g.scale(0.43, 0.43);
  bearFront(new Pen(g), { pose: "shell", expr: "proud", blink: 0 }); g.restore();
};
/** gleam streak (512 x 128) */
const fxGleam = (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,240,0.95)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 44, 512, 40); p.ell(256, 64, 26, 26, "#fffbe8", 0); };
/** falling leaf (128 x 128) */
const fxLeaf = (p: Pen) => { p.poly([[64, 10], [100, 50], [90, 100], [64, 118], [38, 100], [28, 50]], "#d9822b", 6); p.stroke([[64, 20], [64, 116]], 4, "#8a4a1a"); };
/** shell trail across the sky (512 x 64) */
const fxTrail = (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, "rgba(240,235,225,0)"); gr.addColorStop(1, "rgba(250,246,236,0.9)"); g.fillStyle = gr; g.fillRect(0, 26, 500, 12); p.ell(500, 32, 10, 8, "#3a3a3a", 0); };
/** soft sun shaft (256 x 512) */
const fxBeam = (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "rgba(255,236,170,0.0)"); gr.addColorStop(0.4, "rgba(255,236,170,0.32)"); gr.addColorStop(1, "rgba(255,236,170,0.12)"); g.fillStyle = gr; g.beginPath(); g.moveTo(90, 0); g.lineTo(166, 0); g.lineTo(256, 512); g.lineTo(0, 512); g.fill(); };
const fxTear = (p: Pen) => { p.poly([[30, 4], [50, 40], [44, 58], [30, 62], [16, 58], [10, 40]], "#9fd3ff", 4); };
const fxFlash = (p: Pen, t: number) => fxBurst(p, t, "#ffd27a", 12, 30, 220);
const fxCrate = (p: Pen) => crate(p, 160, 120, 300, 220, 8);

// ---------------- staging ----------------
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  findSun(cam, SUN);
  const add = (s: Spec) => place(out, cam, s, t);
  const bear = (s: BSpec) => placeBear(out, cam, s, t);
  const sd = SHOTS[id - 1], t0 = sd.a / FPS, t1 = sd.b / FPS;
  const d = (x: number, y: number, z: number) => at(DK, x, y, z), r = (x: number, y: number, z: number) => at(RD, x, y, z);
  const c = (x: number, y: number, z: number) => at(CP, x, y, z), n = (x: number, y: number, z: number) => at(TN, x, y, z);
  const h = (x: number, y: number, z: number) => at(HU, x, y, z), m = (x: number, y: number, z: number) => at(CM, x, y, z);
  const s = (x: number, y: number, z: number) => at(CS, x, y, z), zo = (x: number, y: number, z: number) => at(ZO, x, y, z);
  const k = (x: number, y: number, z: number) => at(PK, x, y, z);
  const carryCrate = (p: V3, sc = 1) => still(out, "crate", 320, 240, fxCrate, [p[0], p[1] + 1.02 * sc, p[2] + 0.12], 0.46 * sc, 0.34 * sc);
  const sweat = (p: V3, ph: number) => { const u = ((t * 1.4 + ph) % 1); out.fx.push({ key: "sweat", cw: 120, ch: 160, draw: fxSweat, x: p[0] + 0.22 + 0.15 * u, y: p[1] + 1.62 + 0.1 * u - 0.3 * u * u, z: p[2] + 0.05, w: 0.06, h: 0.08 }); };
  switch (id) {
    case 1: case 2: {
      const stop = W(4) - 0.12, u = smooth((t - t0) / (stop - t0));
      const walking = id === 1 && t < stop;
      bear({ at: d(id === 1 ? lerp(-0.85, -0.3, u) : -0.3, 0, 0.4), cap: true, pose: walking ? "walk" : "stand", phase: (t * 1.6) % 1, facing: id === 1 && t < stop ? -1 : 0,
        expr: id === 1 ? [[0, "happy"], [stop, "surprised"], [W(7), "sheepish"]] : "sheepish", earsDown: id === 2 || t > W(6), look: id === 2 ? 1 : 0 });
      if (id === 1) {
        for (let q = 0; q < 3; q++) { const g = 0.28 + 0.12 * q + 0.03 * (t - t0); add({ i: 20 + q, o: soldierW(q), at: [0.05, 7 * g * 0.98, 1 + 9.3 * g], mode: "stroll", phase: (t * 1.8 + q * 0.3) % 1, expr: "smile", noBlob: true }); }
        const hu = easeOut((t - stop + 0.18) / 0.3);
        if (t > stop - 0.25) out.fx.push({ key: "stophand", cw: 400, ch: 400, draw: fxStopHand, x: d(0, 0, 0)[0] + lerp(1.0, 0.05, hu), y: 1.5, z: -0.15, w: -0.5, h: 0.5 });
      }
      break;
    }
    case 3: case 4: {
      const ho = id === 4 ? smooth((t - W(29) + 0.1) / 0.7) : 0;
      add({ i: 1, o: BOY, at: r(0.38, 0, 0.1), expr: ho > 0.5 ? "smile_closed" : "smile", look: -1, prop: ho < 0.5 ? "paper" : null });
      add({ i: 2, o: KEEPER, at: r(-0.42, 0, 0.32), expr: [[0, "smile"], [W(25), "grin"]], look: 1, prop: ho < 0.3 ? "tins" : null, tilt: 4 });
      add({ i: 3, o: soldierW(0), at: r(-1.15, 0, -0.45), expr: "smile", look: 1, tilt: 6 });
      add({ i: 4, o: soldierW(1), at: r(1.2, 0, -0.35), expr: "smile_closed", look: -1, tilt: -6 });
      add({ i: 5, o: soldierW(2), at: r(0.15, 0, -1.0), expr: "smile", tilt: 3 });
      for (const [q, x, z] of [[0, -6.5, -1.2], [1, -8, -0.6], [2, 6.2, -1.4], [3, 9.5, -1.0], [4, -12, -1.5]] as const)
        add({ i: 50 + q, o: soldierW(q + 1), at: r(x, 0, z), expr: q % 2 ? "smile" : "neutral", mode: q === 1 ? "sit" : "stand", look: x < 0 ? 1 : -1 });
      const cp = [lerp(0.38, -0.36, ho), lerp(0.58, 0.66, ho) + 0.08 * Math.sin(ho * Math.PI), lerp(0.24, 0.48, ho)] as const;
      bear({ at: r(cp[0], cp[1], cp[2]), cub: true, scale: 0.3, pose: "sit", expr: ho > 0.9 ? "curious" : "happy", look: ho > 0.6 ? -1 : 0, noBlob: true, facing: ho > 0.6 ? -1 : 0 });
      for (let q = 0; q < 3; q++) still(out, `dust${q}`, 400, 400, (p) => fxSmoke(p, 0.5 + 0.1 * q, "226,200,160"), r(-6 + q * 7, 1.2, -6 - q), 7, 5, { soft: true });
      break;
    }
    case 5: {
      add({ i: 2, o: KEEPER, at: n(-0.2, 0, 0.05), mode: "sit", expr: [[0, "smile_closed"], [W(39), "laugh"]], look: 1 });
      bear({ at: n(0.02, 0.24, 0.3), cub: true, scale: 0.32, pose: "bottle", expr: "drink", noBlob: true, phase: t });
      break;
    }
    case 6: {
      const P = -Math.PI / 2;
      [-1.8, -0.6, 0.6, 1.8].forEach((x, q) => {
        const o = q === 2 ? KEEPER : soldierW(q + 1);
        add({ i: 30 + q, o: { ...o, hat: "hair", hair: "#3a2a20" }, at: n(x, 0.47, 1.02), expr: "smile_closed", blink: 1, pitch: P, noBlob: true });
      });
      const br = 0.012 * Math.sin(t * 2.6);
      bear({ at: n(0.62, 0.62 + br, -0.05), cub: true, scale: 0.45, pose: "curl", pitch: P, noBlob: true, phase: t * 0.4 });
      fx(out, t, W(44), 0.9, "z", 120, 160, (p, u) => fxZ(p, u), n(-1.7, 0.9, 0.2), 0.25, 0.32, 8);
      break;
    }
    case 7: {
      bear({ at: c(0.32, 0, 0.05), scale: 1.0, pose: "wrestle", expr: "happy", tilt: -8 });
      add({ i: 3, o: soldierW(0), at: c(-0.3, 0.1, 0.35), mode: "fall", expr: "laugh", roll: -0.5, noBlob: true });
      add({ i: 4, o: soldierW(1), at: c(-1.7, 0, -1.0), expr: "laugh", look: 1 });
      add({ i: 5, o: soldierW(3), at: c(1.75, 0, -0.9), expr: "laugh", look: -1, wave: 1 });
      add({ i: 6, o: soldierW(2), at: c(-2.6, 0, -1.8), expr: "grin", look: 1 });
      add({ i: 7, o: soldierW(4), at: c(-0.5 + 0.8 * (t - t0), 0, -6.5), mode: "stroll", phase: (t * 1.8) % 1, expr: "smile" });
      fx(out, t, W(48) + 0.05, 0.9, "sand", 300, 300, (p, u) => fxDust(p, u), c(-0.2, 0.35, 0.5), 1.4, 1.4, 10, true);
      break;
    }
    case 8: {
      bear({ at: c(3.15, 0, 0.2), scale: 1.0, pose: "beer", expr: [[0, "drink"], [W(53) + 0.15, "bliss"]] });
      add({ i: 4, o: soldierW(1), at: c(4.05, 0, -0.35), expr: "laugh", prop: "beer", look: -1 });
      add({ i: 5, o: soldierW(3), at: c(2.2, 0, -1.0), expr: "grin", prop: "beer", look: 1 });
      add({ i: 7, o: soldierW(4), at: c(5.0 - 0.8 * (t - t0), 0, -5.5), mode: "stroll", phase: (t * 1.8) % 1, expr: "smile" });
      fx(out, t, W(51) - 0.05, 0.35, "pop", 500, 500, (p, u) => fxBurst(p, u, "#fff3b0", 8, 20, 160), c(3.5, 1.2, 0.35), 0.35, 0.35, 6);
      break;
    }
    case 9: {
      const u = smooth((t - t0) / (W(63) - t0));
      add({ i: 9, o: SPY, at: h(lerp(1.5, 0.35, u), 0, lerp(4.6, 2.15, u)), mode: "stroll", phase: (t * 1.1) % 1, expr: "nervous", look: Math.sin(t * 3) > 0 ? 1 : -1, tilt: 6, facing: -1 });
      fx(out, t, t0, 30, "steam", 400, 400, (p, u2) => fxSteamW(p, u2 * 20 % 1), h(0.4, 2.75, 0.2), 1.2, 1.2, 60, true);
      break;
    }
    case 10: {
      const open = W(64) + 0.1, scream = W(66) - 0.05;
      bear({ at: h(-0.55, 0.06, -0.25), pose: "tub", bubbles: true, expr: [[0, "calm"], [W(68), "surprised"]], look: t > W(67) ? 1 : 0, facing: t > W(67) ? 1 : 0, noBlob: true });
      add({ i: 9, o: t > scream ? SPY_BARE : SPY, at: h(0.1, 0, 2.0), expr: [[0, "nervous"], [scream, "shock"]], look: -1 });
      if (t > scream) { const u = clamp01((t - scream) / 0.8); out.fx.push({ key: "cap", cw: 200, ch: 120, draw: fxCap, x: h(0.1, 0, 0)[0] + 0.1 * u, y: 1.9 + 1.4 * u - 0.6 * u * u, z: h(0, 0, 2.0)[2], w: 0.3, h: 0.18, rot: u * 6 }); }
      fx(out, t, W(69), 0.3, "popb", 120, 120, (p, u) => fxPop(p, u), h(-0.45, 1.75, -0.1), 0.18, 0.18, 6);
      if (t < open + 0.3) void 0;
      fx(out, t, t0, 30, "steam", 400, 400, (p, u2) => fxSteamW(p, u2 * 20 % 1), h(-1.0, 1.9, -0.9), 1.0, 1.0, 60, true);
      break;
    }
    case 11: case 12: {
      const got = id === 12 || t > W(75) - 0.05;
      bear({ at: h(-0.1, 0.06, -0.45), pose: got ? "beer" : "tub", bubbles: true, expr: id === 11 ? [[0, "happy"], [W(75), "drink"]] : "bliss", noBlob: true });
      add({ i: 2, o: KEEPER, at: h(0.75, 0, -0.85), expr: "grin", prop: got ? null : "beer", look: -1, wave: got ? 1 : undefined });
      if (id === 12) {
        add({ i: 3, o: soldierW(0), at: h(-1.0, 0, 0.55), expr: "laugh", wave: 1 });
        add({ i: 4, o: soldierW(2), at: h(-1.15, 0, -0.55), expr: "grin", wave: 1 });
        fx(out, t, W(79) - 0.1, 30, "shower", 256, 512, (p, u) => fxShower(p, (u * 30) % 1), h(-0.12, 1.7, -0.6), 0.5, 1.0, 120, true);
      }
      fx(out, t, t0, 30, "steam", 400, 400, (p, u2) => fxSteamW(p, u2 * 20 % 1), h(-1.0, 1.9, -1.2), 1.0, 1.0, 60, true);
      break;
    }
    case 13: {
      const slap = W(84) - 0.08;
      add({ i: 3, o: soldierW(0), at: m(-1.1, 0, -1.85), expr: [[0, "neutral"], [slap, "shock"]], tilt: 5, look: 1 });
      add({ i: 2, o: KEEPER, at: m(-0.5, 0, -2.05), expr: [[0, "neutral"], [slap, "stern"]], tilt: 4 });
      add({ i: 4, o: soldierW(1), at: m(0.62, 0, -2.1), expr: [[0, "neutral"], [slap, "nervous"]], tilt: -4 });
      add({ i: 5, o: soldierW(3), at: m(1.2, 0, -1.8), expr: [[0, "neutral"], [slap, "stern"]], tilt: -5, look: -1 });
      bear({ at: m(0.06, 0, -2.4), scale: 1.22, expr: "curious", headTilt: t > W(85) ? 12 : 0, cap: false });
      const u = easeOut((t - slap + 0.18) / 0.18);
      if (t > slap - 0.18) still(out, "orders", 600, 420, fxOrders, m(0.2, 0.86 + 0.5 * (1 - u), -1.0), 0.5, 0.35, { flat: true, rot: 0.08 });
      fx(out, t, slap, 0.35, "slap", 500, 500, (p, u2) => fxBurst(p, u2, "#fff3b0", 10, 30, 200), m(0.2, 0.95, -1.0), 0.7, 0.7, 6);
      break;
    }
    case 15: {
      add({ i: 11, o: BRIT, at: d(1.72, 0, 0.95), expr: "stern", prop: "clipboard", look: 1, facing: 1 });
      const tap = t > W(96) - 0.1 && t < W(98) + 0.4 ? Math.abs(Math.sin((t - W(96)) * 12)) : 0;
      still(out, "pen", 80, 320, fxPen, d(2.55, 1.48 + 0.04 * tap, 1.32), 0.035, 0.15, { rot: -0.6 });
      break;
    }
    case 16: {
      bear({ at: d(-10, 0, 3.6), pose: t < t0 + 1.6 ? "sit" : "sit", expr: "sad", earsDown: true, look: 1, facing: 1 });
      break;
    }
    case 17: {
      add({ i: 2, o: KEEPER, at: m(-1.8, 0, -1.08), mode: "sit", expr: "stern", look: 1 });
      bear({ at: m(-0.55, 0, 0.05), cap: true, expr: "proud", facing: -1 });
      break;
    }
    case 18: {
      const nch = Math.floor(clamp01((t - W(117) + 0.1) / (W(119) + 0.3 - W(117))) * 9);
      still(out, `typed${nch}`, 512, 384, (p) => fxTyped(p, nch), m(-1.55, 0.99, -0.72), 0.36, 0.27);
      break;
    }
    case 19: {
      const hit = W(122) - 0.04, u = t < hit ? smooth((t - hit + 0.35) / 0.35) : 1 - smooth((t - hit - 0.15) / 0.3);
      still(out, t > hit ? "paybookS" : "paybook", 512, 360, (p) => fxPaybook(p, t > hit), m(-0.5, 0.795, -0.45), 0.32, 0.225, { flat: true });
      still(out, "stamp", 200, 260, fxStampTool, m(-0.42, 0.9 + 0.35 * (1 - u), -0.38), 0.14, 0.18);
      fx(out, t, hit, 0.3, "thump", 500, 500, (p, u2) => fxBurst(p, u2, "#fff3b0", 10, 30, 200), m(-0.42, 0.85, -0.4), 0.4, 0.4, 6);
      break;
    }
    case 20: {
      bear({ at: m(0.65, 0, -1.3), cap: true, pose: "salute", expr: "proud", headTilt: -3 });
      add({ i: 2, o: KEEPER, at: m(-0.4, 0, -1.9), expr: "grin", look: 1 });
      break;
    }
    case 21: {
      const ticks = Math.min(6, Math.floor(clamp01((t - t0) / (W(134) - t0)) * 6.99)), circle = clamp01((t - W(136)) / 0.6);
      still(out, `list${ticks}|${Math.round(circle * 10)}`, 512, 640, (p) => fxList(p, ticks, circle), d(2.65, 1.15, -4.35), 0.42, 0.525);
      const py = 1.15 + 0.525 * (0.5 - (120 + Math.min(6, ticks + (t > W(134) ? 0 : 0.5)) * 70) / 640);
      still(out, "pen", 80, 320, fxPen, d(2.7 + 0.04 * Math.sin(t * 9), py + 0.07, -4.3), 0.04, 0.16, { rot: 0.35 });
      break;
    }
    case 22: {
      const lookUp = W(139) - 0.05;
      add({ i: 11, o: BRIT, at: d(1.95, 0, -4.55), expr: [[0, "stern"], [lookUp, "shock"], [W(140) + 0.6, "stern"]], prop: "clipboard", look: 1, facing: 1, headTilt: t > lookUp ? -6 : 0 });
      bear({ at: d(2.62, 0, -3.5), cap: true, expr: "calm", headTilt: t > W(140) + 0.3 && t < W(140) + 0.6 ? 8 : 0, look: -1 });
      add({ i: 20, o: soldierW(0), at: d(1.35, 0, -3.45), expr: "neutral" });
      add({ i: 21, o: soldierW(1), at: d(3.75, 0, -3.5), expr: "neutral" });
      add({ i: 22, o: soldierW(2), at: d(4.7, 0, -3.55), expr: "neutral" });
      break;
    }
    case 23: {
      for (let q = 0; q < 8; q++) { const p = s(-5.5 + q * 1.3 + 0.4 * (t - t0), 0, 9 - q * 0.7); add({ i: 40 + q, o: soldierW(q), at: p, mode: "stroll", phase: (t * 1.6 + q * 0.37) % 1, expr: q % 2 ? "stern" : "nervous" }); if (q % 2 === 0) carryCrate(p); }
      for (let q = 0; q < 4; q++) fx(out, t, t0 + 0.25 + q * 0.5, 1.4, `smk${q % 2}`, 400, 400, (p, u) => fxSmoke(p, u, "150,140,130"), s(-30 + q * 22, 14 + q * 4, -200 - q * 30), 40, 40, 14, true);
      for (let q = 0; q < 3; q++) fx(out, t, t0 + 0.2 + q * 0.6, 0.3, "flash", 500, 500, (p, u) => fxFlash(p, u), s(-20 + q * 24, 12 + q * 5, -210 - q * 25), 16, 16, 6);
      break;
    }
    case 24: {
      for (let q = 0; q < 5; q++) { const p = s(-3.0 + q * 1.3 + 0.5 * (t - t0), 0, 0.6 - q * 0.25); add({ i: 40 + q, o: soldierW(q), at: p, mode: "stroll", phase: (t * 1.4 + q * 0.3) % 1, expr: q % 2 ? "nervous" : "scared", look: 0, tilt: 5 }); carryCrate(p); }
      for (let q = 0; q < 3; q++) { const u = clamp01((t - t0 - q * 0.4) / 0.9); if (u > 0 && u < 1) out.fx.push({ key: "trail", cw: 512, ch: 64, soft: true, draw: fxTrail, x: s(-14 + 30 * u, 0, 0)[0], y: 12 + q * 2 + 2 * Math.sin(u * 3), z: s(0, 0, -8 - q * 3)[2], w: 6, h: 0.75 }); }
      fx(out, t, t0 + 0.6, 0.35, "flash", 500, 500, (p, u) => fxFlash(p, u), s(14, 6, -70), 10, 10, 6);
      add({ i: 46, o: KEEPER, at: s(-0.6, 0, 3.0), expr: "scared", look: 0, tilt: -4 });
      break;
    }
    case 25: {
      const ppl: [V3, Outfit, number][] = [[s(1.0, 0, -0.3), KEEPER, 2], [s(2.05, 0, -0.95), soldierW(0), 3], [s(0.15, 0, 0.15), soldierW(1), 4], [s(2.9, 0, -0.15), soldierW(3), 5]];
      ppl.forEach(([p, o, i], q) => { const bk = 4 + 3 * Math.sin(t * 7 + q); add({ i, o, at: p, expr: q % 2 ? "pained" : "nervous", tilt: bk, mode: "stand" }); carryCrate([p[0], p[1] - 0.04 * Math.abs(Math.sin(t * 7 + q)), p[2]]); sweat(p, q * 0.27); });
      break;
    }
    case 26: case 27: {
      const pick = W(160) - 0.1, lift = id === 27 ? smooth((t - pick) / 1.1) : 0;
      const holding = id === 27 && t > pick;
      bear({ at: s(-1.6, 0, -0.5), pose: holding ? "carry" : "stand", lift, expr: id === 26 ? "curious" : t > pick + 0.8 ? "proud" : holding ? "effort" : "curious",
        headTilt: id === 26 ? (t < W(158) + 0.3 ? -12 : 12) : 0, look: id === 26 ? 1 : 0 });
      if (!holding) still(out, "crate", 320, 240, fxCrate, s(-1.45, 0.17, -0.1), 0.46, 0.34);
      add({ i: 2, o: KEEPER, at: s(-0.35, 0, 0.35), expr: id === 27 && t > W(161) ? "shock" : "nervous", look: -1, prop: id === 26 ? null : null });
      if (id === 27) still(out, "beam", 256, 512, fxBeam, s(-1.7, 2.2, -0.7), 2.0, 4.2, { soft: true });
      break;
    }
    case 28: {
      const u = lapse(t), trips = 3, ph = (u * trips) % 1, go = ph < 0.5, a = go ? ph * 2 : 2 - ph * 2;
      const p = s(lerp(-0.6, 3.3, a), 0, lerp(0.8, 0.5, a));
      bear({ at: p, pose: "carry", lift: 0, phase: (t * 2.2) % 1, facing: go ? 1 : -1, expr: "happy" });
      add({ i: 6, o: KEEPER, at: s(1.1, 0, 3.4), expr: "grin", look: 1, wave: 1 });
      add({ i: 5, o: soldierW(1), at: s(5.9, 0, 0.6), expr: "smile", look: -1, wave: 1 });
      add({ i: 4, o: soldierW(2), at: s(-1.6, 0, 1.2), expr: "laugh", look: 1 });
      break;
    }
    case 29: {
      bear({ at: c(0.1, 0, 0), stripes: t > W(178), expr: t > W(179) ? "proud" : "curious", look: 1, facing: 1 });
      add({ i: 2, o: KEEPER, at: c(0.95, 0, 0.35), expr: "smile", look: -1, wave: 0.4, tilt: -4 });
      break;
    }
    case 30: {
      const u = smooth((t - t0) / 1.2), w = 2.2 * Math.max(0.06, Math.sin(u * Math.PI / 2));
      still(out, "badge", 600, 600, fxBadge, at(BG, 0, 1.6, 0), w, 2.2);
      const g = clamp01((t - W(189)) / 0.5);
      if (g > 0 && g < 1) still(out, "gleam", 512, 128, fxGleam, at(BG, -1.2 + 2.4 * g, 1.6 + 1.0 - 2.0 * g, 0.05), 1.2, 0.3, { rot: -0.6, soft: true });
      break;
    }
    case 31: case 32: {
      const heard = id === 32 && t > W(208);
      bear({ at: zo(-0.5, 0, -3.6), pose: "sit", grey: true, expr: heard ? "curious" : "calm", headTilt: heard ? 0 : -6, look: heard ? 1 : 0, earsDown: !heard });
      if (id === 31) { const u = clamp01((t - t0) / (t1 - t0)); out.fx.push({ key: "leaf", cw: 128, ch: 128, draw: fxLeaf, x: zo(-0.1 + 0.3 * Math.sin(u * 7), 0, 0)[0], y: 2.6 - 1.9 * u, z: zo(0, 0, -2.6)[2], w: 0.12, h: 0.12, rot: u * 5 }); }
      if (id === 32) add({ i: 12, o: VET, at: zo(0.6, 0, 0.35), expr: "whistle", look: -1, wave: 0.8 });
      break;
    }
    case 33: {
      const u = smooth((t - t0) / 1.6);
      bear({ at: zo(lerp(-0.45, -0.15, u), 0, lerp(-3.4, -0.6, u)), pose: u < 1 ? "walk" : "lean", phase: (t * 1.5) % 1, grey: true, expr: u < 1 ? "curious" : "happy", facing: u < 1 ? 1 : 1, headTilt: u >= 1 ? 6 : 0 });
      add({ i: 12, o: VET, at: zo(0.6, 0, 0.35), expr: u < 1 ? "whistle" : "relief", look: -1, wave: u >= 1 ? 0.3 : 0.8 });
      if (u >= 1) out.fx.push({ key: "tear", cw: 60, ch: 64, draw: fxTear, x: zo(0.5, 0, 0)[0], y: 1.5 - ((t * 0.5) % 0.1), z: zo(0, 0, 0.5)[2], w: 0.03, h: 0.032 });
      break;
    }
    case 34: {
      const [dx] = shipOff(34, t), y = SHIP.deck, z = SHIP.z0 + 0.6;
      bear({ at: d(1.0 + dx, y, z), cap: true, expr: "proud", pose: "wave", noBlob: true });
      [-1.9, -0.9, 1.9, 2.8].forEach((o, q) => add({ i: 20 + q, o: soldierW(q), at: d(1.0 + dx + o, y, z + 0.1), expr: "grin", wave: q % 2 ? 1 : undefined, noBlob: true }));
      break;
    }
    case 35: {
      bear({ at: k(0.32, 1.6, 0.05), bronze: true, pose: "walk", phase: 0.3, expr: "calm", blink: 0, facing: 1, noBlob: true });
      add({ i: 13, o: BRONZE, at: k(-0.48, 1.6, 0.12), mode: "stroll", phase: 0.3, expr: "smile", blink: 0, facing: 1, skin: undefined, noBlob: true } as Spec);
      break;
    }
  }
  return out;
};
void lerp; void INK; void fxPuff; void W; void easeOut; void fxSplash; void fxShadow; void mix; void vodkaBottle; void PK; void CS; void bodySide; void DK;
