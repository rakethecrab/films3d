// The Noons cast as lit flat sprites in the 3D world (canvas pool, lit billboard Actors, unlit Fx cards, contact
// shadows: the bridge cast.ts machinery), plus stage(id, t): who stands where in each shot, what they do and when.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, Outfit, Expr, FrontOpts, SideOpts, Prop, INK, SKINS, fxPuff, fxContact, fxShadow, fxSweat, fxSplash, fxBurst, mix } from "./toon";
import { FPS, V3, W, SHOTS, smooth, clamp01, lerp, easeOut, C, BETTY_CAR, CO, DOOR_A, DOOR_B, CAR, SH, SH_TOP, IMPACT, IMPACT_T, carY, stretcherAt, DECK } from "./story";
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
const CONTACT: Record<LightName, [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], cabin: [0.3, 0.3, 0.4], red: [0.25, 0.18, 0.3], deep: [0.3, 0.35, 0.45], fog: [0.3, 0.3, 0.4], shaft: [0.2, 0.2, 0.3], dim: [0.2, 0.2, 0.3], dust: [0.3, 0.27, 0.35] };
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
// Betty cast: Betty Lou Oliver (red 1940s operator's uniform, pillbox hat), two rescuers in civil-defence helmets
// =====================================================================================================================
export type Stage = { places: Place[]; fx: FxPlace[] };
const HAIR = "#5a3420", LEGS = "#e8b898";
export const BETTY: Outfit = { jacket: "#c4202c", pants: LEGS, boots: "#2a1a1a", hat: "pillbox", hair: HAIR, cap: "#c4202c", dress: "#c4202c", skin: SKINS[0], buttons: "#e8c45a" };
export const BETTY_BARE: Outfit = { ...BETTY, hat: "bob" };
export const BETTY_COAT: Outfit = { jacket: "#2f5f8a", pants: LEGS, boots: "#3a2a2a", hat: "bob", hair: HAIR, dress: "#2f5f8a", skin: SKINS[0], buttons: "#e9e2d0" };
export const RESCUE1: Outfit = { jacket: "#2a3550", pants: "#252c40", boots: "#1e1e22", hat: "helmet", cap: "#e9e5da", skin: SKINS[1], buttons: "#c9c3b5" };
export const RESCUE2: Outfit = { ...RESCUE1, skin: SKINS[3], moustache: "#2a201a", jacket: "#33405e" };

