// The Virginia Hall cast as lit flat sprites in the 3D world (canvas pool, lit billboard Actors, unlit Fx cards, contact
// shadows: the bridge cast.ts machinery), plus stage(id, t): who stands where in each shot, what they do and when.
import * as THREE from "three";
import { Pen, bodyFront, Outfit, Expr, FrontOpts, SideOpts, Prop, INK, fxPuff, fxContact, fxShadow, fxSweat, fxBurst, bodySide } from "./toon";
import { FPS, V3, W, smooth, clamp01, lerp, at, shotDef, sa, sb, SPLIT_ID, SU as SUM, IT, ZM, HB, HO, IQ, MU, mf, su3, climberAt, fallen, knot, snapPt, WAIST, T_SLIP, T_KNOCK, T_RIP1, T_RIP2, T_SNAP } from "./story";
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
export const SCU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SCU, 1000 * SCU); g.translate(0, (975 - 500) * SCU, 0); return g; })();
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
const CONTACT: Record<LightName, [number, number, number]> = { day: [0.3, 0.36, 0.56], afternoon: [0.32, 0.36, 0.56], grey: [0.36, 0.4, 0.52], evening: [0.32, 0.3, 0.46],
  dusk: [0.32, 0.34, 0.56], night: [0.3, 0.34, 0.52], candle: [0.3, 0.24, 0.22], inquiry: [0.3, 0.28, 0.3], harbour: [0.3, 0.32, 0.4], museum: [0.3, 0.3, 0.34] };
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


export type Stage = { places: Place[]; fx: FxPlace[] };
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


// =====================================================================================================================
// "The Rope" cast, 1865: the seven on the rope, the Italians, Zermatt villagers, the inquiry, the harbour, the museum
// =====================================================================================================================
const BOOT = "#3a2418";
/** rope order top -> bottom: 0 son, 1 leader, 2 OLD GUIDE, 3 lord, 4 clergyman, 5 the inexperienced one, 6 lead guide */
export const GUIDE: Outfit = { jacket: "#C8551E", pants: "#4a3a2e", boots: BOOT, hat: "felt", cap: "#4A2F1E", feather: "#e9e2d4", beard: "#7A6A58", brows: "#5a4a3a", pipe: true, belt: "#3a2418", buttons: "#7a3210", pockets: false };
export const SON: Outfit = { jacket: "#D9A520", pants: "#4a3a2e", boots: BOOT, hat: "felt", cap: "#B08D57", moustache: "#5a3a22", buttons: "#8a6a10", pockets: false };
export const LEADER: Outfit = { jacket: "#2B3F73", pants: "#5a5048", boots: BOOT, hat: "flatcap", cap: "#8C7B5E", sideburns: "#3A2618", hair: "#3A2618", buttons: "#1a2648", pockets: true };
export const CROZ: Outfit = { jacket: "#2E8B57", pants: "#3a3430", boots: BOOT, hat: "felt", cap: "#1E1E1E", brim: 0.5, moustache: "#1A1A1A", shirt: "#f4f1ea", pockets: false };
export const HADOW: Outfit = { jacket: "#6FA8DC", pants: "#6a6a70", boots: "#6a4a2a", hat: "hair", hair: "#8a6a44", buttons: "#3a6a9a", pockets: false };
export const HUDSON: Outfit = { jacket: "#2A2A2A", pants: "#2a2a2a", boots: BOOT, hat: "parson", cap: "#1c1c1c", collar: "#ffffff", hair: "#7a6a5a", pockets: false };
export const DOUGLAS: Outfit = { jacket: "#7B2D3A", pants: "#5a5048", boots: BOOT, hat: "deerstalker", cap: "#9C7A4E", pockets: false, buttons: "#4a1a22" };
const SEVEN = [SON, LEADER, GUIDE, DOUGLAS, HUDSON, HADOW, CROZ];
const HAT_COL = ["#B08D57", "#8C7B5E", "#4A2F1E", "#9C7A4E", "#1c1c1c", "#8a6a44", "#1E1E1E"];
const bare = (o: Outfit, hair = "#5a4030"): Outfit => ({ ...o, hat: "hair", hair: o.hair ?? hair, feather: undefined });
/** the old guide in Zermatt: hat in his hands, then the long travel coat at the harbour */
const GUIDE_BARE = bare(GUIDE, "#8a7a68");
const GUIDE_COAT: Outfit = { ...GUIDE, jacket: "#4a3a30", dress: "#4a3a30", buttons: "#C8551E", pipe: false, belt: null };
const ITAL = (v: number): Outfit => ({ jacket: ["#6F7378", "#5a5e62", "#7a7466", "#64686e"][v % 4], pants: "#3a3430", boots: BOOT, hat: "felt", cap: ["#3a3a36", "#4a3a2a", "#2a2a2a", "#5a4a3a"][v % 4],
  feather: v % 2 ? "#3a6a3a" : "#e9e2d4", moustache: v % 3 ? "#2a1e16" : undefined, beard: v % 3 ? undefined : "#3a2618", pockets: false });
