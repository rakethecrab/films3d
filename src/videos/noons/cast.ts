// The Noons cast as lit flat sprites in the 3D world (canvas pool, lit billboard Actors, unlit Fx cards, contact
// shadows: the bridge cast.ts machinery), plus stage(id, t): who stands where in each shot, what they do and when.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, Outfit, Expr, FrontOpts, SideOpts, Prop, INK, SKINS, fxBurst, fxStars, fxPuff, fxContact, fxShadow, fxDong, fxQuestion, fxZ, fxSteam, fxSweat, fxNote } from "./toon";
import { FPS, V3, W, SHOTS, smooth, clamp01, trainZ, SEATS, standAt, STATION, TOWN, STANDS, PLAT, T1, lerp, easeOut } from "./story";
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
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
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
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
export let LNAME: "day" | "golden" = "day";
export const setLight = (l: "day" | "golden") => { LNAME = l; };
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
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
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
// Noons cast
// =====================================================================================================================
export type Stage = { places: Place[]; fx: FxPlace[] };
const LEADT = LEAD;

export const CONDUCTOR: Outfit = { jacket: "#2f4a86", pants: "#2a2f45", boots: INK, hat: "conductor", buttons: "#e8c45a", moustache: "#3a2a20", skin: SKINS[0] };
export const MASTER: Outfit = { jacket: "#c99a2e", pants: "#3b3f52", boots: "#4a3426", hat: "bowler", buttons: "#f1efe6", skin: SKINS[2], build: "stout" };
const CLOCKMAN: Outfit = { jacket: "#2f8a6a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#5577aa", skin: SKINS[1] };
const FARMER: Outfit = { jacket: "#4b78b8", pants: "#3a5a8a", boots: "#5a3b2a", hat: "stetson", cap: "#dcb867", skin: SKINS[3], moustache: "#3a2a20" };
const BOSS = (v: number): Outfit => ({ jacket: ["#2a2a33", "#3b2c3d", "#273240"][v % 3], pants: "#22222a", boots: INK, hat: "tophat", moustache: ["#4a3020", "#d8d4cc", "#2a201a"][v % 3], build: "stout", buttons: "#e8c45a", skin: SKINS[v % 4] });
const MAYOR: Outfit = { jacket: "#7b4ac9", pants: "#33304a", boots: INK, hat: "bowler", cap: "#3a2a44", moustache: "#2a201a", build: "stout", skin: "#f5c9a0", buttons: "#e8c45a" };
const OFFICIAL: Outfit = { jacket: "#5b5f6e", pants: "#3a3d47", boots: INK, hat: "tophat", moustache: "#d8d4cc", skin: SKINS[0], buttons: "#c9ccd2" };
const FOLKHAT = ["stetson", "bowler", "bonnet", "cap", "hair", "stetson", "bowler", "bonnet"];
const FOLKCOAT = ["#c0453a", "#3f6fb5", "#d9a441", "#5d7a3a", "#8c3b4a", "#2f8a6a", "#b5653f", "#7b5ac9"];
export const folk = (v: number): Outfit => {
  const hat = FOLKHAT[v % 8];
  const o: Outfit = { jacket: FOLKCOAT[(v * 3) % 8], pants: "#3b3f52", boots: "#4a3426", skin: SKINS[v % 4], hat, cap: hat === "stetson" ? ["#b98a52", "#8a5a3c", "#dcb867"][v % 3] : hat === "bowler" ? ["#2b2731", "#5a3b2a"][v % 2] : ["#c0353a", "#3b5b9a"][v % 2], hair: ["#5a3b2a", "#2a201a", "#c98a3a"][v % 3] };
  if (hat === "bonnet") o.dress = ["#d9a441", "#c25a7a", "#5a8fc2"][v % 3];
  if (v % 5 === 2) o.moustache = "#4a3426";
  return o;
};
const ZONE_COL = ["#d9534a", "#e8b33a", "#5aa84a", "#4a86d0"];

