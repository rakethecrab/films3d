// The Noons cast as lit flat sprites in the 3D world (canvas pool, lit billboard Actors, unlit Fx cards, contact
// shadows: the bridge cast.ts machinery), plus stage(id, t): who stands where in each shot, what they do and when.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, Outfit, Expr, FrontOpts, SideOpts, Prop, INK, SKINS, fxPuff, fxContact, fxShadow, fxSweat, fxSplash, mix } from "./toon";
import { FPS, V3, W, SHOTS, smooth, clamp01, lerp, easeOut, ORANGE_AT, BLUE_AT, FLOOR_Y, SP, subPose, curvAt, HATCH_TOP, SURF, SHIPS_X, subY16 } from "./story";
import type { LightName } from "./lights";
import { nameTex, newsTex } from "./ptex";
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
const CONTACT: Record<LightName, [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], cabin: [0.3, 0.3, 0.4], red: [0.25, 0.18, 0.3], deep: [0.3, 0.35, 0.45] };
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

// ---------------- crowd by shot ----------------

// =====================================================================================================================
// Pisces cast: YOU (Roger Mallinson, orange jumpsuit) and your partner (Roger Chapman, blue)
// =====================================================================================================================
export type Stage = { places: Place[]; fx: FxPlace[] };
export const YOU: Outfit = { jacket: "#f07a22", pants: "#e06c1c", boots: "#3a2a2a", hat: "hair", hair: "#6a4028", skin: SKINS[0], buttons: "#f4e2c4" };
export const MATE: Outfit = { jacket: "#3f73c9", pants: "#3566b5", boots: "#2a2a33", hat: "hair", hair: "#2a201a", skin: SKINS[1], buttons: "#dfe8f6", moustache: "#2a201a" };

type ExprT = Expr | [number, Expr][];
type Spec = {
  o: Outfit; at: V3; i: number; expr?: ExprT; mode?: "stand" | "sit"; prop?: Prop; wave?: number; look?: number;
  facing?: -1 | 0 | 1; scale?: number; headTilt?: number; tilt?: number; blink?: number; noBlob?: boolean; roll?: number; extra?: [string, (p: Pen) => void];
};
const exprOf = (e: ExprT | undefined, t: number): Expr => {
  if (!e) return "neutral";
  if (typeof e === "string") return e;
  let cur = e[0][1];
  for (const [ts, x] of e) if (t >= ts - LEAD) cur = x;
  return cur;
};
const swapsOf = (e: ExprT | undefined) => (Array.isArray(e) ? e.slice(1).map((x) => x[0]) : []);
const place = (out: Stage, cam: CamInfo, s: Spec, t: number) => {
  const who = { i: s.i, o: s.o, okey: JSON.stringify(s.o) };
  const lid = s.blink ?? lidAt(t, s.i, swapsOf(s.expr));
  const fo: FrontOpts = { mode: s.mode ?? "sit", expr: exprOf(s.expr, t), look: s.look ?? 0, blink: lid, prop: s.prop ?? null, wave: s.wave,
    facing: s.facing ?? 0, headTilt: s.headTilt ?? 0, tilt: s.tilt ?? 0 };
  const pl = person(cam, who, s.at[0], s.at[1], s.at[2], { side: false, mirror: false }, fo, {}, s.scale ?? 1, s.extra);
  if (s.roll) pl.roll = s.roll;
  out.places.push(pl);
  if (!s.noBlob) blob(out, s.at[0], s.at[1], s.at[2], s.scale ?? 1);
};
const fx = (out: Stage, t: number, t0: number, life: number, key: string, cw: number, ch: number, draw: (p: Pen, u: number) => void, at: V3, w: number, h: number, steps = 12, soft = false) => {
  if (t < t0 - LEAD || t > t0 + life) return;
  const u = Math.round(clamp01((t - t0 + LEAD) / life) * steps) / steps;
  out.fx.push({ key: `${key}|${u}`, cw, ch, draw: (p) => draw(p, u), x: at[0], y: at[1], z: at[2], w, h, soft });
};

