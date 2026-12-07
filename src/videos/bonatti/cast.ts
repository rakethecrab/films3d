// The Virginia Hall cast as lit flat sprites in the 3D world (canvas pool, lit billboard Actors, unlit Fx cards, contact
// shadows: the bridge cast.ts machinery), plus stage(id, t): who stands where in each shot, what they do and when.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, Outfit, Expr, FrontOpts, SideOpts, Prop, INK, SKINS, fxPuff, fxContact, fxShadow, fxSweat, fxSplash, fxBurst, fxZ, mix } from "./toon";
import { FPS, V3, W, WE, smooth, clamp01, lerp, easeOut, at, shotDef, RG, KR, SM, BC, BE, PZ, PR, CT, ST, STEP, TENT, rg, kr, sm, groundAt, crestX, crestZ, zig, carryUp, buckled, sa, sb, SPLIT_ID } from "./story";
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
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3; fwd?: THREE.Vector3 };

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
const CONTACT: Record<LightName, [number, number, number]> = { day: [0.25, 0.26, 0.36], beach: [0.3, 0.28, 0.3], snow: [0.35, 0.42, 0.62], dusk: [0.32, 0.34, 0.56], night: [0.3, 0.34, 0.52],
  flash: [0.32, 0.34, 0.46], sunrise: [0.34, 0.3, 0.46], overcast: [0.36, 0.36, 0.4], court: [0.28, 0.24, 0.24], study: [0.28, 0.24, 0.24], press: [0.3, 0.3, 0.32] };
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
// "No Tent" cast: the climber (1954 / 1964 / 2007), Amir Mahdi, the summit pair, the team, crowds, judge, pressman
// =====================================================================================================================
export type Stage = { places: Place[]; fx: FxPlace[] };
const BOOT = "#4A2F1E";
export const BON: Outfit = { jacket: "#D7263D", pants: "#3a2a2a", boots: BOOT, hat: "beanie", cap: "#1F3A5F", bobble: "#D7263D", goggles: "up", mitt: "#D7263D", pack: true, buttons: "#B8893B", frost: true };
export const BON64: Outfit = { jacket: "#D7263D", pants: "#4a3a34", boots: "#2a1e16", hat: "hair", hair: "#3A2618", pockets: false, buttons: "#9a1a2c" };
export const BON07: Outfit = { jacket: "#D7263D", pants: "#5a5048", boots: "#2a1e16", hat: "hair", hair: "#B9B9B9", glasses: true, pockets: false, buttons: "#9a1a2c", brows: "#8a8a8a" };
export const MAHDI: Outfit = { jacket: "#1E9E8F", pants: "#3a3430", boots: BOOT, hat: "pakol", cap: "#CDB891", moustache: "#1A1A1A", scarfCol: "#6B4226", mitt: "#1E9E8F", rope: "#C9A66B", pockets: false, buttons: "#13675d" };
export const LAC: Outfit = { jacket: "#2E5AAC", pants: "#2a2e3a", boots: BOOT, hat: "beanie", cap: "#8C8C8C", stubble: "#3a2a20", mitt: "#2E5AAC", buttons: "#1d3a70" };
export const COMP: Outfit = { jacket: "#2F6B3A", pants: "#2a3028", boots: BOOT, hat: "hood", hood: "#2F6B3A", beard: "#3A2618", mitt: "#2F6B3A", buttons: "#1f4626" };
const TEAM = ["#C9A227", "#7A5230", "#6F7378", "#A89A6A"];
export const teammate = (v: number): Outfit => ({ jacket: TEAM[v % 4], pants: "#3a3430", boots: BOOT, hat: v % 3 === 0 ? "beanie" : v % 3 === 1 ? "flatcap" : "pakol", cap: ["#5a4a3a", "#3a3c40", "#b9a27a", "#6a5a4a"][v % 4],
  beard: v % 2 === 0 ? ["#3A2618", "#5a3a22", "#2a1e16", "#6a5040"][v % 4] : undefined, moustache: v % 2 ? "#3a2618" : undefined, mitt: v % 2 ? "#8a7a60" : undefined, pockets: v % 2 === 0 });
const TOWN = [["#7a5a3a", "#3b3f52"], ["#c9b48a", "#4a3a2a"], ["#2a3450", "#3a3430"], ["#8a3a32", "#5a4a3a"], ["#4a6a5a", "#2a2a30"], ["#a87a5a", "#4a4440"]];
export const town = (v: number): Outfit => v % 2
  ? { jacket: TOWN[v % 6][0], dress: TOWN[(v + 2) % 6][0], pants: "#3a3430", boots: "#3a2418", hat: "bob", hair: ["#3a2418", "#8a5a2a", "#1d1b1f"][v % 3], pockets: false }
  : { jacket: TOWN[v % 6][0], pants: TOWN[v % 6][1], boots: "#2a1e16", hat: v % 4 ? "flatcap" : "hair", cap: "#4a4440", hair: "#3a2418", moustache: v % 3 ? undefined : "#3a2a1e", pockets: false };