type ExprT = Expr | [number, Expr][];
type Spec = {
  o: Outfit; at: V3; i: number; expr?: ExprT; mode?: "stand" | "sit" | "fall" | "stroll"; prop?: Prop; wave?: number; look?: number; phase?: number;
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
  const fo: FrontOpts = { mode: s.mode ?? "stand", expr: exprOf(s.expr, t), look: s.look ?? 0, blink: lid, prop: s.prop ?? null, wave: s.wave,
    facing: s.facing ?? 0, headTilt: s.headTilt ?? 0, tilt: s.tilt ?? 0, phase: s.phase ?? 0 };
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
/** the flying pillbox hat (200 x 140) */
const fxHat = (p: Pen) => {
  p.poly([[30, 110], [170, 110], [160, 40], [40, 40]], "#c4202c", 8);
  p.band([[34, 96], [166, 96]], "#e2b546", 14, 2);
  p.ell(100, 40, 60, 14, "#d83a44", 8);
  p.ell(100, 68, 8, 8, "#f1cf62", 3);
};
/** fireball (600 x 600) */
const fxFire = (p: Pen, t: number) => {
  const cols = ["#fff1a8", "#ffc23a", "#ff7a1a", "#d8401a"];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2, d = (40 + 170 * t) * (0.6 + 0.4 * ((i * 7) % 3) / 2), r = (90 - 30 * t) * (0.7 + 0.3 * (i % 2));
    p.ell(300 + d * Math.cos(a) * 1.3, 300 + d * Math.sin(a) * 0.8, r, r * 0.85, cols[(i + Math.floor(t * 6)) % 4], 6);
  }
  if (t < 0.6) p.ell(300, 300, 90 * (1 - t), 80 * (1 - t), "#fffbe0", 0);
};
/** grey smoke billow (400 x 400) */
const fxSmoke = (p: Pen, t: number) => {
  for (let i = 0; i < 7; i++) {
    const a = rad2(200 + i * 25), d = 50 + 120 * t, r = (60 + 15 * (i % 3)) * (0.8 + 0.6 * t);
    p.ell(200 + d * Math.cos(a), 260 + d * Math.sin(a) * 0.9 - 80 * t, r, r * 0.85, `rgba(70,68,74,${(0.85 * (1 - t * 0.7)).toFixed(3)})`, 0);
  }
};
const rad2 = (d: number) => (d * Math.PI) / 180;
/** dust burst (300 x 300), warm grey */
const fxDust = (p: Pen, t: number) => {
  for (let i = 0; i < 8; i++) {
    const a = rad2(150 + i * 30), d = 30 + 110 * t, r = (40 + 18 * (i % 3)) * (0.7 + 0.7 * t);
    p.ell(150 + d * Math.cos(a) * 1.2, 200 + d * Math.sin(a) * 0.5 - 40 * t, r, r * 0.8, `rgba(206,192,170,${(0.9 * (1 - t)).toFixed(3)})`, 0);
  }
};
/** gloved hand with a pointing finger, pointing right (400 x 240) */
const fxGlove = (p: Pen) => {
  p.poly([[0, 70], [150, 60], [160, 180], [0, 190]], "#2a3550", 8);                   // sleeve
  p.poly([[150, 70], [250, 62], [290, 92], [380, 96], [392, 120], [292, 128], [270, 176], [160, 180]], "#c9a26a", 9); // glove + finger
  p.stroke([[200, 110], [255, 106]], 5); p.stroke([[200, 140], [250, 142]], 5);
  p.band([[150, 66], [158, 182]], "#a8824e", 14, 2);
};
/** speed streak (64 x 512) */
const fxStreak = (p: Pen) => { p.g.fillStyle = "rgba(255,240,210,0.55)"; p.g.fillRect(28, 0, 8, 512); };
/** squeezed air: blue glow with up arrows (512 x 512) */
const fxAir = (p: Pen, t: number) => {
  const g = p.g, gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "rgba(120,200,255,0.75)"); gr.addColorStop(1, "rgba(40,110,255,0.25)");
  g.fillStyle = gr; g.fillRect(40, 0, 432, 512);
  for (let k = 0; k < 3; k++) {
    const x = 130 + k * 126, y = 380 - ((t * 300 + k * 90) % 300);
    p.poly([[x, y - 70], [x + 40, y - 20], [x + 16, y - 20], [x + 16, y + 50], [x - 16, y + 50], [x - 16, y - 20], [x - 40, y - 20]], "#e8f6ff", 6);
  }
};
/** spark burst with PING (500 x 500) */
const fxSpark = (p: Pen, t: number) => fxBurst(p, t, "#fff3b0", 12, 30, 220);
const fxBreath = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const d = 30 + 90 * t, r = (26 + 12 * (i % 2)) * (0.6 + 0.8 * t);
    p.ell(150 + d * Math.cos(-0.4 + i * 0.35), 150 + d * 0.4 * Math.sin(-0.4 + i * 0.35), r, r * 0.8, `rgba(235,244,255,${(0.5 * (1 - t)).toFixed(3)})`, 0);
  }
};