type ExprT = Expr | [number, Expr][];
type Spec = {
  o: Outfit; at: V3; i: number; expr?: ExprT; mode?: "stand" | "stroll" | "sit"; prop?: Prop; wave?: number; look?: number;
  facing?: -1 | 0 | 1; scale?: number; headTilt?: number; tilt?: number; blink?: number; noBlob?: boolean; phase?: number; mirror?: boolean;
};
const exprOf = (e: ExprT | undefined, t: number): Expr => {
  if (!e) return "neutral";
  if (typeof e === "string") return e;
  let cur = e[0][1];
  for (const [ts, x] of e) if (t >= ts - LEADT) cur = x;
  return cur;
};
const swapsOf = (e: ExprT | undefined) => (Array.isArray(e) ? e.slice(1).map((x) => x[0]) : []);

const place = (out: Stage, cam: CamInfo, s: Spec, t: number) => {
  const who = { i: s.i, o: s.o, okey: JSON.stringify(s.o) };
  const lid = s.blink ?? lidAt(t, s.i, swapsOf(s.expr));
  const fo: FrontOpts = { mode: s.mode ?? "stand", expr: exprOf(s.expr, t), look: s.look ?? 0, blink: lid, prop: s.prop ?? null, wave: s.wave,
    facing: s.facing ?? 0, headTilt: s.headTilt ?? 0, tilt: s.tilt ?? 0, phase: s.phase ?? 0 };
  const pl = person(cam, who, s.at[0], s.at[1], s.at[2], { side: false, mirror: false }, fo, {}, s.scale ?? 1);
  if (s.mirror) pl.mirror = true;
  out.places.push(pl);
  if (!s.noBlob) blob(out, s.at[0], s.at[1], s.at[2], s.scale ?? 1);
};
/** an effect card that pops in over n seconds from t0 and lives `life` seconds */
const fx = (out: Stage, t: number, t0: number, life: number, key: string, cw: number, ch: number, draw: (p: Pen, u: number) => void, at: V3, w: number, h: number, steps = 12, soft = false) => {
  if (t < t0 - LEADT || t > t0 + life) return;
  const u = Math.round(clamp01((t - t0 + LEADT) / life) * steps) / steps;
  out.fx.push({ key: `${key}|${u}`, cw, ch, draw: (p) => draw(p, u), x: at[0], y: at[1], z: at[2], w, h, soft });
};
/** cartoon sun: yellow disc with a darker ring and pointed rays, slowly turning (unlit card, emissive-bright) */
export const fxSun = (p: Pen, rot: number) => {
  const c = 300;
  for (let i = 0; i < 12; i++) {
    const a = rot + (i * Math.PI) / 6, a0 = a - 0.13, a1 = a + 0.13;
    p.poly([[c + 175 * Math.cos(a0), c + 175 * Math.sin(a0)], [c + (i % 2 ? 260 : 290) * Math.cos(a), c + (i % 2 ? 260 : 290) * Math.sin(a)], [c + 175 * Math.cos(a1), c + 175 * Math.sin(a1)]], "#ffc93a", 10);
  }
  p.ell(c, c, 185, 185, "#ffd54a", 12);
  p.ell(c - 30, c - 34, 118, 112, "#ffe680", 0);
};
const sunCard = (out: Stage, t: number, at: V3, size: number) =>
  out.fx.push({ key: `sun|${Math.round(t * 4) % 24}`, cw: 600, ch: 600, draw: (p) => fxSun(p, ((Math.round(t * 4) % 24) * Math.PI) / 72), x: at[0], y: at[1], z: at[2], w: size, h: size });