const SELLER: Outfit = { jacket: "#2F5D50", pants: "#3a3430", boots: "#2a1e16", hat: "flatcap", cap: "#4B4B4B", moustache: "#3a2a1e", pockets: false, build: "stout" };
const JUDGE: Outfit = { jacket: "#1C1C1C", dress: "#1C1C1C", pants: "#1C1C1C", boots: "#111111", hat: "hair", hair: "#9a9a9a", glasses: true, jabot: true, pockets: false, brows: "#7a7a7a", build: "stout" };
const PRESSMAN: Outfit = { jacket: "#5a6a7a", pants: "#3a3430", boots: "#2a1e16", hat: "flatcap", cap: "#3a3c40", moustache: "#3a2a1e", pockets: true, scarfCol: "#e9e2d4" };
const BEACH: Outfit = { jacket: "#E85A4A", pants: "#f4f1ea", boots: "#c9a060", hat: "stetson", cap: "#e9cf8f", pockets: false, buttons: "#ffffff" };

type ExprT = Expr | [number, Expr][];
type Spec = {
  o: Outfit; at: V3; i: number; expr?: ExprT; mode?: FrontOpts["mode"]; prop?: Prop; wave?: number; look?: number; phase?: number;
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
  if (!s.noBlob) blob(out, s.at[0], s.mode === "ledge" ? s.at[1] + 0.5 : s.at[1], s.at[2], s.scale ?? 1);
};
const fx = (out: Stage, t: number, t0: number, life: number, key: string, cw: number, ch: number, draw: (p: Pen, u: number) => void, p: V3, w: number, h: number, steps = 12, soft = false) => {
  if (t < t0 - LEAD || t > t0 + life) return;
  const u = Math.round(clamp01((t - t0 + LEAD) / life) * steps) / steps;
  out.fx.push({ key: `${key}|${u}`, cw, ch, draw: (q) => draw(q, u), x: p[0], y: p[1], z: p[2], w, h, soft });
};
const custom = (out: Stage, cam: CamInfo, key: string, draw: (p: Pen) => void, p: V3, scale = 1, mirror = false, blobK = 0.8) => {
  const d = cam.pos.distanceTo(tmp.set(p[0], p[1] + 0.6 * scale, p[2])) / scale, [w, h, k] = tier(d * 1.6);
  out.places.push({ key: `C|${key}`, x: p[0], y: p[1], z: p[2], scale, mirror, size: [w, h, k], draw });
  if (blobK) blob(out, p[0], p[1], p[2], scale * blobK);
};

// ---------------- effect drawings ----------------
const FONT = (px: number, wt = 900) => `${wt} ${px}px "WojCap", "Inter", sans-serif`;
const rad2 = (d: number) => (d * Math.PI) / 180;
/** white cartoon shout lines bursting up-right (300 x 300) */
const fxShout = (p: Pen, u: number) => { const k = 0.6 + 0.4 * u;
  for (let i = 0; i < 3; i++) { const a = rad2(-80 + i * 32); p.band([[150 + Math.cos(a) * 60 * k, 220 + Math.sin(a) * 60 * k], [150 + Math.cos(a) * 140 * k, 220 + Math.sin(a) * 140 * k]], "#ffffff", 14, 5, "round"); } };