// ---------------- effect drawings ----------------
const fxFish = (p: Pen, col: string) => {
  p.poly([[60, 100], [10, 50], [14, 150]], mix(col, "#000000", 0.15), 8);
  p.ell(150, 100, 100, 52, col, 9);
  p.poly([[120, 60], [170, 20], [190, 62]], mix(col, "#000000", 0.15), 7);
  p.ell(205, 88, 11, 11, "#ffffff", 4); p.dot(208, 88, 5);
  p.stroke([[110, 70], [100, 100], [110, 130]], 5);
};
const fxBubbles = (p: Pen, k: number) => {
  for (let i = 0; i < 7; i++) {
    const x = 100 + 50 * Math.sin(i * 2.3 + k), y = 30 + i * 25, r = 6 + (i % 3) * 5;
    p.ell(x, y, r, r, "rgba(210,240,255,0.35)", 3); p.ell(x - r * 0.3, y - r * 0.3, r * 0.25, r * 0.25, "#ffffff", 0);
  }
};
const fxSilt = (p: Pen, t: number) => {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, d = 70 + 120 * t, r = (60 + 25 * (i % 3)) * (0.7 + 0.6 * t);
    p.ell(300 + d * Math.cos(a) * 1.3, 330 + d * 0.35 * Math.sin(a) - 60 * t, r, r * 0.75, `rgba(196,186,156,${(0.85 * (1 - t * t)).toFixed(3)})`, 0);
  }
};
const fxSnow = (p: Pen, k: number) => {
  for (let i = 0; i < 26; i++) {
    const v = Math.sin(i * 91.7 + k * 13.1) * 43758.5; const u = v - Math.floor(v), w = Math.sin(i * 37.3 + k) * 999; const q2 = w - Math.floor(w);
    p.ell(u * 512, q2 * 512, 2 + (i % 3) * 1.5, 2 + (i % 3) * 1.5, "rgba(220,240,240,0.75)", 0);
  }
};
const fxBreath = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const d = 30 + 90 * t, r = (26 + 12 * (i % 2)) * (0.6 + 0.8 * t);
    p.ell(150 + d * Math.cos(-0.4 + i * 0.35), 150 + d * 0.4 * Math.sin(-0.4 + i * 0.35), r, r * 0.8, `rgba(235,244,255,${(0.6 * (1 - t)).toFixed(3)})`, 0);
  }
};
const fxGull = (p: Pen, flap: number) => {
  const y = 100 + flap * 25;
  p.stroke([[20, y], [80, 80], [130, 112], [180, 80], [240, y]], 12, "#2a2630");
  p.stroke([[24, y], [80, 82], [130, 112], [180, 82], [236, y]], 6, "#ffffff");
};
const fxFoam = (p: Pen, t: number) => fxSplash(p, t);
/** white bow spray: overlapping round puffs */
const fxSpray = (p: Pen, t: number) => {
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.9 + 0.2 * i), d = 80 + 160 * t, r = (70 - 6 * i) * (1 - 0.5 * t);
    p.ell(400 + d * Math.cos(a) * 1.4, 520 + d * 0.5 * Math.sin(a) - 120 * t, r, r * 0.8, `rgba(250,252,255,${(1 - t * t).toFixed(3)})`, 0);
  }
};
const fxImage = (src: { image: unknown }) => (p: Pen) => { const c = src.image as HTMLCanvasElement; p.g.drawImage(c, 0, 0); };
const fxGlow = (p: Pen, col: string) => {
  const g = p.g, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
};
/** grey-blue wool blanket over the torso and knees of a seated card (design space) */
const blanket = (p: Pen) => {
  p.poly([[230, 655], [300, 645], [370, 655], [440, 700], [470, 820], [484, 965], [116, 965], [130, 820], [160, 700]], "#8d7aa8", 12);
  for (const x of [215, 300, 385]) p.stroke([[x, 720], [x + (x - 300) * 0.25, 950]], 7, "#6e5c8a");
  p.poly([[250, 660], [350, 660], [330, 700], [270, 700]], "#a493be", 7);
};