/** big year counter (1883 -> 1918) on a paper calendar card */
const yearCard = (p: Pen, y: number) => {
  p.poly([[40, 60], [560, 60], [560, 520], [40, 520]], "#fbf3e0", 12);
  p.poly([[40, 60], [560, 60], [560, 170], [40, 170]], "#c0353a", 12);
  for (const x of [150, 450]) p.ell(x, 60, 22, 22, "#2a2630", 0);
  const g = p.g; g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 190px Georgia, serif"; g.fillText(String(y), 300, 350);
  g.font = "bold 64px Georgia, serif"; g.fillStyle = "#fbf3e0"; g.fillText("YEAR", 300, 118);
};
const smokeFx = (out: Stage, t: number, base: V3, key: string) => {
  for (let k = 0; k < 6; k++) {
    const u = ((t * 1.6 + k / 6) % 1), q2 = Math.round(u * 10) / 10;
    out.fx.push({ key: `smoke${key}|${q2}`, cw: 300, ch: 300, soft: true, draw: (p) => fxPuff(p, q2 * 0.8), x: base[0] + u * 0.6, y: base[1] + u * 3.2, z: base[2] + u * 5, w: 1.6 + u * 3, h: 1.6 + u * 3 });
  }
};

const ST = STATION, TW = TOWN;
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  findSun(cam, SUN);
  const add = (s: Spec) => place(out, cam, s, t);
  switch (id) {
    case 1: {
      add({ i: 1, o: CONDUCTOR, at: [1001.3, PLAT, -12.2], expr: [[0, "neutral"], [W(12), "nervous"]], look: Math.sin(t * 2.2) > 0 ? 1 : -1, facing: 0 });
      add({ i: 2, o: folk(1), at: [998.2, PLAT, -12.6], expr: "neutral", look: 1 });
      add({ i: 3, o: folk(2), at: [1006.2, PLAT, -16.8], expr: "stern", look: -1 });
      add({ i: 4, o: folk(4), at: [995.4, PLAT, -17.5], expr: "neutral", look: 1 });
      fx(out, t, W(13), 1.4, "q", 300, 300, (p) => fxQuestion(p, 2), [1001.9, PLAT + 2.55, -12.1], 0.7, 0.7, 1);
      break;
    }
    case 2: case 3: {
      const raise = id === 2 ? smooth((t - W(19) + 0.1) / 0.35) : 0;
      add({ i: 5, o: CLOCKMAN, at: [TW[0] + 1.35, 5.75, -62.75], expr: id === 2 ? [[0, "neutral"], [W(24), "smile"]] : [[0, "smile"], [W(32), "grin"]],
        wave: id === 2 ? raise : smooth((t - W(31)) / 0.2), look: -1, headTilt: id === 2 ? -4 : 0, noBlob: true });
      sunCard(out, t, [TW[0] - 4, 34, -86], 11);
      if (id === 3) {
        fx(out, t, W(32), 0.9, "dong", 600, 600, fxDong, [TW[0], 9.2, -63.2], 7, 7, 12);
        add({ i: 6, o: folk(0), at: [TW[0] + 1.2, 0, -46.8], expr: [[0, "neutral"], [W(32), "grin"]], wave: 1, look: -1 });
      }
      break;
    }
    case 4: {
      for (const [k, T] of [[0, T1], [1, [-14, 0, -175] as V3]] as const) {
        add({ i: 10 + k * 3, o: folk(3 + k), at: [T[0] + 7.5, 0, T[2] + 4], expr: "neutral" });
        add({ i: 11 + k * 3, o: folk(5 + k), at: [T[0] + 8.6, 0, T[2] + 5.5], expr: "smile" });
        fx(out, t, k ? W(45) : W(35), 0.9, "dong", 600, 600, fxDong, [T[0] + 2, 7.3, T[2] + 1.2], 6, 6, 12);
      }
      break;
    }
    case 5: {
      add({ i: 20, o: FARMER, at: [10, 0, 20], prop: "fork", expr: [[0, "smile_closed"], [W(52), "grin"]], look: 1, headTilt: t > W(52) ? 5 : 0 });
      break;
    }
    case 6: {
      const z = trainZ(6, t)!;
      smokeFx(out, t, [0, 5.4, z + 2.2], "6");
      break;
    }
    case 7: {
      const z = trainZ(7, t)!;
      smokeFx(out, t, [TRACK_X, 5.4, z + 2.2], "7");
      add({ i: 1, o: CONDUCTOR, at: [TRACK_X + 1.25, 1.35, z + 6.9], expr: [[0, "smile"], [W(63), "neutral"]], wave: Math.sin(t * 9) * 0.5 + 0.5, noBlob: true, look: 1 });
      add({ i: 2, o: MASTER, at: [997.4, PLAT, -12], expr: "neutral", look: -1 });
      add({ i: 3, o: folk(1), at: [1000.5, PLAT, -16.2], expr: "neutral" });
      add({ i: 4, o: folk(6), at: [1005.8, PLAT, -15.8], expr: "stern" });
      break;
    }
    case 8: {
      const look = t < W(74) ? -1 : t < W(76) ? 1 : 0;
      add({ i: 1, o: CONDUCTOR, at: [1000.95, PLAT, -15], expr: [[0, "nervous"], [W(77), "shock"]], look, headTilt: look * 4 });
      const x = lerp(1004.6, 1002.3, easeOut((t - W(77) + 0.15) / 0.25));
      add({ i: 2, o: MASTER, at: [x, PLAT, -15.6], expr: "grin", look: -1, wave: t > W(77) ? 0.8 : undefined });
      fx(out, t, W(76), 1.0, "q", 300, 300, (p) => fxQuestion(p, 1), [1001.2, PLAT + 2.6, -14.9], 0.6, 0.6, 1);
      break;
    }
    case 9: {
      add({ i: 1, o: CONDUCTOR, at: [1000.4, PLAT, -15], prop: "watch", expr: [[0, "nervous"], [W(86), "shock"]], look: t < W(84) ? -1 : 0 });
      fx(out, t, W(86) - 0.1, 1.2, "sweat", 120, 160, (p) => fxSweat(p), [1000.0, PLAT + 2.35, -14.85], 0.22, 0.3, 1);
      fx(out, t, W(80), 1.1, "q", 300, 300, (p) => fxQuestion(p, 2), [1000.7, PLAT + 2.7, -14.9], 0.7, 0.7, 1);
      break;
    }
    case 10: {
      add({ i: 30, o: BOSS(0), at: [1010.2, PLAT, -4.0], expr: [[0, "stern"], [W(101), "grin"]], look: 1 });
      add({ i: 31, o: BOSS(1), at: [1009.8, PLAT, -2.2], prop: "scroll", expr: [[0, "smile_closed"], [W(93), "smile"], [W(101), "laugh"]], look: 1 });
      add({ i: 32, o: BOSS(2), at: [1010.4, PLAT, -0.4], expr: [[0, "neutral"], [W(94), "smile"]], wave: smooth((t - W(97)) / 0.3), look: 1 });
      break;
    }
    case 11: case 12: {
      const stop = t >= W(111);
      add({ i: 2, o: MASTER, at: [1003.1, 2.15, -2.75], noBlob: true, look: -1,
        expr: id === 11 ? [[0, "stern"], [W(111), "neutral"], [W(114), "whistle"]] : [[0, "nervous"], [W(122), "grin"]],
        wave: id === 11 ? (stop ? 1 : smooth((t - W(110)) / 0.3)) : 1 });
      if (id === 11 && t > W(114)) for (let k = 0; k < 2; k++) fx(out, t, W(114) + k * 0.4, 1.0, "note" + k, 220, 230, (p, u) => fxNote(p, k), [1003.6 + k * 0.3, 5.0 + (t - W(114)) * 0.5, -2.6], 0.4, 0.42, 1);
      if (id === 12) fx(out, t, W(122), 1.0, "dong", 600, 600, fxDong, [BIGCLOCK_P[0], BIGCLOCK_P[1], BIGCLOCK_P[2] + 0.4], 3.4, 3.4, 12);
      break;
    }
    case 13: {
      add({ i: 40, o: folk(1), at: [TW[0] - 1.25, 0.42, -11.2], mode: "sit", prop: "sandwich", expr: [[0, "smile"], [W(129), "lick"], [W(130), "laugh"]], look: 1 });
      add({ i: 41, o: folk(2), at: [TW[0] + 0.6, 0.42, -11.7], mode: "sit", expr: [[0, "neutral"], [W(130), "shock"]], look: -1 });
      fx(out, t, W(129), 0.8, "dong", 600, 600, fxDong, [TW[0] - 1.2, 3.3, -11.6], 2.6, 2.6, 10);
      fx(out, t, W(130), 0.8, "dong2", 600, 600, fxDong, [TW[0] - 1.2, 3.3, -11.6], 3.2, 3.2, 10);
      break;
    }
    case 14: break;
    case 15: case 16: {
      for (let k = 0; k < SEATS; k++) {
        const row = k % 2, x = 15.5 - Math.floor(k / 2) * 2 + row, block = Math.min(3, Math.floor(((15.5 - x) / 31) * 4));
        const s = standAt(id, t, x, block), q2 = s > 0.66 ? 2 : s > 0.25 ? 1 : 0;
        const o = folk(k + 11);
        add({ i: 60 + k, o: id === 16 ? { ...o, jacket: ZONE_COL[block] } : o, at: [STANDS[0] + x, row ? 1.55 : 0.85, row ? 2.6 : 1.2],
          mode: q2 === 0 ? "sit" : "stand", wave: q2 === 2 ? 1 : q2 === 1 ? 0.3 : undefined, expr: q2 === 2 ? "laugh" : q2 === 1 ? "grin" : "smile", noBlob: true, look: id === 15 ? 1 : 0 });
      }
      if (id === 15) sunCard(out, t, [STANDS[0] + waveXs(t) - 1, 13, 10], 4.4);
      break;
    }
    case 17: {
      add({ i: 50, o: MAYOR, at: [TW[0] + 0.3, 0, -57.6], look: -1,
        expr: [[0, "stern"], [W(180), "pained"], [W(183), "smile_closed"], [W(185), "stern"], [W(188), "grin"]], wave: t > W(188) ? 1 : undefined });
      fx(out, t, W(185), 1.4, "steam", 400, 300, fxSteam, [TW[0] + 0.3, 2.95, -57.5], 1.4, 1.05, 10);
      sunCard(out, t, [TW[0] - 6, 30, -90], 9);
      break;
    }
    case 18: {
      const yr = Math.round(lerp(1883, 1918, smooth((t - W(203)) / (W(207) - W(203)))));
      const awake = t >= W(207) - 0.05;
      add({ i: 51, o: OFFICIAL, at: [TW[0] - 5.75, 0.45, -44.8], mode: "sit", expr: awake ? "shock" : "relief", blink: awake ? 0 : 1, headTilt: awake ? 0 : 10, prop: "scroll" });
      if (!awake) out.fx.push({ key: `z|${Math.round(t * 6) % 12}`, cw: 300, ch: 300, draw: (p) => fxZ(p, (Math.round(t * 6) % 12) / 12), x: TW[0] - 5.4, y: 2.55, z: -44.0, w: 0.7, h: 0.7 });
      out.fx.push({ key: `year|${yr}`, cw: 600, ch: 560, draw: (p) => yearCard(p, yr), x: TW[0] - 6.1, y: 2.85, z: -45.0, w: 0.95, h: 0.88 });
      break;
    }
    case 19: {
      const z = trainZ(19, t)!;
      smokeFx(out, t, [0, 5.4, z + 2.2], "19");
      add({ i: 1, o: CONDUCTOR, at: [1.25, 1.35, z + 6.9], expr: "grin", wave: Math.sin(t * 9) * 0.5 + 0.5, noBlob: true, look: 1 });
      [[-5.6, -52], [-4.6, -48.5], [-6.9, -49.6], [-3.6, -45]].forEach(([x, zz], k) =>
        add({ i: 70 + k, o: folk(k + 2), at: [x, 0.3, zz], prop: "watch", expr: [[0, "neutral"], [W(213) + k * 0.15, "smile"]], look: 1 }));
      break;
    }
  }
  return out;
};
const TRACK_X = 987;
const BIGCLOCK_P: V3 = [1001.5, 4.6, -3];
const waveXs = (t: number) => lerp(14, -14, clamp01((t - W(143) - 0.6) / (W(164) - W(143) - 0.8)));