/** sound ripple arcs travelling down (600 x 300) */
const fxRipple = (p: Pen, u: number) => { for (let k = 0; k < 3; k++) { const v = (u + k / 3) % 1, r = 60 + 220 * v; p.g.globalAlpha = 1 - v; p.arc(300, 30, r, r * 0.5, 20, 160, 10, "#fff3c8"); } p.g.globalAlpha = 1; };
/** dotted ghost of a tent or a sleeping bag; it pops like a bubble near the end (600 x 400) */
const fxGhost = (p: Pen, bag: boolean, u: number) => {
  const g = p.g, pop = u > 0.75; g.save(); g.setLineDash([22, 18]); g.lineWidth = 12; g.strokeStyle = "#ffffff"; g.lineCap = "round";
  if (!pop) { g.globalAlpha = Math.min(1, u * 4); g.beginPath();
    if (bag) { g.ellipse(300, 230, 250, 110, 0, 0, 7); g.moveTo(80, 200); g.ellipse(120, 220, 60, 70, 0, 0, 7); }
    else { g.moveTo(40, 360); g.lineTo(300, 50); g.lineTo(560, 360); g.closePath(); g.moveTo(300, 50); g.lineTo(300, 360); }
    g.stroke(); }
  g.restore();
  if (pop) { const k = (u - 0.75) / 0.25; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; p.band([[300 + Math.cos(a) * (90 + 120 * k), 210 + Math.sin(a) * (60 + 90 * k)], [300 + Math.cos(a) * (130 + 150 * k), 210 + Math.sin(a) * (80 + 110 * k)]], "#ffffff", 12, 4, "round"); } }
};
/** big red question mark (300 x 400) */
const fxRedQ = (p: Pen) => { const g = p.g; g.font = "900 330px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 26; g.strokeStyle = INK; g.strokeText("?", 150, 210); g.fillStyle = "#e0262c"; g.fillText("?", 150, 210); };
/** route dot (64 x 64) */
const fxDot = (p: Pen) => p.ell(32, 32, 20, 20, "#ffffff", 7);
/** glass jar "ARIA" with n blue air bubbles (300 x 400); breathing scale k */
const fxJar = (p: Pen, n: number) => {
  p.poly([[60, 90], [240, 90], [250, 360], [50, 360]], "rgba(220,240,255,0.55)", 9);
  p.poly([[70, 60], [230, 60], [230, 96], [70, 96]], "#8a939b", 8);
  p.poly([[80, 250], [220, 250], [222, 320], [78, 320]], "#f6ecd2", 6);
  const g = p.g; g.font = '900 52px "WojCap", "Inter", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = INK; g.fillText("ARIA", 150, 288);
  const B: [number, number, number][] = n >= 3 ? [[105, 150, 36], [190, 140, 40], [150, 210, 34]] : [[150, 190, 16]];
  for (const [x, y, r] of B) { p.ell(x, y, r, r, "#5ab0ff", 6); p.ell(x - r * 0.35, y - r * 0.35, r * 0.25, r * 0.25, "#d8efff", 0); }
};
/** frozen breath puff with ice crystals (300 x 300) */
const fxBreath = (p: Pen, u: number) => { const g = p.g; g.globalAlpha = 1 - u; p.ell(150 + 60 * u, 150 - 20 * u, 50 + 50 * u, 38 + 30 * u, "#ffffff", 0);
  for (let i = 0; i < 6; i++) { const x = 120 + i * 25, y = 190 + 60 * u + (i % 2) * 20; p.stroke([[x - 8, y], [x + 8, y]], 4, "#d8f0ff"); p.stroke([[x, y - 8], [x, y + 8]], 4, "#d8f0ff"); } g.globalAlpha = 1; };
/** glittering ice chips flying in arcs (400 x 400) */
const fxChips = (p: Pen, u: number) => { for (let i = 0; i < 9; i++) { const a = rad2(200 + i * 16), d = 40 + 170 * u, x = 200 + Math.cos(a) * d, y = 260 + Math.sin(a) * d + 260 * u * u;
  p.poly([[x - 12, y], [x, y - 14], [x + 12, y], [x, y + 12]], i % 2 ? "#cfe8ff" : "#9fd0ff", 4); } };
/** confetti (600 x 1000) falling with u */
const fxConfetti = (p: Pen, u: number) => { const C = ["#009246", "#ffffff", "#CE2B37", "#FFD23F", "#5ab0ff"];
  for (let i = 0; i < 70; i++) { const x = (i * 83) % 600, y = ((i * 137) % 1000 + u * 700) % 1000, a = i + u * 9; p.poly([[x, y], [x + 18 * Math.cos(a), y + 18 * Math.sin(a)], [x + 18 * Math.cos(a) - 8 * Math.sin(a), y + 18 * Math.sin(a) + 8 * Math.cos(a)], [x - 8 * Math.sin(a), y + 8 * Math.cos(a)]], C[i % 5], 0); } };
/** chalk circle drawing itself (600 x 200) */
const fxChalk = (p: Pen, u: number) => { const pts: [number, number][] = []; for (let i = 0; i <= 40 * u; i++) { const a = rad2(-200 + (i / 40) * 370); pts.push([300 + 270 * Math.cos(a), 100 + 70 * Math.sin(a)]); } if (pts.length > 1) p.stroke(pts, 12, "#f4f4ec"); };
/** a dark seated silhouette inside the glowing tent (300 x 400) */
const fxSilh = (p: Pen, hood: boolean, lean = 0) => { const c = "#5a3a14", g = p.g; g.save(); g.translate(150, 400); g.rotate(lean); g.translate(-150, -400);
  // a seated climber's shadow on the canvas: bean body with shoulders, neck, round head, a hood or a beanie bobble, one arm cupped to the mouth
  g.fillStyle = c; g.beginPath(); g.moveTo(60, 400); g.bezierCurveTo(50, 300, 70, 225, 150, 220); g.bezierCurveTo(230, 225, 250, 300, 240, 400); g.closePath(); g.fill();
  g.fillRect(138, 190, 24, 40); g.beginPath(); g.arc(150, 140, 62, 0, 7); g.fill();
  if (hood) { g.beginPath(); g.arc(150, 132, 74, Math.PI * 0.9, Math.PI * 2.1); g.fill(); } else { g.beginPath(); g.arc(150, 70, 16, 0, 7); g.fill(); g.fillRect(92, 100, 116, 22); }
  g.strokeStyle = c; g.lineWidth = 14; g.lineCap = "round"; g.beginPath(); g.moveTo(215, 250); g.quadraticCurveTo(250, 200, 205, 160); g.stroke();
  g.beginPath(); g.arc(205, 158, 16, 0, 7); g.fill(); g.restore(); };
/** POV: two red mittens on the ice-axe shaft (1000 x 600) */
const fxPov = (p: Pen) => { p.band([[620, 600], [520, 40]], "#A0703C", 46, 9, "round");
  p.poly([[380, 70], [520, 20], [690, 60], [560, 90]], "#8A939B", 9);
  p.ell(330, 520, 120, 95, "#D7263D", 10); p.ell(260, 470, 45, 55, "#D7263D", 9);
  p.ell(600, 330, 110, 88, "#D7263D", 10); p.ell(680, 290, 42, 52, "#D7263D", 9);
  for (const [x, y] of [[330, 600], [600, 420]] as const) p.poly([[x - 90, y - 10], [x + 90, y - 10], [x + 100, y + 80], [x - 100, y + 80]], "#D7263D", 10); };
/** the newspaper card (720 x 960) from the btex canvas */
import { newsTex } from "./btex";
const fxPaper = (p: Pen) => { const img = newsTex().image as HTMLCanvasElement; p.g.drawImage(img, 0, 0, 720, 960); p.g.strokeStyle = INK; p.g.lineWidth = 10; p.g.strokeRect(5, 5, 710, 950); };
/** the rubber stamp (200 x 260) */
const fxStampTool = (p: Pen) => { p.ell(100, 50, 40, 40, "#8a5a34", 7); p.poly([[85, 80], [115, 80], [118, 190], [82, 190]], "#8a5a34", 7); p.poly([[30, 190], [170, 190], [170, 240], [30, 240]], "#3a3a3a", 7); p.poly([[34, 236], [166, 236], [166, 252], [34, 252]], "#c4202c", 4); };
/** a red mitten turning the valve (300 x 300), turn u */
const fxValveMitt = (p: Pen, u: number) => { const g = p.g; g.save(); g.translate(150, 150); g.rotate(-0.6 + u * 1.2); g.translate(-150, -150); p.ell(150, 170, 110, 85, "#D7263D", 9); p.ell(70, 120, 40, 50, "#D7263D", 8); g.restore(); };
/** a crate carried on the head (custom extra on a porter card) */
const crateOnHead = (p: Pen) => { p.poly([[170, 70], [430, 70], [430, 200], [170, 200]], "#9C6B3C", 9); p.stroke([[170, 135], [430, 135]], 5, "#6a4424"); };
/** medal on the chest */
const medalPin = (p: Pen) => { const x = 250, y = 600; p.poly([[x - 14, y - 40], [x, y - 10], [x + 14, y - 40]], "#009246", 3); p.ell(x, y + 6, 18, 18, "#e8c45a", 3); };
/** a boot print (flat, 120 x 200) */
const fxPrint = (p: Pen) => { const c = "rgba(110,130,170,0.75)"; p.ell(60, 70, 34, 52, c, 0); p.ell(60, 160, 26, 30, c, 0); };
/** wind-blown snow (soft, 600 x 400) */
const fxSnowWind = (p: Pen, u: number) => { for (let k = 0; k < 60; k++) { const y = (k * 61) % 400, x = ((k * 113) + u * 1400) % 640 - 20; p.band([[x, y], [x + 30, y + 6]], "rgba(255,255,255,0.85)", 5, 0, "round"); } };

// ---------------- the shots ----------------
const fwdOf = (cam: CamInfo) => cam.fwd ?? new THREE.Vector3(0, 0, -1);
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  findSun(cam, SUN);
  const add = (s: Spec) => place(out, cam, s, t);
  const sd = shotDef(id), t0 = sd.a / FPS;
  const A = (o: V3) => (x: number, y: number, z: number) => at(o, x, y, z);
  const bc = A(BC), be = A(BE), pz = A(PZ), pr = A(PR), ct = A(CT), st = A(ST);
  const step = (rate = 1.9) => (t * rate) % 1;
  const stp = (x: number, z: number, dy = 0): V3 => [STEP[0] + x, groundAt(STEP[0] + x, STEP[2] + z) + dy, STEP[2] + z];
  const ledge = (x: number): V3 => [STEP[0] + x, STEP[1] - 0.5, STEP[2] + 0.42];
  const shiv = (k: number, amp = 0.006) => amp * Math.sin(t * 70 + k * 2.1);
  const breath = (p: V3, period = 1.3, k = 0) => { const ph = ((t - t0 + k * 0.4) % period) / period; if (ph < 0.6) { const u = Math.round((ph / 0.6) * 8) / 8; out.fx.push({ key: `breath|${u}`, cw: 300, ch: 300, draw: (q) => fxBreath(q, u), x: p[0], y: p[1], z: p[2], w: 0.32, h: 0.32, soft: true }); } };
  const wind = (p: V3, w = 2.6, h = 1.7) => { const u = Math.round(((t * 1.4) % 1) * 10) / 10; out.fx.push({ key: `wind|${u}`, cw: 600, ch: 400, draw: (q) => fxSnowWind(q, u), x: p[0], y: p[1], z: p[2], w, h, soft: true }); };
  switch (id) {
    // ---------------- the hook on the ridge ----------------
    case 1: case 2: case 4: {
      const x = crestX(t), c = kr(x, 0);
      if (id === 4) {
        add({ i: 1, o: BON, at: c, expr: [[0, "gasp"], [W(26), "cold"]], tilt: 3 * Math.sin(t * 3.2), headTilt: 4 * Math.sin(t * 2.1), prop: ["axe", 0.92] });
        out.fx.push({ key: "jar1", cw: 300, ch: 400, draw: (q) => fxJar(q, 1), x: c[0] + 0.62, y: c[1] + 1.05, z: c[2] + 0.62, w: 0.36, h: 0.48 });
        breath([c[0] + 0.15, c[1] + 1.25, c[2] + 0.3]);
        break;
      }
      add({ i: 1, o: BON, at: c, mode: "stroll", phase: step(1.0), expr: id === 1 ? [[0, "scared"], [W(3), "determined"]] : [[0, "determined"], [W(8), "cold"]], prop: ["axe", 0.9], tilt: id === 2 ? -6 : -3 });
      if (id === 2) { add({ i: 2, o: MAHDI, at: kr(x - 3.2, 0), mode: "stroll", phase: step(1.0) + 0.3, expr: "determined", tilt: -6 }); breath([c[0] + 0.25, c[1] + 1.3, c[2]], 1.1); }
      wind([c[0] + 0.6, c[1] + 1.3, c[2] + 0.6]);
      break;
    }
    case SPLIT_ID: {
      add({ i: 30, o: BEACH, at: be(0.35, 0.18, 0), mode: "sit", expr: [[0, "smile"], [W(24), "smile_closed"]], headTilt: -6 * smooth((t - W(24)) / 0.6) });
      out.fx.push({ key: "jar3", cw: 300, ch: 400, draw: (q) => fxJar(q, 3), x: BE[0] - 0.35, y: 1.05, z: BE[2] + 0.4, w: 0.36, h: 0.48 });
      break;
    }
    // ---------------- POV: the empty shoulder ----------------
    case 3: {
      const f = fwdOf(cam), up = new THREE.Vector3().crossVectors(cam.right, f).normalize(), c = cam.pos.clone().addScaledVector(f, 0.55).addScaledVector(up, -0.17);
      out.fx.push({ key: "pov", cw: 1000, ch: 600, draw: fxPov, x: c.x, y: c.y, z: c.z, w: 0.42, h: 0.25 });
      wind(rg(0, -2.5, 0.7), 4, 2.2);
      break;
    }
    case 5: {
      const done = t > sa(5) + 1.15;
      add({ i: 1, o: BON, at: rg(0.2 + shiv(1, done ? 0.008 : 0), -1.6), mode: done ? "stand" : "march", phase: step(3), expr: done ? "cold" : "determined", prop: done ? "hug" : ["axe", 0.9] });
      break;
    }
    case 6: {
      const open = t > W(40) - 0.1;
      add({ i: 1, o: { ...BON, snow: 1, frost: true }, at: ledge(0.15), mode: "ledge", expr: open ? "dazed" : "neutral", blink: open ? 0 : 1 });
      add({ i: 2, o: { ...MAHDI, snow: 1 }, at: ledge(-0.62), mode: "ledge", expr: "neutral", blink: 1 });
      if (open) { const u = Math.round(clamp01((t - W(40)) / 0.6) * 8) / 8; out.fx.push({ key: `breath|${u}`, cw: 300, ch: 300, draw: (q) => fxBreath(q, u), x: STEP[0] + 0.32, y: STEP[1] + 0.8, z: STEP[2] + 0.6, w: 0.3, h: 0.3, soft: true }); }
      break;
    }
    // ---------------- the flash-forward: a thief ----------------
    case 7: {
      const turn = t > t0 + 0.35, hop = turn && t < t0 + 0.55 ? 0.08 * Math.sin(((t - t0 - 0.35) / 0.2) * Math.PI) : 0;
      for (let k = 0; k < 7; k++) add({ i: 90 + k, o: town(k + 7), at: pz(-2.8 + k * 0.95, 0, -5.0 - (k % 2) * 0.6), expr: turn ? "stern" : "neutral", look: turn ? 0 : (k % 2 ? -1 : 1), headTilt: turn ? 0 : 6 });
      for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) { const q = r * 5 + k, x = -2.2 + k * 1.05 + (r % 2) * 0.5, z = -0.8 - r * 1.4;
        add({ i: 40 + q, o: town(q), at: pz(x, hop * (q % 2 ? 1 : 0.6), z), expr: turn ? (q % 3 ? "stern" : "angry") : "neutral", look: turn ? 0 : (q % 2 ? 1 : -1), wave: turn && q % 2 === 0 ? 0.25 : undefined }); }
      break;
    }
    case 8: {
      add({ i: 3, o: BON64, at: pz(6.1, 0, -1.4), expr: [[0, "neutral"], [t0 + 0.25, "shock"]], look: -1 });
      add({ i: 4, o: SELLER, at: pz(6.7, 0, -2.6), expr: "neutral", look: -1 });
      const u = smooth((t - t0 - 0.05) / 0.4), f = fwdOf(cam), d = lerp(2.6, 0.5, u), c = cam.pos.clone().addScaledVector(f, d);
      const src = new THREE.Vector3(...pz(5.4, 1.5, -0.6)), pp = src.lerp(c, u);
      out.fx.push({ key: "paper", cw: 720, ch: 960, draw: fxPaper, x: pp.x, y: pp.y, z: pp.z, w: lerp(0.3, 0.42, u), h: lerp(0.4, 0.56, u), rot: (1 - u) * 0.6 });
      break;
    }
    case 9: out.fx.push({ key: "redQ", cw: 300, ch: 400, draw: fxRedQ, x: RG[0] + 0.6, y: groundAt(0.6, 0.3) + 0.55 + 0.03 * Math.sin(t * 6), z: RG[2] + 0.3, w: 0.28, h: 0.37 }); break;
    // ---------------- base camp 1954 ----------------
    case 10: {
      for (let k = 0; k < 4; k++) { const x = -2.2 + k * 1.5 + ((t - t0) * 0.9 * (k % 2 ? 1 : -1)), z = 4 - k * 2.3;
        add({ i: 50 + k, o: teammate(k + 1), at: bc(x, 0, z), mode: "stroll", phase: step(1.9 + k * 0.1), expr: "neutral", extra: ["crate", crateOnHead], prop: "pockets" }); }
      break;
    }
    case 11: {
      for (let k = 0; k < 8; k++) add({ i: 60 + k, o: teammate(k), at: bc(-4.4 + k * 0.86, 0, -0.4), expr: k % 3 ? "neutral" : "stern", prop: k % 3 === 1 ? "hug" : undefined, headTilt: 3 * Math.sin(t * 2 + k) });
      add({ i: 1, o: { ...BON, frost: false }, at: bc(2.6, 0, -0.4), expr: [[0, "smile"], [W(69), "grin"]], wave: t > W(69) - 0.1 ? 0.95 : undefined });
      if (t > W(69) - 0.1) fx(out, t, W(69) - 0.1, 0.35, "chalk", 600, 200, fxChalk, bc(3.42, 1.0, -0.36), 0.42, 0.14, 10);
      break;
    }
    case 12: {
      const b = buckled(t) > 0, k = b ? smooth((t - W(76)) / 0.35) : 0, strain = b && t < W(76) + 0.4;
      add({ i: 1, o: { ...BON, frost: false, pack: b ? true : "empty" }, at: bc(6.2, 0, 0.9), mode: strain ? "crouch" : "stand", expr: strain ? "pained" : b ? "determined" : "smile", tilt: b ? 4 * (1 - k) - 3 : 0 });
      break;
    }
    // ---------------- the climb ----------------
    case 13: {
      add({ i: 1, o: BON, at: rg(0.6, 1.0), mode: "march", phase: step(1.2), expr: "determined", tilt: -8, prop: ["axe", 0.9] });
      add({ i: 2, o: MAHDI, at: rg(-0.1, 1.9), mode: "march", phase: step(1.2) + 0.4, expr: "determined", tilt: -8 });
      add({ i: 5, o: LAC, at: rg(0.1, -24), mode: "march", phase: step(1.3), tilt: -10, scale: 1 });
      add({ i: 6, o: COMP, at: rg(1.0, -25.3), mode: "march", phase: step(1.3) + 0.5, tilt: -10, scale: 1 });
      const n = Math.floor(clamp01((t - t0 - 0.25) / 1.2) * 18);
      for (let k = 1; k <= n; k++) { const u = k / 19, x = lerp(0.6, 0.4, u) + 0.6 * Math.sin(u * 7), z = lerp(0.6, -23.5, u); out.fx.push({ key: "dot", cw: 64, ch: 64, draw: fxDot, x: RG[0] + x, y: groundAt(x, z) + 0.25, z: RG[2] + z, w: 0.22 + u * 0.3, h: 0.22 + u * 0.3 }); }
      break;
    }
    case 14: {
      const [x1, z1] = zig(t, 0), [x2, z2] = zig(t, 0.07);
      add({ i: 1, o: BON, at: rg(x1, z1), mode: "march", phase: step(3.4), expr: "determined", tilt: -9, prop: ["axe", 0.9] });
      add({ i: 2, o: MAHDI, at: rg(x2, z2), mode: "march", phase: step(3.4) + 0.4, expr: "determined", tilt: -9 });
      for (let k = 1; k < 14; k++) { const [px, pz2] = zig(t, 0.012 * k + 0.08); out.fx.push({ key: "print", cw: 120, ch: 200, draw: fxPrint, x: RG[0] + px, y: groundAt(px, pz2) + 0.02, z: RG[2] + pz2, w: 0.14, h: 0.24, flat: true, rot: 0 }); }
      break;
    }
    case 15: {
      const z = crestZ(t), arrived = t > W(93), sw = arrived ? (Math.sin((t - W(93)) * 9) > 0 ? 1 : -1) : 0, gog = t > W(98) - 0.1;
      add({ i: 1, o: { ...BON, goggles: gog ? "down" : "up" }, at: rg(0, z), mode: arrived ? "stand" : "march", phase: step(1.3), expr: arrived ? "shock" : "determined", look: sw, headTilt: 6 * sw, prop: ["axe", 0.9] });
      add({ i: 2, o: MAHDI, at: rg(0.95, z + 0.35), mode: arrived ? "stand" : "march", phase: step(1.3) + 0.4, expr: arrived ? "nervous" : "determined", look: -sw, headTilt: -6 * sw });
      break;
    }
    case 16: case 37: break; // the masks alone, nothing else in the tent to read
    case 17: case 18: {
      add({ i: 1, o: BON, at: rg(0.1, 0.9), expr: "nervous" });
      add({ i: 2, o: MAHDI, at: rg(1.0, 1.1 + 0.05 * Math.sin(t * 3)), expr: "nervous" });
      break;
    }
    case 19: {
      const p = rg(0.55, -0.6);
      add({ i: 1, o: BON, at: p, mode: "crouch", prop: "cup", expr: "shout", tilt: -4 });
      fx(out, t, W(116) - 0.05, 0.8, "shout", 300, 300, fxShout, [p[0] + 0.25, p[1] + 1.45, p[2] - 0.1], 0.5, 0.5, 8);
      breath([p[0], p[1] + 1.5, p[2] - 0.2], 0.8);
      break;
    }
    case 20: {
      const lean = smooth((t - t0 - 0.1) / 0.3) * 0.35;
      out.fx.push({ key: `silhA${Math.round(lean * 20)}`, cw: 300, ch: 400, draw: (q) => fxSilh(q, false, lean), x: TENT[0] - 0.3, y: TENT[1] + 0.32, z: TENT[2] - 0.45, w: 0.42, h: 0.56 });
      out.fx.push({ key: "silhB", cw: 300, ch: 400, draw: (q) => fxSilh(q, true), x: TENT[0] + 0.45, y: TENT[1] + 0.32, z: TENT[2] - 0.6, w: 0.42, h: 0.56 });
      const u = Math.round(((t - t0) / 1.2 % 1) * 10) / 10;
      out.fx.push({ key: `ripple|${u}`, cw: 600, ch: 300, draw: (q) => fxRipple(q, u), x: TENT[0], y: TENT[1] + 0.2, z: TENT[2] + 1.6, w: 2.4, h: 1.2, soft: true });
      break;
    }
    case 21: {
      const hop = t < t0 + 0.25 ? 0.07 * Math.sin(((t - t0) / 0.25) * Math.PI) : 0;
      add({ i: 1, o: { ...BON, goggles: undefined }, at: rg(-0.35, 0.3, hop), expr: "shock", headTilt: -4 });
      add({ i: 2, o: MAHDI, at: rg(0.45, 0.35, hop * 0.8), expr: "shock", headTilt: 5 });
      break;
    }
    // ---------------- the bivouac ----------------
    case 22: {
      const slip = t > W(134) && t < W(136) + 0.2;
      add({ i: 1, o: BON, at: stp(0.35, 0.45), mode: slip ? "fall" : t > W(136) ? "crouch" : "stroll", phase: step(1.2), expr: slip || t > W(136) ? "shock" : "nervous", tilt: slip ? 14 : 0 });
      add({ i: 2, o: MAHDI, at: stp(-0.45, 0.05), mode: "crouch", expr: t > W(134) ? "shock" : "nervous", wave: t > W(134) + 0.15 ? 0.1 : undefined });
      break;
    }
    case 23: {
      add({ i: 2, o: MAHDI, at: stp(-0.45, 0.05), mode: "kneel", expr: [[0, "determined"], [W(144), "smile_closed"]], look: 0 });
      add({ i: 1, o: BON, at: stp(0.6, 0.2), mode: "crouch", expr: "determined", look: -1, prop: ["axe", 0.3] });
      break;
    }
    case 24: {
      const ph = ((t - t0) * 2.2) % 1, k = ph < 0.55 ? 0 : smooth((ph - 0.55) / 0.2);
      add({ i: 1, o: { ...BON, pack: "empty" }, at: stp(0.35, 0.2), mode: "crouch", expr: "angry", prop: ["axe", k] });
      add({ i: 2, o: MAHDI, at: stp(-0.5, 0.05), mode: "kneel", expr: "determined", prop: "hug" });
      const hit = Math.floor((t - t0) * 2.2), th = t0 + (hit + 0.75) / 2.2;
      fx(out, t, th, 0.35, "chips", 400, 400, fxChips, stp(0.05, 0.35, 0.35), 0.6, 0.6, 7);
      break;
    }
    case 25: case 26: {
      const sn = id === 25 ? 0.15 + 0.85 * su2(t, t0, sb(25)) : 0.8;
      add({ i: 1, o: { ...BON, pack: "empty", snow: sn }, at: [ledge(0.3)[0] + shiv(1), ledge(0)[1], ledge(0)[2]], mode: "ledge", expr: "cold", blink: id === 25 && Math.sin(t * 2) > 0.6 ? 1 : undefined });
      add({ i: 2, o: { ...MAHDI, snow: sn }, at: [ledge(-0.35)[0] + shiv(2), ledge(0)[1], ledge(0)[2]], mode: "ledge", expr: "cold" });
      if (id === 26) {
        fx(out, t, W(158) - 0.05, 0.6, "ghostT", 600, 400, (q, u) => fxGhost(q, false, u), [STEP[0], STEP[1] + 0.55, STEP[2] + 0.42], 1.6, 1.07, 12);
        fx(out, t, W(160) - 0.05, 0.7, "ghostB", 600, 400, (q, u) => fxGhost(q, true, u), [STEP[0], STEP[1] + 0.3, STEP[2] + 0.5], 1.5, 1.0, 12);
      }
      break;
    }
    case 27: {
      const s1 = t < W(165) - 0.1, s2 = !s1 && t < W(167), walk = t > W(167) + 0.3, dx = walk ? -(t - W(167) - 0.3) * 0.6 : 0;
      add({ i: 1, o: { ...BON, pack: "empty", snow: s1 ? 1 : 0.35, frost: true }, at: s1 ? ledge(0.3) : stp(0.35 + dx, 0.15), mode: s1 ? "ledge" : s2 ? "crouch" : walk ? "stroll" : "stand", phase: step(1.2), expr: s1 ? "dazed" : "relief" });
      add({ i: 2, o: { ...MAHDI, snow: s1 ? 1 : 0.35 }, at: s1 ? ledge(-0.35) : stp(-0.4 + dx, 0.05), mode: s1 ? "ledge" : s2 ? "crouch" : walk ? "stroll" : "stand", phase: step(1.2) + 0.4, expr: s1 ? "dazed" : "relief_open" });
      if (!s1 && t < W(165) + 0.5) for (const [x, k] of [[0.35, 0], [-0.4, 1]] as const) fx(out, t, W(165) - 0.1, 0.55, `slab${k}`, 300, 300, (q, u) => fxPuff(q, u), stp(x, 0.3, 0.6), 0.9, 0.9, 8);
      break;
    }
    case 28: {
      const u = carryUp(t);
      add({ i: 5, o: LAC, at: stp(1.45 - u * 0.4, -0.3 - u * 1.6), mode: u > 0 && u < 1 ? "march" : "stand", phase: step(1.3), expr: "determined", prop: u > 0 ? "hug" : undefined, tilt: u > 0 ? -7 : 0 });
      add({ i: 6, o: COMP, at: stp(2.3 - u * 0.4, -0.9 - u * 1.6), mode: u > 0 && u < 1 ? "march" : "stand", phase: step(1.3) + 0.5, expr: "neutral", tilt: u > 0 ? -7 : 0 });
      break;
    }
    case 29: {
      add({ i: 5, o: { ...LAC, mask: true }, at: sm(-0.4, 0.05), expr: "determined", wave: 0.9 });
      add({ i: 6, o: { ...COMP, mask: true }, at: sm(0.45, 0.15), expr: "smile_closed" });
      break;
    }
    // ---------------- Italy ----------------
    case 30: {
      for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) { const q = r * 7 + k, hop = Math.max(0, Math.sin(t * 7 + q * 1.3)) * 0.09;
        add({ i: 70 + q, o: town(q + 3), at: pz(-3.2 + k * 1.05 + r * 0.45, hop, -3.6 - r * 1.3), expr: q % 2 ? "grin" : "laugh", wave: q % 3 ? 0.6 + 0.4 * Math.sin(t * 8 + q) : undefined }); }
      add({ i: 5, o: { ...LAC, mitt: undefined, frost: false }, extra: ["medal", medalPin], at: pz(-0.65, 1.0, -8), expr: "grin", wave: 0.8 + 0.2 * Math.sin(t * 6) });
      add({ i: 6, o: { ...COMP, mitt: undefined }, extra: ["medal", medalPin], at: pz(0.65, 1.0, -8), expr: "grin", wave: 0.8 + 0.2 * Math.sin(t * 6 + 1) });
      add({ i: 3, o: BON64, at: pz(6.2, 0, -1.4), prop: "pockets", expr: "sad", look: -1, headTilt: -6 });
      const u = Math.round(((t - t0) / 2) * 30) / 30;
      out.fx.push({ key: `confetti|${u}`, cw: 600, ch: 1000, draw: (q) => fxConfetti(q, u), x: PZ[0], y: 2.6, z: PZ[2] - 2.5, w: 4.2, h: 7, soft: true });
      break;
    }
    case 31: add({ i: 7, o: PRESSMAN, at: pr(-0.85, 0, -0.5), expr: "neutral", look: 1, prop: "paper" }); break;
    case 32: {
      const mad = t > W(195) - 0.1;
      add({ i: 3, o: { ...BON64, flush: mad ? smooth((t - W(195)) / 0.4) : 0 }, at: pz(6.0, 0, -1.2), prop: "paper", expr: mad ? "angry" : "nervous" });
      add({ i: 8, o: town(2), at: pz(5.0, 0, -2.6), expr: "nervous", look: 1, headTilt: 8, wave: 0.15 });
      add({ i: 9, o: town(5), at: pz(7.2, 0, -2.5), expr: "nervous", look: -1, headTilt: -8 });
      add({ i: 4, o: SELLER, at: pz(6.7, 0, -2.6), expr: "neutral", look: -1 });
      if (mad) fx(out, t, W(195) - 0.1, 1.8, "steam", 400, 300, (q, u) => fxSteamB(q, u), pz(6.0, 1.95, -1.1), 0.7, 0.52, 18);
      break;
    }
    case 33: {
      const k = t < W(201) ? 0 : smooth((t - W(201)) / ((W(202) - W(201)) || 0.15));
      add({ i: 10, o: JUDGE, at: ct(0, 0.75, -1.65), prop: ["gavel", k], expr: "stern" });
      add({ i: 3, o: BON64, at: ct(0.75, 0, 0.2), expr: t > W(202) ? "smile_closed" : "determined", look: -1 });
      break;
    }
    case 34: {
      const ts2 = W(205) - 0.4, ds = smooth((t - ts2) / 0.25), up = t > ts2 + 0.45 ? smooth((t - ts2 - 0.45) / 0.3) : 0;
      if (t > ts2 - 0.3) out.fx.push({ key: "stamptool", cw: 200, ch: 260, draw: fxStampTool, x: ST[0] + 0.1, y: 1.45 - 0.55 * ds + 0.4 * up, z: ST[2] - 0.62, w: 0.22, h: 0.29 });
      break;
    }
    case 35: add({ i: 11, o: BON07, at: st(-0.3, 0, -1.0), expr: [[0, "neutral"], [W(208), "smile_closed"]], look: -1, headTilt: t > W(208) ? 8 * smooth((t - W(208)) / 0.3) : 0 }); break;
    case 36: {
      if (t < t0 + 0.75) fx(out, t, t0, 0.75, "valve", 300, 300, fxValveMitt, add3v(STEP, [0.72, 0.62, 0.32]), 0.2, 0.2, 8);
      add({ i: 1, o: { ...BON, pack: "empty", snow: 0.4 }, at: ledge(0.1), mode: "ledge", phase: 0, expr: t > t0 + 1.0 ? "smile" : "neutral", headTilt: t > t0 + 1.0 ? 12 : 0, wave: t > t0 + 1.0 ? 0.0 : undefined });
      break;
    }
  }
  return out;
};
const add3v = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const su2 = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(0.1, b - a));
const fxSteamB = (p: Pen, u: number) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const k = (u * 2.5 + i / 3) % 1, x = 200 + s * (60 + 90 * k), y = 230 - 150 * k, r = 22 + 30 * k;
  p.g.globalAlpha = 1 - k; p.ell(x, y, r, r * 0.85, "#ffffff", 7); p.g.globalAlpha = 1; } };
void WE; void easeOut; void lerp; void KR; void SM; void sa; void SKINS; void bodySide; void fxSplash; void fxBurst; void fxZ; void fxSweat; void mix; void fxShadow;