const VILL = ["#3a2a22", "#5a4a3a", "#2a2a2e", "#6a4a2a", "#4a3a30"];
const villager = (v: number): Outfit => v % 2
  ? { jacket: "#1C1C1C", dress: "#1C1C1C", apron: "#f4f1ea", pants: "#1c1c1c", boots: "#2a1e16", hat: "headscarf", cap: ["#7a2a2a", "#2a3a5a", "#3a3a3a", "#5a4a2a"][v % 4], pockets: false }
  : { jacket: VILL[v % 5], pants: "#3a3430", boots: "#2a1e16", hat: v % 4 ? "flatcap" : "felt", cap: ["#4a4440", "#3a3430", "#5a4a3a"][v % 3], moustache: v % 3 ? "#3a2a1e" : undefined, beard: v % 3 ? undefined : "#6a5a4a", pockets: false };
const OFFICIAL = (v: number): Outfit => ({ jacket: "#1C1C1C", pants: "#1c1c1c", boots: "#111111", hat: "hair", hair: ["#9a9a9a", "#5a4a3a", "#c8c8c8"][v % 3], glasses: v !== 1, collar: "#ffffff", moustache: v === 1 ? "#3a2a1e" : undefined,
  beard: v === 2 ? "#b8b8b8" : undefined, pockets: false, build: v === 0 ? "stout" : undefined, brows: "#6a6a6a" });
const VISITOR = (v: number): Outfit => ({ jacket: ["#E85A4A", "#2E9E8F", "#F2B33D"][v % 3], pants: "#2a3a5a", boots: "#3a3a3a", hat: v ? "beanie" : "hair", cap: "#2a2a2a", hair: "#6a4a2a", pack: true, pockets: false });
const DOCKER: Outfit = { jacket: "#5a6a7a", pants: "#3a3430", boots: "#2a1e16", hat: "flatcap", cap: "#3a3c40", moustache: "#3a2a1e", pockets: true };


// ---------------- effect drawings ----------------
const rad2 = (d: number) => (d * Math.PI) / 180;
/** a felt hat tumbling (300 x 200) */
const fxHat = (p: Pen, col: string, u: number) => { const g = p.g; g.save(); g.translate(150, 100); g.rotate(u * 9); g.translate(-150, -100);
  p.poly([[95, 120], [105, 50], [150, 62], [195, 50], [205, 120]], col, 9); p.band([[100, 108], [200, 108]], "#1a1410", 14, 0, "butt");
  p.ell(150, 128, 112, 24, col, 9); g.restore(); };
/** white "twang" vibration lines either side of a taut rope (400 x 200) */
const fxTwang = (p: Pen, u: number) => { const a = 1 - u; p.g.globalAlpha = a; for (const s of [-1, 1]) { const pts: [number, number][] = [];
  for (let i = 0; i <= 16; i++) pts.push([30 + i * 21, 100 + s * (30 + 14 * Math.sin(i * 2.2 + u * 30))]); p.stroke(pts, 9, "#ffffff"); } p.g.globalAlpha = 1; };
/** fibre ping: a tiny white star flash (200 x 200) */
const fxPing = (p: Pen, u: number) => fxBurst(p, u, "#FFE27A", 8, 14, 92);
/** whisper squiggles between two heads (400 x 200) */
const fxWhisper = (p: Pen, u: number) => { for (let k = 0; k < 3; k++) { const v = (u * 2 + k / 3) % 1, pts: [number, number][] = [];
  for (let i = 0; i <= 10; i++) { const x = 60 + i * 28 * (0.4 + 0.6 * v); pts.push([x, 60 + k * 40 + 10 * Math.sin(i * 1.6 + u * 20)]); }
  p.g.globalAlpha = 0.9 - 0.5 * v; p.stroke(pts, 8, "#ffffff"); } p.g.globalAlpha = 1; };