const K = (x: number, y: number, z: number): V3 => [CO[0] + x, y, CO[2] + z];
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  findSun(cam, SUN);
  const add = (s: Spec) => place(out, cam, s, t);
  const inCar = (x: number, y: number, z: number) => C(id, t, x, y, z);
  const betty = (s: Partial<Spec>) => add({ i: 1, o: BETTY, at: inCar(...BETTY_CAR), ...s });
  const t0 = SHOTS[id - 1].a / FPS;
  switch (id) {
    case 1: case 23: {
      betty({ expr: "scared", look: Math.sin(t * 2.1) > 0.3 ? 1 : 0, headTilt: -3 });
      out.fx.push({ key: "sweat", cw: 120, ch: 160, draw: (p) => fxSweat(p), x: inCar(0.2, 0, 0)[0], y: inCar(0, 1.62 - ((t * 0.08) % 0.05), 0)[1], z: inCar(0, 0, 0.3)[2], w: 0.05, h: 0.066 });
      break;
    }
    case 3: {
      betty({ o: BETTY_BARE, mode: "fall", expr: "shock", look: -1, at: inCar(0.05, 0.02 * Math.sin(t * 30), 0.32) });
      const u = clamp01((t - t0 + 0.05) / 0.9);
      const hp = inCar(0.05 + 0.45 * u, 1.72 + 0.55 * Math.sin(u * 2.6), 0.32 - 0.5 * u);
      out.fx.push({ key: "hat", cw: 200, ch: 140, draw: fxHat, x: hp[0], y: hp[1], z: hp[2], w: 0.17, h: 0.12, rot: u * 7 });
      break;
    }
    case 5: betty({ o: BETTY_BARE, expr: [[0, "shock"], [W(16) - 0.1, "stern"]], look: 0 }); break;
    case 13: {
      const lift = smooth((t - W(59)) / 0.4) * 0.12;
      betty({ o: BETTY_BARE, expr: [[0, "scared"], [W(58), "shock"]], look: t > W(59) ? 0 : 1, at: inCar(0.0, lift, 0.3), noBlob: lift > 0.02 });
      break;
    }
    case 18: {
      betty({ o: BETTY_BARE, at: inCar(-0.3, 0, -0.45), mode: "sit", headTilt: 8, expr: [[0, "dazed"], [W(97) - 0.05, "shock"], [W(98) + 0.35, "relief_open"]], blink: t < W(97) - 0.05 ? 1 : 0, look: 0, noBlob: true });
      if (t > W(98)) { const u = clamp01((t - W(98)) / 1.2), q2 = Math.round(u * 10) / 10; out.fx.push({ key: `breath|${q2}`, cw: 300, ch: 300, soft: true, draw: (p) => fxBreath(p, q2), x: inCar(-0.12, 0, 0)[0], y: inCar(0, 0.72, 0)[1], z: inCar(0, 0, -0.3)[2], w: 0.25, h: 0.25 }); }
      break;
    }
    case 6: case 7: {
      if (id === 7) {
        const hit = IMPACT_T();
        for (let n = 0; n < 4; n++) fx(out, t, hit + n * 0.08, 1.4, "fire" + (n % 2), 600, 600, (p, u) => fxFire(p, u), [IMPACT[0] - 4 + n * 3, IMPACT[1] + n * 1.2, IMPACT[2] - 3 - n], 14 + n * 3, 14 + n * 3, 14);
        for (let n = 0; n < 3; n++) fx(out, t, hit + 0.4 + n * 0.25, 1.8, "smoke" + n, 400, 400, (p, u) => fxSmoke(p, u), [IMPACT[0] - 2 + n * 4, IMPACT[1] + 4 + n * 2, IMPACT[2] - 4], 18, 18, 14, true);
      }
      break;
    }
    case 8: {
      const tb = W(31) - 0.1, u = clamp01((t - tb) / 0.45);
      if (t < tb) break;
      const flying = u < 1;
      const lay = (p: V3, k: number): V3 => [p[0] - cam.right.x * 0.8 * k, p[1], p[2] - cam.right.z * 0.8 * k];
      const at: V3 = flying ? lay(K(DOOR_A + 0.5 * u, 0.15 + 0.7 * Math.sin(u * Math.PI) * 0.6, -2.7 + 2.4 * u), u) : lay(K(DOOR_A + 0.6, 0.1, -0.2), 1);
      betty({ at, mode: "fall", expr: flying ? "shock" : "dazed", roll: flying ? -u * 1.3 : -1.45, noBlob: true, look: 0 });
      for (let n = 0; n < 4; n++) fx(out, t, tb + n * 0.06, 1.2, "dust" + (n % 2), 300, 300, (p, q) => fxDust(p, q), K(DOOR_A - 0.4 + n * 0.3, 0.8 + n * 0.2, -1.9), 2.2, 2.2, 12, true);
      break;
    }
    case 9: case 10: {
      const sp = stretcherAt(id, t)!, ry = id === 10 ? smooth((t - SHOTS[9].a / FPS - 0.4) / 1.0) : 0;
      const along = (d: number): V3 => [sp[0] + d * Math.cos(ry * Math.PI / 2), 0, sp[2] - d * Math.sin(ry * Math.PI / 2)];
      const lift = id === 9 ? smooth((t - t0 - 0.05) / 0.4) : 1;
      const bp = along(0);
      const tx = cam.pos.x - bp[0], tz = cam.pos.z - bp[2], tl = Math.hypot(tx, tz) || 1; // card sits on the near edge of the mattress
      betty({ o: BETTY_BARE, at: [bp[0] - cam.right.x * 0.8 + tx / tl * 0.42, 1.05 - 0.25 * (1 - lift), bp[2] - cam.right.z * 0.8 + tz / tl * 0.42], roll: -1.45, expr: "dazed", look: 0, noBlob: true });
      const walk = id === 10 ? (t * 2) % 1 : 0;
      const r1 = id === 9 ? along(-0.8) : along(-1.35), r2 = id === 9 ? along(0.8) : along(1.35);
      add({ i: 3, o: RESCUE1, at: [r1[0], 0, r1[2] + (id === 9 ? -0.45 : 0.35)], mode: id === 10 ? "stroll" : "stand", phase: walk, expr: "stern", look: 1 });
      add({ i: 4, o: RESCUE2, at: [r2[0], 0, r2[2] + (id === 9 ? -0.45 : 0.35)], mode: id === 10 ? "stroll" : "stand", phase: (walk + 0.5) % 1, expr: "nervous", look: -1 });
      break;
    }
    case 11: {
      const bt = C(11, t, CAR.hx - 0.03, 1.17, CAR.hz - 0.29), press = smooth((t - W(50) + 0.15) / 0.35), back = 0.012 * smooth((t - W(52)) / 0.1);
      out.fx.push({ key: "glove", cw: 400, ch: 240, draw: fxGlove, x: bt[0] - 0.2 * (1 - press) - 0.09 + back, y: bt[1] - 0.005, z: bt[2] - 0.07 * (1 - press), w: 0.2, h: 0.12 });
      break;
    }
    case 12: {
      const at: V3 = [SH[0] - 0.05, SH_TOP + 0.55, SH[2] + 0.95];
      fx(out, t, W(54) - 0.06, 0.45, "spark", 500, 500, (p, u) => fxSpark(p, u), at, 0.9, 0.9, 10);
      break;
    }
    case 14: {
      const y = carY(14, t);
      for (let n = 0; n < 6; n++) { const yy = y + 1 + ((n * 1.7 - t * 30) % 6 + 6) % 6; out.fx.push({ key: "streak", cw: 64, ch: 512, soft: true, draw: fxStreak, x: SH[0] - 1.1 + n * 0.44, y: yy, z: SH[2] + 1.0, w: 0.04, h: 1.6 }); }
      break;
    }
    case 16: {
      const y = carY(16, t), q2 = Math.round(((t * 1.6) % 1) * 8) / 8, sq = clamp01(1 - (y - 1.3) / 13);
      out.fx.push({ key: `air|${q2}`, cw: 512, ch: 512, soft: true, draw: (p) => fxAir(p, q2), x: SH[0], y: (y - 0.15) / 2 + 0.05, z: SH[2] + 0.9, w: 2.4, h: Math.max(0.6, y - 0.2) });
      void sq;
      break;
    }
    case 17: {
      const hit = W(92) - 0.03;
      for (let n = 0; n < 5; n++) fx(out, t, hit + n * 0.05, 1.3, "dust" + (n % 2), 300, 300, (p, q) => fxDust(p, q), [SH[0] - 1 + n * 0.5, 0.6 + n * 0.15, SH[2] + 1.2], 2.6, 2.6, 12, true);
      fx(out, t, hit, 0.35, "spark", 500, 500, (p, u) => fxSpark(p, u), [SH[0], 1.2, SH[2] + 1.0], 1.6, 1.6, 8);
      break;
    }
    case 19: {
      const ta = t0, tin = W(105), u = smooth((t - ta) / (tin - ta + 0.4));
      add({ i: 1, o: BETTY_COAT, at: K(DOOR_A + 0.05, 0, lerp(-0.9, -2.9, u)), mode: u < 1 ? "stroll" : "stand", phase: (t * 2) % 1, expr: [[0, "smile"], [W(106), "grin"]], look: 0 });
      break;
    }
    case 21: add({ i: 1, o: BETTY_COAT, at: DECK, expr: "grin", look: 1 }); break;
  }
  return out;
};
void lerp; void INK; void fxPuff; void W; void easeOut; void DOOR_B; void fxSplash; void fxShadow; void mix;