const hash = (i: number, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/** marine snow: small soft dot cards in a 24 m box around the camera, world-locked (they parallax as the camera moves) */
const snow = (out: Stage, cam: CamInfo, t: number) => {
  const cx = Math.floor(cam.pos.x / 8), cy = Math.floor(cam.pos.y / 8), cz = Math.floor(cam.pos.z / 8);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const i = (cx + a) * 7349 + (cy + b) * 1931 + (cz + c) * 113;
    for (let k = 0; k < 2; k++) {
      const x = (cx + a + hash(i, k)) * 8, y = (cy + b + hash(i, k + 3)) * 8 - t * 0.15, z = (cz + c + hash(i, k + 6)) * 8;
      out.fx.push({ key: `snow|${(i * 3 + k) & 3}`, cw: 512, ch: 512, soft: true, draw: (p) => fxSnow(p, (i * 3 + k) & 3), x, y, z, w: 3.5, h: 3.5 });
    }
  }
};

const S = (x: number, y: number, z: number): V3 => [SP[0] + x, SP[1] + y, SP[2] + z];
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  findSun(cam, SUN);
  const add = (s: Spec) => place(out, cam, s, t);
  const you = (s: Partial<Spec>) => add({ i: 1, o: YOU, at: ORANGE_AT, look: 1, ...s });
  const mate = (s: Partial<Spec>) => add({ i: 2, o: MATE, at: BLUE_AT, look: -1, ...s });
  const shiver = (k: number) => (Math.round(t * FPS) % 2 ? k : -k);
  switch (id) {
    case 1: case 21: {
      you({ expr: "scared", look: Math.sin(t * 1.7) > 0.2 ? 1 : -1 });
      mate({ expr: "nervous", look: -1 });
      out.fx.push({ key: "sweat", cw: 120, ch: 160, draw: (p) => fxSweat(p), x: ORANGE_AT[0] + 0.2, y: 1.42 - ((t * 0.08) % 0.06), z: ORANGE_AT[2] + 0.06, w: 0.06, h: 0.08 });
      break;
    }
    case 2: case 5: case 10: case 14: case 18: break;
    case 8: {
      you({ expr: [[0, "neutral"], [W(44) - 0.1, "shock"]], look: t > W(44) ? 1 : 0 });
      mate({ expr: [[0, "nervous"], [W(44) - 0.05, "shock"]], look: -1 });
      break;
    }
    case 9: {
      you({ expr: "scared", look: t < W(55) ? 0 : 1 });
      mate({ expr: [[0, "scared"], [W(57), "nervous"]], look: t < W(57) ? -1 : 0, wave: t > W(57) ? 0.25 : undefined });
      break;
    }
    case 11: {
      you({ at: [SP[0] - 0.62, FLOOR_Y + 0.08, SP[2] - 0.05], roll: -1.38, expr: "neutral", blink: 0, look: 1, noBlob: true });
      mate({ at: [SP[0] - 0.5, FLOOR_Y + 0.3, SP[2] - 0.75], roll: -1.3, expr: "nervous", blink: 0, look: 1, noBlob: true });
      for (const [k, x, z] of [[0, SP[0] + 0.45, SP[2] - 0.0], [1, SP[0] + 0.55, SP[2] - 0.7]] as const)
        for (let n = 0; n < 2; n++) {
          const u = (((t + k * 0.9) / 2.2 + n * 0.5) % 1), q2 = Math.round(u * 10) / 10;
          out.fx.push({ key: `breath|${q2}`, cw: 300, ch: 300, soft: true, draw: (p) => fxBreath(p, q2), x: x + u * 0.2, y: FLOOR_Y + (k ? 0.5 : 0.28) + u * 0.12, z, w: 0.35, h: 0.35 });
        }
      break;
    }
    case 12: {
      mate({ at: [BLUE_AT[0] + shiver(0.006), BLUE_AT[1], BLUE_AT[2]], expr: "pained", look: 0, extra: ["blanket", blanket] });
      const u = ((t / 1.6) % 1), q2 = Math.round(u * 10) / 10;
      out.fx.push({ key: `breath|${q2}`, cw: 300, ch: 300, soft: true, draw: (p) => fxBreath(p, q2), x: BLUE_AT[0] - 0.12, y: 1.15 + u * 0.1, z: BLUE_AT[2] + 0.12, w: 0.3, h: 0.3 });
      break;
    }
    case 13: {
      const news = smooth((t - W(78) + 0.25) / 0.6);
      if (news > 0) {
        const f2 = new THREE.Vector3(); f2.set(-cam.right.z, 0, cam.right.x); // camera forward on the ground plane
        const d = 2.2, rot = (1 - news) * Math.PI * 5;
        out.fx.push({ key: "news", cw: 640, ch: 800, draw: fxImage(newsTex()), x: cam.pos.x + f2.x * d, y: cam.pos.y + 0.1 - 0.06 * news, z: cam.pos.z + f2.z * d,
          w: 1.05 * news, h: 1.31 * news, rot: rot + 0.08 });
      }
      for (let k = 0; k < 3; k++) {
        const z = shipZ(k, t), x = SHIPS_X + [-6, 4, -16][k];
        for (let n = 0; n < 3; n++) {
          const u = ((t * 1.4 + n / 3 + k * 0.2) % 1), q2 = Math.round(u * 10) / 10;
          out.fx.push({ key: `spray|${q2}`, cw: 800, ch: 800, soft: true, draw: (p) => fxSpray(p, q2), x: x + (n - 1) * 3.6, y: 2.2, z: z + 32 - u * 8, w: 8, h: 8 });
        }
      }
      for (let k = 0; k < 4; k++) out.fx.push({ key: `gull|${Math.round(t * 6 + k) % 2}`, cw: 260, ch: 180, draw: (p) => fxGull(p, (Math.round(t * 6 + k) % 2)), x: SHIPS_X - 10 + k * 6 + t * 2, y: 14 + k * 2.5, z: 10 - k * 8, w: 1.6, h: 1.1 });
      break;
    }
    case 4: { void fxFoam;
      const sp = subPose(4, t)!;
      if (t > W(28) - 0.1) for (let n = 0; n < 3; n++) fx(out, t, W(28) - 0.08 + n * 0.2, 0.9, "spr" + n, 800, 800, (p, u) => fxSpray(p, u), [sp.pos[0] + (n - 1) * 0.5, 1.0, sp.pos[2] - 3.0], 3.0, 3.0, 12, true);
      for (let k = 0; k < 3; k++) out.fx.push({ key: `gull|${Math.round(t * 6 + k) % 2}`, cw: 260, ch: 180, draw: (p) => fxGull(p, (Math.round(t * 6 + k) % 2)), x: SURF[0] - 6 + k * 5 + t, y: 12 + k * 2, z: 6 + k * 4, w: 1.4, h: 1.0 });
      break;
    }
    case 6: {
      const sp = subPose(6, t)!;
      // fish schools at fixed depths: the camera falls past them
      for (let k = 0; k < 14; k++) {
        const y = -4 - k * 2.6, x = SURF[0] + 2.5 + hash(k, 1) * 7, z = -6 + hash(k, 2) * 12 + Math.sin(t * 2 + k) * 0.3;
        const c = ["#f2b23a", "#e8743a", "#5ab0d8", "#c2d84a"][k % 4];
        out.fx.push({ key: `fish|${c}`, cw: 260, ch: 200, draw: (p) => fxFish(p, c), x, y, z, w: 0.7 + hash(k, 3) * 0.5, h: 0.5 + hash(k, 3) * 0.35, rot: Math.sin(t * 3 + k) * 0.1 });
      }
      for (let k = 0; k < 5; k++) {
        const u = ((t * 0.8 + k / 5) % 1), q2 = Math.round(k % 3);
        out.fx.push({ key: `bub|${q2}`, cw: 200, ch: 200, soft: true, draw: (p) => fxBubbles(p, q2), x: sp.pos[0] + Math.sin(k * 2) * 0.6, y: sp.pos[1] + 0.5 + u * 5, z: sp.pos[2] - 2.6 + Math.cos(k * 3) * 0.5, w: 0.9, h: 0.9 });
      }
      snow(out, cam, t);
      break;
    }
    case 3: case 7: case 15: case 16: {
      snow(out, cam, t);
      if (id === 7) {
        const hit = W(40) - 0.04;
        for (let n = 0; n < 6; n++) fx(out, t, hit + n * 0.05, 1.5, "silt" + (n % 3), 600, 600, (p, u) => fxSilt(p, u), [Math.cos(n) * 2.6, 0.4, Math.sin(n * 1.7) * 3.2], 5 + n * 0.4, 5 + n * 0.4, 14, true);
      }
      if (id === 16) {
        const y = subY16(t);
        for (let n = 0; n < 5; n++) fx(out, t, W(98) + n * 0.06, 1.4, "silt" + (n % 3), 600, 600, (p, u) => fxSilt(p, u), [Math.cos(n * 1.3) * 2.2, 0.3, Math.sin(n * 2.1) * 2.6], 4.5, 4.5, 14, true);
        void y;
      }
      // glow of the sub's lamp and the robot's lamps (soft, unlit)
      const sp = subPose(id, t);
      if (sp?.lamp) out.fx.push({ key: "glowW", cw: 256, ch: 256, soft: true, draw: (p) => fxGlow(p, "rgba(230,250,255,0.9)"), x: sp.pos[0] + 0.62, y: sp.pos[1] + 2.15, z: sp.pos[2] + 2.55, w: 1.2, h: 1.2 });
      const cv = curvAt(id, t);
      if (cv) for (const s of [-1, 1]) out.fx.push({ key: "glowW", cw: 256, ch: 256, soft: true, draw: (p) => fxGlow(p, "rgba(230,250,255,0.9)"), x: cv[0] + s * 0.55, y: cv[1] + 0.25, z: cv[2] + 0.95, w: 1.0, h: 1.0 });
      break;
    }
    case 17: {
      const open = smooth((t - W(101) - 0.05) / 0.45);
      for (let k = 0; k < 3; k++) if (open > 0.3) out.fx.push({ key: `gull|${Math.round(t * 5 + k) % 2}`, cw: 260, ch: 180, draw: (p) => fxGull(p, (Math.round(t * 5 + k) % 2)), x: SP[0] - 2 + k * 2 + t * 0.6, y: 14 + k * 1.5, z: -4 + k, w: 1.2, h: 0.85 });
      break;
    }
    case 19: {
      you({ expr: [[0, "awe"], [W(111) + 0.3, "laugh"]], look: 1 });
      mate({ expr: [[0, "awe"], [W(111) + 0.5, "laugh"]], look: -1 });
      break;
    }
    case 20: {
      const lookEach = t > W(116) - 0.1;
      you({ expr: [[0, "laugh"], [W(114), "grin"], [W(117), "awe"]], look: lookEach ? 1 : 0, facing: lookEach ? 1 : 0 });
      mate({ expr: [[0, "laugh"], [W(117), "grin"], [W(118), "awe"]], look: lookEach ? -1 : 0, facing: lookEach ? -1 : 0 });
      const card = (who: V3, t0: number, dx: number) => {
        const u = easeOut((t - t0 + 0.08) / 0.2);
        if (u <= 0) return;
        out.fx.push({ key: "name", cw: 512, ch: 192, draw: fxImage(nameTex("ROGER")), x: who[0] + dx, y: 1.6 + 0.04 * (1 - u), z: who[2] + 0.15, w: 0.34 * u, h: 0.128 * u });
      };
      card(ORANGE_AT, W(114), 0.12);
      card(BLUE_AT, W(117), -0.04);
      break;
    }
  }
  return out;
};
/** the three rescue ships' bow z (they race toward +z) */
export const shipZ = (k: number, t: number) => -42 - k * 38 + (t - W(74)) * (9 + k * 2);
void lerp; void HATCH_TOP; void INK; void fxPuff; void W; void SHOTS;