/** one route dot (64 x 64) */
const fxDot = (p: Pen) => p.ell(32, 32, 20, 20, "#ffffff", 7);
/** a grey stone (120 x 120) */
const fxStone = (p: Pen, u: number) => { const g = p.g; g.save(); g.translate(60, 60); g.rotate(u * 12); g.translate(-60, -60); p.poly([[20, 60], [40, 22], [82, 18], [104, 52], [86, 98], [36, 96]], "#7a7670", 8); g.restore(); };
/** falling snow (soft, 600 x 1000) */
const fxSnowFall = (p: Pen, u: number, n = 90) => { for (let k = 0; k < n; k++) { const x = (k * 113 + Math.sin(u * 6 + k) * 20) % 600, y = ((k * 211) % 1000 + u * 1400) % 1000, r = 4 + (k % 4) * 3; p.ell(x, y, r, r, "rgba(255,255,255,0.9)", 0); } };
/** blowing leaves (soft, 600 x 400) */
const fxLeaves = (p: Pen, u: number) => { for (let k = 0; k < 9; k++) { const x = ((k * 97) + u * 900) % 700 - 50, y = (k * 53) % 300 + 40 + 30 * Math.sin(u * 9 + k), a = u * 8 + k;
  const c = ["#C8551E", "#D9A520", "#8a4a1a"][k % 3], g = p.g; g.save(); g.translate(x, y); g.rotate(a); p.ell(0, 0, 16, 8, c, 3); g.restore(); } };
/** the flash-forward: village silhouettes pointing (1000 x 1000), red-dusk ground */
const fxAccuse = (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 0, 1000); gr.addColorStop(0, "#7a2a3a"); gr.addColorStop(1, "#e0784a"); g.fillStyle = gr; g.fillRect(0, 0, 1000, 1000);
  for (let k = 0; k < 7; k++) { const x = 90 + k * 140, s = 0.8 + 0.3 * ((k * 37) % 3) / 2, y = 1000; g.fillStyle = "#1a1418";
    g.beginPath(); g.ellipse(x, y - 330 * s, 60 * s, 60 * s, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 70 * s, y); g.bezierCurveTo(x - 80 * s, y - 180 * s, x - 50 * s, y - 260 * s, x, y - 265 * s); g.bezierCurveTo(x + 50 * s, y - 260 * s, x + 80 * s, y - 180 * s, x + 70 * s, y); g.fill();
    if (k % 2 === 0 || k === 3) { const dir = x < 500 ? 1 : -1; g.strokeStyle = "#1a1418"; g.lineWidth = 16 * s; g.lineCap = "round"; g.beginPath(); g.moveTo(x + dir * 40 * s, y - 220 * s); g.lineTo(x + dir * 150 * s, y - 330 * s); g.stroke(); } }
  g.strokeStyle = INK; g.lineWidth = 18; g.strokeRect(9, 9, 982, 982); };
/** the leader's finger tapping (flat, top-down, 300 x 600): a stick arm from off-frame ending in a white nub */
const fxFinger = (p: Pen) => { p.band([[150, 600], [150, 120]], "#2B3F73", 70, 8, "round"); p.ell(150, 90, 34, 40, "#ffffff", 8); };
/** what he holds: the frayed short end of the thin rope (extra on the guide's card) */
const ropeEnd = (p: Pen) => { p.band([[395, 560], [440, 470], [470, 420]], "#9a968c", 12, 4, "round"); for (let k = 0; k < 5; k++) p.stroke([[470, 420], [470 + (k - 2) * 9, 395 - (k % 2) * 8]], 4, "#bab6aa"); };
/** a carpet-bag in the right hand (extra) */
const carpetBag = (p: Pen) => { p.poly([[380, 690], [480, 690], [490, 790], [370, 790]], "#8a2a2a", 8); p.stroke([[385, 735], [485, 735]], 6, "#D9A520"); p.arc(430, 690, 28, 26, 180, 360, 7, INK); };
/** his felt hat held in both hands in front of the belly (extra) */
const hatHeld = (p: Pen) => { p.poly([[245, 600], [255, 540], [300, 552], [345, 540], [355, 600]], "#4A2F1E", 7); p.ell(300, 606, 90, 20, "#3e2718", 7); };
/** the leader's pencil (extra on the desk scene) */
const pencil = (p: Pen) => p.band([[400, 640], [460, 590]], "#c9a03a", 10, 3, "round");

// ---------------- the shots ----------------
const fwdOf = (cam: CamInfo) => cam.fwd ?? new THREE.Vector3(0, 0, -1);
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  findSun(cam, SUN);
  const add = (s: Spec) => place(out, cam, s, t);
  const sd = shotDef(id), t0 = sd.a / FPS;
  const A = (o: V3) => (x: number, y: number, z: number) => at(o, x, y, z);
  const zm = A(ZM), hb = A(HB), ho = A(HO), iq = A(IQ), mu = A(MU), it = A(IT);
  const step = (rate = 1.9) => (t * rate) % 1;
  const shiv = (k: number, amp = 0.006) => amp * Math.sin(t * 70 + k * 2.1);
  /** card in front of the lens: d metres ahead, (dx, dy) across */
  const lens = (d: number, dx = 0, dy = 0): V3 => { const f = fwdOf(cam), up = new THREE.Vector3().crossVectors(cam.right, f).normalize(), c = cam.pos.clone().addScaledVector(f, d).addScaledVector(cam.right, dx).addScaledVector(up, dy); return [c.x, c.y, c.z]; };
  const hatFly = (k: number, t1: number, from: V3, v: V3, life = 1.2) => {
    if (t < t1 || t > t1 + life) return; const s = t - t1, u = Math.round((s / life) * 24) / 24;
    out.fx.push({ key: `hat${k}|${u}`, cw: 300, ch: 200, draw: (q) => fxHat(q, HAT_COL[k], u), x: from[0] + v[0] * s, y: from[1] + v[1] * s - 2.2 * s * s, z: from[2] + v[2] * s, w: 0.3, h: 0.2 });
  };
  /** the seven on the face (shots 1-8): positions from story.climberAt; fallen ones are gone */
  const rope = (k: number, s: Partial<Spec> = {}) => { if (fallen(k, t)) return; const p = climberAt(k, t); add({ i: k + 1, o: SEVEN[k], at: p, mode: "stand", ...s }); };
  switch (id) {
    // ---------------- the cold open on the face ----------------
    case 1: {
      for (let k = 0; k < 7; k++) rope(k, { mode: "march", phase: step(0.9) + k * 0.37, tilt: -4, expr: k === 5 ? "nervous" : k === 2 ? "stern" : "determined",
        at: k === 5 ? add3v(climberAt(k, t), [shiv(5, 0.01), 0, 0]) : climberAt(k, t), look: k === 2 ? 1 : 0 });
      break;
    }
    case 2: {
      add({ i: 3, o: GUIDE, at: climberAt(2, t), mode: "crouch", expr: [[0, "stern"], [W(21), "nervous"], [W(28), "sad"]], look: t < W(24) ? 1 : 0, headTilt: t < W(24) ? 8 : 0, tilt: -6 });
      rope(1, { mode: "crouch", expr: "determined" });
      if (t > W(26) - 0.05 && t < W(26) + 0.45) out.fx.push({ key: "accuse", cw: 1000, ch: 1000, draw: fxAccuse, ...xyz(lens(0.5)), w: 0.6, h: 0.6 });
      break;
    }
    case 3: {
      const s = t > T_SLIP - 0.04;
      for (const k of [3, 4]) rope(k, { expr: s ? "shock" : "determined", look: 1 });
      rope(6, { mode: "crouch", expr: s ? "shock" : "neutral", look: -1 });
      rope(5, { mode: s ? "fall" : "stand", expr: s ? "scared" : "nervous", roll: s ? 0.35 * Math.sin((t - T_SLIP) * 14) * 0.6 : 0, tilt: s ? -15 : 0 });
      if (s) { const p = climberAt(5, t); fx(out, t, T_SLIP, 0.6, "sweat", 120, 150, (q) => fxSweat(q), [p[0] + 0.3, p[1] + 1.9 + 0.3 * clamp01((t - T_SLIP) / 0.6), p[2]], 0.1, 0.13, 8);
        fx(out, t, T_SLIP, 0.5, "slipPuff", 300, 300, (q, u) => fxPuff(q, u), [p[0], p[1] + 0.1, p[2] + 0.1], 0.5, 0.5, 8); }
      break;
    }
    case 4: {
      const k1 = t > T_KNOCK - 0.04;
      for (const k of [3, 4]) rope(k, { expr: k1 ? "scared" : "shock", look: 1 });
      rope(5, { mode: "fall", expr: "scared", roll: k1 ? 0.6 + (t - T_KNOCK) * 2 : 0.4 });
      rope(6, { o: k1 ? bare(CROZ, "#1A1A1A") : CROZ, mode: k1 ? "fall" : "crouch", expr: k1 ? "shock" : "nervous", roll: k1 ? -(t - T_KNOCK) * 3.2 : 0, look: -1 });
      hatFly(6, T_KNOCK, add3v(climberAt(6, T_KNOCK), [0, 1.9, 0]), [1.2, 1.2, 2.2], 1.4);
      if (k1) { const a = climberAt(4, t); fx(out, t, T_KNOCK + 0.05, 0.5, "twang", 400, 200, fxTwang, [a[0] + 0.5, a[1] + 0.4, a[2] + 0.6], 0.9, 0.45, 8); }
      break;
    }
    case 5: {
      for (const [k, tr] of [[4, T_RIP1], [3, T_RIP2]] as const) { const r = t > tr - 0.03;
        rope(k, { o: r ? bare(SEVEN[k]) : SEVEN[k], mode: r ? "fall" : "stand", expr: r ? "shock" : "scared", roll: r ? (k === 3 ? 1 : -1) * (t - tr) * 2.5 : 0 });
        if (r) { const h0 = add3v(climberAt(k, tr), [0, 1.85, 0]), s = t - tr; out.fx.push({ key: `hatStay${k}|${Math.round(s * 10)}`, cw: 300, ch: 200, draw: (q) => fxHat(q, HAT_COL[k], s * 0.3),
          x: h0[0] + 0.15 * s, y: h0[1] - Math.min(1.6, 2.5 * s * s + 0.6 * s), z: h0[2] + 0.4 * s, w: 0.3, h: 0.2 }); } }
      rope(2, { mode: "crouch", expr: "scared" });
      break;
    }
    case 6: {
      const off = t > t0 + 0.45, j = 0.012;
      add({ i: 3, o: off ? GUIDE_BARE : GUIDE, at: add3v(climberAt(2, t), [shiv(1, j), 0, 0]), mode: "crouch", expr: [[0, "shock"], [t0 + 0.25, "pained"]], prop: "hug", tilt: -10 + 3 * Math.sin(t * 40), headTilt: -6 });
      hatFly(2, t0 + 0.45, add3v(climberAt(2, t), [0, 1.8, 0]), [0.8, 1.5, 1.5], 1.2);
      rope(1, { mode: "crouch", expr: "scared", prop: "hug", at: add3v(climberAt(1, t), [shiv(2, 0.008), 0, 0]) });
      rope(0, { mode: "crouch", expr: "scared", prop: "hug" });
      { const k = knot(t); fx(out, t, t0 + 0.2, 1.6, "twangG", 400, 200, fxTwang, [k[0] + 0.6, k[1], k[2] + 0.9], 0.8, 0.4, 16); }
      break;
    }
    case 7: {
      const p = snapPt();
      for (let n = 0; n < 5; n++) fx(out, t, T_SNAP - 1.0 + n * 0.2, 0.18, `ping${n}`, 200, 200, fxPing, [p[0] + (n - 2) * 0.006, p[1] + 0.012 * (n % 2 ? 1 : -1), p[2] + (n - 2) * 0.008], 0.045, 0.045, 6);
      fx(out, t, T_SNAP, 0.35, "fuzz", 300, 300, (q, u) => fxPuff(q, u), [p[0], p[1], p[2]], 0.1, 0.1, 8);
      break;
    }
    case 8: {
      const sit = t > t0 + 1.8;
      add({ i: 3, o: GUIDE_BARE, at: climberAt(2, t), mode: sit ? "sit" : "crouch", expr: [[0, "shock"], [t0 + 0.9, "sad"]], prop: sit ? undefined : "hug", look: 1, headTilt: 10 });
      rope(1, { mode: "crouch", expr: "shock", look: 1 });
      rope(0, { mode: "crouch", expr: "shock", look: 1 });
      break;
    }
    // ---------------- earlier that day: the summit ----------------
    case 9: case 10: {
      const XS = [-2.6, -1.7, -0.85, 0.85, 1.7, 2.6, 0.05];
      for (let k = 0; k < 7; k++) {
        const hop = id === 9 ? Math.max(0, Math.sin(t * 8 + k * 1.7)) * 0.12 : 0;
        if (id === 9 && k === 5) { add({ i: 6, o: HADOW, at: su3(-0.25, 0.35, 0.45), expr: "laugh", wave: 0.9, tilt: 8 }); continue; } // lifted by the lead guide
        add({ i: k + 1, o: id === 9 && k !== 4 && k !== 3 ? bare(SEVEN[k]) : SEVEN[k], at: su3(XS[k] + (k === 6 ? -0.3 : 0), 0.2 + (k % 2) * 0.25, hop), expr: id === 9 ? (k % 2 ? "laugh" : "grin") : "smile",
          wave: id === 9 && k !== 3 && k !== 4 ? 0.7 + 0.3 * Math.sin(t * 9 + k) : undefined, prop: k === 6 && id === 9 ? "hug" : undefined });
      }
      break;
    }
    case 11: {
      const XS = [-2.4, -1.6, -0.8, 0.0, 0.8, 1.6, 2.4];
      for (let k = 0; k < 7; k++) add({ i: k + 1, o: SEVEN[k], at: su3(XS[k], 0.45, 0), expr: k % 2 ? "laugh" : "grin", wave: k % 3 === 0 ? 0.25 : undefined, headTilt: -8, look: 0 });
      break;
    }
    case SPLIT_ID: {
      const freeze = t > W(100) - 0.05;
      for (let k = 0; k < 4; k++) add({ i: 40 + k, o: ITAL(k), at: it(-1.8 + k * 1.15, 0, -0.3 + (k % 2) * 0.6), mode: freeze ? "stand" : "march", phase: freeze ? 0.25 : step(1.1) + k * 0.3,
        expr: freeze ? (k % 2 ? "shock" : "gasp") : "determined", headTilt: freeze ? 10 : 0, tilt: freeze ? 0 : -8 });
      break;
    }
    case 12: {
      if (t < t0 + 1.25) {
        for (let k = 0; k < 4; k++) add({ i: k + 1, o: SEVEN[[6, 0, 1, 5][k]], at: su3(-1.3 + k * 0.95, 0.75, 0), expr: k % 2 ? "laugh" : "grin", wave: 0.6 + 0.4 * Math.sin(t * 10 + k * 2), tilt: 6 });
        for (let n = 0; n < 4; n++) { const r = t0 + 0.15 + n * 0.25, s = t - r; if (s < 0 || s > 1.2) continue;
          const x0 = -1.3 + n * 0.95, u = Math.round(s * 20) / 20;
          out.fx.push({ key: `stone${n}|${u}`, cw: 120, ch: 120, draw: (q) => fxStone(q, u), ...xyz(su3(x0 + 0.3 * s, 0.9 + 3.2 * s, 1.3 + 1.6 * s - 4.5 * s * s)), w: 0.18, h: 0.18 }); }
      } else {
        for (let k = 0; k < 4; k++) add({ i: 40 + k, o: ITAL(k), at: it(-1.6 + k * 1.1 - (t - t0 - 1.25) * 0.5, 0, -0.3 + (k % 2) * 0.6), mode: "stroll", phase: step(1.3) + k * 0.25, expr: "sad", headTilt: -10 });
      }
      break;
    }
    // ---------------- Zermatt ----------------
    case 13: {
      const u = smooth((t - t0) / 1.4), walk = u < 1;
      const pz = (z1: number) => lerp(-7, z1, u);
      add({ i: 2, o: LEADER, at: zm(-0.7, 0, pz(1.3)), mode: walk ? "stroll" : "stand", phase: step(1.2), expr: walk ? "sad" : "stern", wave: walk ? undefined : 0.3, look: walk ? 0 : 1 });
      add({ i: 3, o: GUIDE_BARE, at: zm(0.35, 0, pz(1.0)), mode: walk ? "stroll" : "stand", phase: step(1.2) + 0.4, expr: "sad", headTilt: 12, look: -1, extra: walk ? undefined : ["ropeEnd", ropeEnd] });
      add({ i: 1, o: SON, at: zm(1.3, 0, pz(0.2)), mode: walk ? "stroll" : "stand", phase: step(1.2) + 0.7, expr: "sad", headTilt: 8 });
      for (let k = 0; k < 4; k++) add({ i: 60 + k, o: villager(k), at: zm(k % 2 ? 2.4 : -2.3, 0, -3.5 - k * 1.6), expr: "nervous", look: k % 2 ? -1 : 1 });
      break;
    }
    case 14: { const tap = Math.max(0, Math.sin((t - t0) * 9)) * 0.03;
      out.fx.push({ key: "finger", cw: 300, ch: 600, draw: fxFinger, ...xyz(zm(-2.38, 0.83 + tap, -1.75)), w: 0.06, h: 0.12, flat: true, rot: -0.4 });
      break; }
    case 15: {
      const rev = t > t0 + 1.15;
      add({ i: 2, o: LEADER, at: zm(-1.45, 0, -0.15), expr: rev ? "stern" : "stern", look: -1, headTilt: rev ? -4 : 6 });
      add({ i: 3, o: GUIDE_BARE, at: zm(-3.15, 0, -2.75), expr: [[0, "nervous"], [t0 + 0.6, "sad"]], look: 1, extra: ["hatHeld", hatHeld] });
      if (!rev) { const a = zm(-2.75, 0.82, -1.95), b = zm(-3.1, 0.85, -2.6), n = Math.round(clamp01((t - t0 - 0.3) / 0.7) * 6);
        for (let k = 0; k <= n; k++) out.fx.push({ key: "dot", cw: 64, ch: 64, draw: fxDot, ...xyz([lerp(a[0], b[0], k / 6), lerp(a[1], b[1], k / 6) + 0.05 * Math.sin((k / 6) * Math.PI), lerp(a[2], b[2], k / 6)]), w: 0.035, h: 0.035 }); }
      break;
    }
    case 16: {
      const z = -6.0 - 1.15 * (t - t0);
      add({ i: 3, o: GUIDE_BARE, at: zm(0.2, 0, z), mode: "stroll", phase: step(1.1), expr: "sad", headTilt: 14 });
      const PAIRS: [number, number][] = [[-2.1, -6.2], [-1.6, -6.5], [-2.2, -8.0], [-1.7, -8.3], [1.2, -9.2], [1.7, -9.5], [-1.9, -10.6], [-1.4, -10.9]];
      PAIRS.forEach(([x, zz], k) => { const lean = k % 2 ? -1 : 1;
        add({ i: 70 + k, o: villager(k + 1), at: zm(x, 0, zz), expr: k % 3 ? "stern" : "nervous", look: (x < 0 ? 1 : -1), headTilt: 10 * lean, tilt: 6 * lean, wave: k % 4 === 0 ? 0.15 : undefined, scale: k === 5 ? 0.72 : 1 });
        if (k % 2 === 0) fx(out, t, t0 + 0.1 * k, 2.4, `whisper${k}`, 400, 200, fxWhisper, zm(x + 0.25, 1.75, zz - 0.15), 0.45, 0.22, 24); });
      break;
    }
    case 17: {
      add({ i: 2, o: bare(LEADER, "#3A2618"), at: ho(-0.05, 0, -1.35), mode: "sit", expr: [[0, "stern"], [W(157), "sad"]], look: 0, headTilt: 14, phase: 0, extra: ["pencil", pencil] });
      break;
    }
    case 18: {
      const st = t > W(170) - 0.05;
      for (let k = 0; k < 3; k++) add({ i: 80 + k, o: OFFICIAL(k), at: iq(-1 + k, 0, -1.65), mode: "sit", expr: k === 1 && st ? "stern" : k === 1 ? "stern" : "neutral", look: k === 0 ? 1 : k === 2 ? -1 : 0, headTilt: k !== 1 ? 6 * Math.sin(t * 2 + k) : 0 });
      add({ i: 3, o: GUIDE_BARE, at: iq(1.0, 0, -0.15), expr: st ? "relief" : "nervous", look: -1, headTilt: st ? -6 : 0, extra: ["hatHeld", hatHeld] });
      { const ds = smooth((t - (W(170) - 0.35)) / 0.25), up = t > W(170) + 0.15 ? smooth((t - W(170) - 0.15) / 0.3) : 0;
        if (t > W(170) - 0.7) out.fx.push({ key: "stamp", cw: 200, ch: 260, draw: fxStampTool, ...xyz(iq(0.04, 1.25 - 0.36 * ds + 0.3 * up, -0.85)), w: 0.16, h: 0.21 }); }
      break;
    }
    case 19: {
      const stop = t > t0 + 0.35;
      add({ i: 3, o: GUIDE_BARE, at: zm(3.0, 0, -5.8 + (stop ? 0 : (t - t0 - 0.35) * 1.2)), mode: stop ? "stand" : "stroll", phase: step(1.1), expr: stop ? "sad" : "relief", headTilt: stop ? 0 : -4 });
      const V: [number, number][] = [[1.74, -3.28], [0.74, -4.26], [2.58, -3.85], [1.3, -5.11]];
      V.forEach(([x, z], k) => add({ i: 90 + k, o: villager(k + 2), at: zm(x, 0, z), expr: "stern", prop: "hug", look: 1 }));
      fx(out, t, t0, 1.6, "leaves", 600, 400, fxLeaves, zm(1.2, 0.5, -3.6), 2.2, 1.4, 24);
      break;
    }
    case 20: {
      const u = (t - t0) / (sb(20) - t0), snow = u < 0.33 || u > 0.7;
      const V: [number, number][] = [[-1.2, -2.0], [-0.6, -2.3], [1.4, -3.8], [1.9, -4.1], [-1.4, -5.6]];
      V.forEach(([x, z], k) => add({ i: 100 + k, o: villager(k + 4), at: zm(x + 0.05 * Math.sin(t * 9 + k), 0, z), expr: "stern", look: x < 0 ? 1 : -1, headTilt: 8 * (k % 2 ? 1 : -1) }));
      add({ i: 3, o: GUIDE_BARE, at: zm(0.5, 0, -5.0), expr: "sad", headTilt: 14 });
      if (snow) { const v = Math.round(((t * 0.6) % 1) * 30) / 30; out.fx.push({ key: `snowfall|${v}`, cw: 600, ch: 1000, draw: (q) => fxSnowFall(q, v), ...xyz(lens(2.2)), w: 1.6, h: 2.7, soft: true }); }
      break;
    }
    case 21: {
      const u = clamp01((t - t0) / 1.0), top: V3 = hb(0, 2.75, -3.2), bot: V3 = hb(0, 0.15, 0.6), back = t > t0 + 1.05;
      add({ i: 3, o: GUIDE_COAT, at: lerp3v(bot, top, u * 0.85), mode: u < 1 ? "stroll" : "stand", phase: step(1.2), expr: back ? "sad" : "neutral", look: back ? 1 : 0, extra: ["bag", carpetBag], noBlob: true });
      add({ i: 110, o: DOCKER, at: hb(-2.4, 0, 1.4), expr: "neutral", look: 1 });
      add({ i: 111, o: villager(6), at: hb(-1.5, 0, 2.6), expr: "neutral", look: 1, prop: "pockets" });
      break;
    }
    case 22: {
      add({ i: 120, o: VISITOR(0), at: mu(-0.85, 0, 0.3), expr: "awe", look: 1, headTilt: 10, tilt: 8 });
      add({ i: 121, o: VISITOR(1), at: mu(0.88, 0, 0.25), expr: "awe", look: -1, headTilt: -10, tilt: -8, prop: "pockets" });
      break;
    }
  }
  return out;
};
const xyz = (p: V3) => ({ x: p[0], y: p[1], z: p[2] });
const add3v = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp3v = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
/** the rubber stamp (200 x 260) */
const fxStampTool = (p: Pen) => { p.ell(100, 50, 40, 40, "#8a5a34", 7); p.poly([[85, 80], [115, 80], [118, 190], [82, 190]], "#8a5a34", 7); p.poly([[30, 190], [170, 190], [170, 240], [30, 240]], "#3a3a3a", 7); p.poly([[34, 236], [166, 236], [166, 252], [34, 252]], "#c4202c", 4); };
void sa; void SUM; void HB; void HO; void IQ; void MU; void WAIST; void T_RIP2; void T_SNAP; void fxShadow; void bodySide; void rad2; void fxPuff;
