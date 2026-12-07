// The "Virginia Hall" world: one three.js scene holding every set, posed per frame from story.ts (pure function of
// shot + frame). Look machinery from the house template: tone-map-inverted sky stops, camera-relative key light frozen
// per shot, two-tone materials (shade.ts), lit character cards (cast.ts), fog = horizon colour.
// House rules (STYLE.md 7): every ground broken up (macro + clutter + props), painted mountains, detailed skies.
import * as THREE from "three";
import { Batch, V, lam, col, flat, box, boxGeo, ground, mat4 } from "./geo";
import { cloudHD, grassHD, stoneHD, water, roofHD } from "./paint";
import { sandHD } from "./tex";
import { groundHD, oliveTex, canvasHD, greyRockHD, mountainHD, macroHD, streakHD, moonHD, dirtHD, crateHD } from "./ptex";
import { cobbleHD, facadeHD, panelHD, plasterHD, brickWallHD, logHD, floorV, snowHD, leavesHD, hayHD, wantedTex, noteTex, formTex, pressTex, franceTex, routeMapTex,
  calendarTex, espanaTex, ribbonTex, bronzeTex, countryNightHD, rainGlassHD, radioPanelTex } from "./vtex";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, setLight } from "./cast";
import { FPS, SHOTS, ShotDef, V3, camAt, clamp01, smooth, LY, MK, PY, FM, BC, FO, OF, TR, GS, CF, RM, MH, LD, FR, VD, at, greyMap, web, convoy, medalTurn, stamped, paperBlow } from "./story";

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** per-shot key light overrides (camera-relative az/el, degrees) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 160, el: 35 }, 2: { az: 120, el: 30 }, 39: { az: 150, el: 60 },
};
const hdr = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const tex = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
const INTERIOR = new Set(["office", "train", "gestapo", "cafe", "room", "mhut", "london", "farmroom", "void"]);
const glowMat = (key: string, c: THREE.Color) => flat("glow" + key, () => ({ color: c, toneMapped: true }));

/** big soft light/dark patches laid over a ground so its tile never reads as a repeat (tile 46 m) */
const macro = (b: Batch, cx: number, cz: number, dark: string, half = 300) => {
  b.add(ground(cx - half, cx + half, cz - half, cz + half, 0.006, 46), lam("macro" + dark, () => ({ map: macroHD(dark), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })));
};
/** scatter pebbles, stones and grass tufts in a ring around (cx, cz); stones only beyond rIn; skip = keep-clear circles */
const clutter = (b: Batch, cx: number, cz: number, rOut: number, n: number, seed: number, stone: string, tuft: string, rIn = 3.2, skip: [number, number, number][] = []) => {
  const rk = col(stone), rk2 = col("#6e6258"), tf = col(tuft);
  for (let i = 0; i < n; i++) {
    const a = rnd(i, seed) * Math.PI * 2, d = 0.8 + Math.sqrt(rnd(i, seed + 1)) * rOut, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, k = rnd(i, seed + 2);
    if (skip.some(([sx, sz, sr]) => Math.hypot(x - sx, z - sz) < sr)) continue;
    if (k < 0.5) { const r = 0.035 + rnd(i, seed + 3) * 0.07; b.add(new THREE.DodecahedronGeometry(r).scale(1.3, 0.6, 1).translate(x, r * 0.25, z), i % 3 ? rk : rk2); }
    else if (k < 0.78) { const r = 0.07 + rnd(i, seed + 4) * 0.07; b.add(new THREE.IcosahedronGeometry(r, 1).scale(1.4, 0.55, 1.2).translate(x, r * 0.3, z), tf); }
    else if (d > rIn) { const r = 0.15 + rnd(i, seed + 5) * 0.3; b.add(new THREE.DodecahedronGeometry(r).scale(1.4, 0.65, 1.1).rotateY(k * 9).translate(x, r * 0.2, z), lam("greyRock", () => ({ map: greyRockHD() }))); }
  }
};
/** an irregular painted mountain cone */
const mountain = (b: Batch, x: number, z: number, rad: number, hgt: number, seed: number, pal = 0, snow = 0) => {
  const g = new THREE.ConeGeometry(rad, hgt, 28, 6), P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) { const px = P.getX(i), pz = P.getZ(i), a = Math.atan2(pz, px);
    const k = 1 + 0.16 * Math.sin(3 * a + seed) + 0.08 * Math.sin(7 * a + seed * 2.3) + 0.04 * Math.sin(13 * a + seed); P.setX(i, px * k); P.setZ(i, pz * k); }
  g.computeVertexNormals(); g.translate(x, hgt / 2, z);
  const PAL: [string, string, string][] = [["#c4a074", "#93714e", "#e0c79c"], ["#b8936a", "#856448", "#d6b88c"], ["#a89a92", "#7a6e6a", "#cfc4bc"], ["#8a7a66", "#5e5244", "#ab9a84"], ["#8e9cb2", "#5e6a82", "#c2cede"], ["#6e8a6a", "#4a6248", "#9ab092"], ["#2c3450", "#1c2238", "#3e4868"]];
  const [bs, dk, lt] = PAL[pal];
  b.add(g, lam(`mtn${pal}_${snow}`, () => ({ map: tex(mountainHD(`${pal}_${snow}`, bs, dk, lt, snow, pal === 4 ? "#7f93b8" : "#6e7040"), 3, 1) })));
};
const sandbags = (b: Batch, x: number, z: number, n: number, ry = 0, rows = 2) => {
  const m = mat4(x, 0, z, ry), bag = lam("sandbag", () => ({ color: "#c2ad7e" }));
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) b.add(new THREE.CapsuleGeometry(0.16, 0.36, 4, 8).rotateZ(Math.PI / 2).scale(1, 0.7, 1.15).translate(i * 0.6 + (r % 2) * 0.3 - n * 0.3, 0.12 + r * 0.22, 0), bag, m);
};
const bush = (b: Batch, x: number, z: number, s: number, c = "#7d8a4a") => { b.add(new THREE.IcosahedronGeometry(s, 1).scale(1.2, 0.7, 1.0).translate(x, s * 0.45, z), col(c)); };
const barrel = (b: Batch, x: number, z: number, c = "#5f6438") => { b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.88, 14).translate(x, 0.44, z), col(c)); };


/** an interior box room: floor, four walls (wall texture spans the wall height), ceiling; holes = wall gaps [wall, a0, a1, y0, y1] */
type Hole = { wall: "n" | "s" | "e" | "w"; a0: number; a1: number; y0: number; y1: number };
const room = (b: Batch, o: V3, x0: number, x1: number, z0: number, z1: number, h: number, wall: THREE.Material, floor: THREE.Material | null, holes: Hole[] = [], ceil = "#3a2a22") => {
  const [ox, oy, oz] = o;
  if (floor) b.add(ground(ox + x0, ox + x1, oz + z0, oz + z1, oy, 2.5), floor);
  b.add(ground(ox + x0, ox + x1, oz + z0, oz + z1, 0, 2.5).rotateX(Math.PI).translate(0, oy + h, 2 * oz), col(ceil));
  const wallSeg = (w: "n" | "s" | "e" | "w", a0: number, a1: number, y0: number, y1: number) => {
    const t = 0.12, hh = y1 - y0, cy = oy + (y0 + y1) / 2;
    if (w === "n") b.add(box(ox + (a0 + a1) / 2, cy, oz + z0 - t / 2, a1 - a0, hh, t, h), wall);
    if (w === "s") b.add(box(ox + (a0 + a1) / 2, cy, oz + z1 + t / 2, a1 - a0, hh, t, h), wall);
    if (w === "w") b.add(box(ox + x0 - t / 2, cy, oz + (a0 + a1) / 2, t, hh, a1 - a0, h), wall);
    if (w === "e") b.add(box(ox + x1 + t / 2, cy, oz + (a0 + a1) / 2, t, hh, a1 - a0, h), wall);
  };
  for (const w of ["n", "s", "e", "w"] as const) {
    const [lo, hi] = w === "n" || w === "s" ? [x0, x1] : [z0, z1];
    const hs = holes.filter((q) => q.wall === w).sort((p, q) => p.a0 - q.a0);
    let cur = lo;
    for (const q of hs) { wallSeg(w, cur, q.a0, 0, h); wallSeg(w, q.a0, q.a1, 0, q.y0); wallSeg(w, q.a0, q.a1, q.y1, h); cur = q.a1; }
    wallSeg(w, cur, hi, 0, h);
  }
};
const cyl = (r0: number, r1: number, h: number, n = 14) => new THREE.CylinderGeometry(r0, r1, h, n);
/** a table with 4 legs */
const table = (b: Batch, x: number, z: number, w: number, d: number, h: number, top: THREE.Material, leg: THREE.Material) => {
  b.add(box(x, h - 0.03, z, w, 0.06, d), top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(box(x + sx * (w / 2 - 0.06), (h - 0.06) / 2, z + sz * (d / 2 - 0.06), 0.06, h - 0.06, 0.06), leg);
};
const chair = (b: Batch, x: number, z: number, m: THREE.Material, back = 0.9, ry = 0) => {
  const M = mat4(x, 0, z, ry);
  b.add(box(0, 0.45, 0, 0.44, 0.05, 0.42), m, M);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(box(sx * 0.19, 0.22, sz * 0.18, 0.04, 0.44, 0.04), m, M);
  b.add(box(0, 0.45 + back / 2, -0.19, 0.44, back, 0.04), m, M);
};
/** a shelf of books along x on a wall at depth z */
const books = (b: Batch, x0: number, x1: number, y: number, z: number, seed: number) => {
  const C = ["#7a2a2a", "#2a4a6a", "#3a5a3a", "#8a6a3a", "#5a3a5a", "#9a8a6a"];
  b.add(box((x0 + x1) / 2, y - 0.02, z, x1 - x0, 0.04, 0.3), col("#3a2416"));
  for (let x = x0 + 0.02; x < x1 - 0.05;) { const w = 0.03 + rnd(x * 10, seed) * 0.04, h = 0.2 + rnd(x * 10, seed + 1) * 0.12;
    b.add(box(x + w / 2, y + h / 2, z, w, h, 0.22), col(C[Math.floor(rnd(x * 10, seed + 2) * C.length)])); x += w + 0.004; }
};
const bottle = (b: Batch, x: number, y: number, z: number, c = "#2e5a3a") => { b.add(cyl(0.04, 0.045, 0.24).translate(x, y + 0.12, z), col(c)); b.add(cyl(0.015, 0.03, 0.1).translate(x, y + 0.29, z), col(c)); };
const pine = (b: Batch, x: number, z: number, s: number) => {
  b.add(cyl(0.12 * s, 0.16 * s, 1.2 * s, 8).translate(x, 0.6 * s, z), col("#4a3426"));
  for (let k = 0; k < 4; k++) b.add(new THREE.ConeGeometry((1.5 - k * 0.3) * s, 1.6 * s, 9).translate(x, (1.4 + k * 0.9) * s, z), lam("pineN", () => ({ color: "#23402F" })));
  b.add(new THREE.ConeGeometry(0.7 * s, 0.6 * s, 9).translate(x, 4.4 * s, z), col("#eef3f8")); // snow cap
};
const tree = (b: Batch, x: number, z: number, s: number, c = "#6a7a3a") => {
  b.add(cyl(0.14 * s, 0.22 * s, 3 * s, 8).translate(x, 1.5 * s, z), col("#5a4030"));
  for (let k = 0; k < 4; k++) b.add(new THREE.IcosahedronGeometry((0.9 + rnd(k, x) * 0.6) * s, 1).translate(x + (rnd(k, z) - 0.5) * 1.4 * s, (3.2 + rnd(k, x + z) * 1.2) * s, z + (rnd(k + 9, z) - 0.5) * 1.4 * s), col(c));
};
/** a grey convoy truck (no markings) along local +x */
const greyTruck = (b: Batch | THREE.Group, x: number, z: number) => {
  const tb = new Batch(), grey = col("#6a6e70"), dk = col("#3a3c3e"), blk = col("#202224"), tilt = lam("tiltG", () => ({ map: tex(canvasHD("tiltG", "#7a7e74"), 1, 1) }));
  tb.add(box(2.2, 1.05, 0, 4.4, 0.3, 2.2), grey);
  for (const zz of [-1.08, 1.08]) tb.add(box(2.2, 1.45, zz, 4.4, 0.5, 0.06), grey);
  tb.add(new THREE.CylinderGeometry(1.1, 1.1, 4.4, 18, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(2.2, 1.7, 0), tilt);
  tb.add(box(5.0, 1.55, 0, 1.4, 1.5, 2.1), grey); tb.add(box(5.71, 1.95, 0, 0.04, 0.55, 1.7), col("#9ab0bc")); tb.add(box(6.15, 1.05, 0, 0.9, 0.7, 1.7), grey);
  tb.add(box(6.62, 0.75, 0, 0.1, 0.25, 2.2), dk);
  for (const xx of [0.9, 2.2, 5.6]) for (const zz of [-1.0, 1.0]) { tb.add(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 16).rotateX(Math.PI / 2).translate(xx, 0.48, zz), blk); tb.add(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 10).rotateX(Math.PI / 2).translate(xx, 0.48, zz), dk); }
  const g = new THREE.Group(); tb.build(g); g.position.set(x, 0, z);
  if (b instanceof THREE.Group) b.add(g);
  return g;
};
const stripeTex = (key: string, a: string, c: string) => { const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64; const g = cv.getContext("2d")!;
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : c; g.fillRect(i * 32, 0, 32, 64); } g.fillStyle = "#1c1612"; g.fillRect(0, 58, 256, 6);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; void key; return t; };
const flagTex = () => { const cv = document.createElement("canvas"); cv.width = 380; cv.height = 200; const g = cv.getContext("2d")!;
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f1ea" : "#b22234"; g.fillRect(0, (i * 200) / 13, 380, 200 / 13 + 1); }
  g.fillStyle = "#3c3b6e"; g.fillRect(0, 0, 152, 108); g.fillStyle = "#f4f1ea"; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { g.beginPath(); g.arc(14 + x * 25, 12 + y * 21, 4, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
const mirrorTex = () => { const cv = document.createElement("canvas"); cv.width = 256; cv.height = 400; const g = cv.getContext("2d")!;
  const gr = g.createLinearGradient(0, 0, 256, 400); gr.addColorStop(0, "#c8d6dc"); gr.addColorStop(0.5, "#9fb2bc"); gr.addColorStop(1, "#c0ced4"); g.fillStyle = gr; g.fillRect(0, 0, 256, 400);
  g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = 10; for (const x of [40, 90]) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 80, 160); g.stroke(); }
  g.strokeStyle = "#1c1612"; g.lineWidth = 3; g.beginPath(); g.moveTo(180, 0); g.lineTo(150, 120); g.lineTo(190, 200); g.lineTo(140, 400); g.moveTo(150, 120); g.lineTo(60, 170); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunCache = new Map<number, THREE.Vector3>();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  private clouds: THREE.Mesh[] = []; private streaks: THREE.Mesh[] = []; private sunDisc!: THREE.Mesh; private moon!: THREE.Mesh; private stars!: THREE.Points;
  private country!: THREE.Texture; private greyPlane!: THREE.Mesh; private webSegs: THREE.Mesh[] = []; private trucks = new THREE.Group();
  private medal = new THREE.Group(); private form!: THREE.Mesh; private paper!: THREE.Mesh; private formMats: THREE.Material[] = [];

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cloudHD(i % 4, LOOK.day.cloud), color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: streakHD(i % 6), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.layers.set(NOINK); this.streaks.push(m); R.add(m);
    }
    const glow = document.createElement("canvas"); glow.width = glow.height = 256; { const g = glow.getContext("2d")!, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, "rgba(255,250,225,1)"); gr.addColorStop(0.32, "rgba(255,246,210,1)"); gr.addColorStop(0.36, "rgba(255,236,180,0.55)"); gr.addColorStop(1, "rgba(255,230,170,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
    this.sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glow), transparent: true, depthWrite: false, fog: false }));
    this.moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moonHD(), transparent: true, depthWrite: false, fog: false }));
    { const P: number[] = []; for (let i = 0; i < 700; i++) { const a = rnd(i, 41) * Math.PI * 2, e = Math.asin(0.04 + rnd(i, 42) * 0.96); P.push(Math.cos(a) * Math.cos(e) * 1000, Math.sin(e) * 1000, Math.sin(a) * Math.cos(e) * 1000); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: "#fff6dc", size: 3.2, sizeAttenuation: false, fog: false, depthWrite: false })); this.stars.frustumCulled = false; }
    for (const m of [this.sunDisc, this.moon, this.stars]) { m.layers.set(NOINK); m.renderOrder = 0; R.add(m); }
    const b = new Batch();
    this.buildLyon(b); this.buildMarket(b); this.buildPyr(b); this.buildFarm(b); this.buildBeach(b); this.buildForest(b);
    this.buildOffice(b); this.buildTrain(b); this.buildGestapo(b); this.buildCafe(b); this.buildRoom(b); this.buildHut(b); this.buildLondon(b); this.buildFarmRoom(b); this.buildVoid(b);
    b.build(R);
    for (let k = 0; k < 3; k++) greyTruck(this.trucks, FM[0] - k * 9, FM[2] - 9);
    R.add(this.trucks, this.medal);
  }

  // ---------------- Lyon street at night (LY): street along z, facades at x = +-4.2, doorway recess right at z = 0 ----------------
  private buildLyon(b: Batch) {
    const o = LY, P = (x: number, z: number) => [o[0] + x, o[2] + z] as const;
    b.add(ground(o[0] - 3.2, o[0] + 3.2, o[2] - 80, o[2] + 14, 0, 4), lam("cobN", () => ({ map: cobbleHD("night", "#5a5248", "#2c2822", "#ffc857") })));
    macro(b, o[0], o[2] - 30, "#1e1a16", 60);
    const kerb = lam("kerbN", () => ({ map: tex(stoneHD("kerbN", ["#6e6a63", "#625e58", "#77736c", "#5a5650"], "#3a3834"), 1, 1) }));
    for (const s of [-1, 1]) { b.add(box(o[0] + s * 3.75, 0.07, o[2] - 33, 1.1, 0.14, 94, 1.5), kerb); }
    const C = [["#6E6A63", "#5a3a2a"], ["#8a7a62", "#5a3a2a"], ["#7a6e66", "#4a3a28"], ["#9a8a70", "#6a4a3a"], ["#6e6a63", "#4a3a2a"]];
    for (const s of [-1, 1]) for (let k = 0; k < 15; k++) {
      const z = o[2] + 12 - k * 6, ci = (k + (s > 0 ? 2 : 0)) % 5, h = 11 + (k * 7 + (s > 0 ? 3 : 0)) % 4;
      if (s > 0 && k === 2) { // the doorway bay: a recess 1.4 wide, 0.7 deep, 2.4 high at z = 0
        const fm = lam(`facN${ci}`, () => ({ map: facadeHD(`n${ci}`, C[ci][0], C[ci][1], 0.4) }));
        const x = o[0] + 4.2 + 0.3;
        b.add(box(x, h / 2, o[2] + 1.75, 0.6, h, 2.1, 0), fm); b.add(box(x, h / 2, o[2] - 1.85, 0.6, h, 2.3, 0), fm);
        b.add(box(x, (h + 2.4) / 2, o[2], 0.6, h - 2.4, 1.4, 0), fm);
        b.add(box(o[0] + 4.95, 1.2, o[2], 0.1, 2.4, 1.4), col("#3a2418")); // the door at the back of the recess
        b.add(box(o[0] + 4.88, 1.15, o[2] + 0.45, 0.04, 0.06, 0.06), col("#c9a85a"));
        b.add(box(o[0] + 4.2, 2.45, o[2], 0.7, 0.12, 1.6), col("#5a5650")); // lintel
        continue;
      }
      b.add(box(o[0] + s * 4.5, h / 2, z - 3, 0.6, h, 6, 0), lam(`facN${ci}`, () => ({ map: facadeHD(`n${ci}`, C[ci][0], C[ci][1], 0.4) })));
      b.add(box(o[0] + s * 4.5, h + 0.15, z - 3, 0.9, 0.3, 6.04), col("#3e3a36")); // cornice
      b.add(new THREE.CylinderGeometry(0.0, 1, 1, 4, 1).scale(1.1, 1.6, 4.2).rotateY(Math.PI / 4).translate(o[0] + s * 4.5, h + 1.1, z - 3), lam("roofN", () => ({ map: roofHD("#5a4a42", true) })));
      b.add(box(o[0] + s * 4.4, h + 1.7, z - 1.5, 0.5, 1.2, 0.5), col("#4a4440")); // chimney
    }
    // the red cafe awning + tables on the left, lamps, a bicycle, crates, posters
    const aw = lam("awR", () => ({ map: stripeTex("r", "#A23B32", "#e9dcc4") }));
    b.add(boxGeo(V(o[0] - 4.2, 2.65, o[2] - 10.1), V(o[0] - 2.9, 2.77, o[2] - 5.9), 0, true), aw);
    b.add(box(o[0] - 3.0, 2.45, o[2] - 8, 0.06, 0.5, 4.2), aw);
    for (const z of [-6.6, -9.2]) { table(b, o[0] - 3.4, o[2] + z, 0.6, 0.6, 0.72, col("#2a2a2e"), col("#2a2a2e")); chair(b, o[0] - 3.0, o[2] + z + 0.5, col("#3a3a40")); }
    for (const [x, z] of [[-3.3, -1.5], [3.3, -9], [-3.3, -18], [3.3, -28], [-3.3, -40]]) {
      b.add(cyl(0.05, 0.08, 4.2, 10).translate(o[0] + x, 2.1, o[2] + z), col("#1e2024"));
      b.add(box(o[0] + x, 4.3, o[2] + z, 0.34, 0.5, 0.34), col("#1e2024"));
      b.add(box(o[0] + x, 4.3, o[2] + z, 0.26, 0.4, 0.26), glowMat("lampY", hdr(3.2, 2.3, 0.9)));
      b.add(new THREE.ConeGeometry(0.28, 0.25, 4).rotateY(Math.PI / 4).translate(o[0] + x, 4.68, o[2] + z), col("#1e2024"));
    }
    for (const [x, z] of [[-2.9, -3.4], [3.0, -13], [-2.9, -24]]) { b.add(box(o[0] + x, 0.3, o[2] + z, 0.5, 0.6, 0.5), lam("crate", () => ({ map: crateHD() }))); }
    for (let i = 0; i < 4; i++) b.add(box(o[0] + 3.86 + (i % 2) * 0.02, 1.6 + (i % 2) * 0.1, o[2] - 3.4 - i * 0.55, 0.02, 0.62, 0.42), lam(`postL${i % 2}`, () => ({ map: i % 2 ? noteTex("a") : wantedTex("street", 1) })));
    void P;
  }
  // ---------------- the market square in daylight (MK) ----------------
  private buildMarket(b: Batch) {
    const o = MK;
    b.add(ground(o[0] - 40, o[0] + 40, o[2] - 30, o[2] + 20, 0, 2.2), lam("cobD", () => ({ map: cobbleHD("day", "#b4aa98", "#7a7266", "#d8cfbc") })));
    macro(b, o[0], o[2], "#5a5244", 60);
    const C = [["#d9c6a0", "#3a6a5a"], ["#e2b98c", "#6a4a3a"], ["#cfc3a8", "#4a5a7a"], ["#e6d2b2", "#7a3a32"], ["#c9b48a", "#3a5a4a"]];
    for (let k = 0; k < 12; k++) { const x = o[0] - 33 + k * 6, h = 10 + (k * 5) % 4, ci = k % 5;
      b.add(box(x, h / 2, o[2] - 12, 6, h, 0.6, 0), lam(`facD${ci}`, () => ({ map: facadeHD(`d${ci}`, C[ci][0], C[ci][1], 0) })));
      b.add(new THREE.CylinderGeometry(0.0, 1, 1, 4, 1).scale(4.2, 1.6, 1.1).rotateY(Math.PI / 4).translate(x, h + 1.1, o[2] - 12), lam("roofD", () => ({ map: roofHD("#b4583a") })));
      b.add(box(x - 1.5, h + 1.6, o[2] - 12.3, 0.5, 1.2, 0.5), col("#8a6a5a")); }
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = o[2] - 9 + k * 6, ci = (k + 2) % 5;
      b.add(box(o[0] + s * 16, 5.5, z, 0.6, 11, 6, 0), lam(`facD${ci}`, () => ({ map: facadeHD(`d${ci}`, C[ci][0], C[ci][1], 0) }))); }
    // stalls: table + striped awning + crates of veg
    const VEG = ["#c0392b", "#e08a2a", "#6FA34A", "#d9c04a", "#8a3a6a"];
    for (let k = 0; k < 5; k++) { const x = o[0] - 7 + k * 3.4, z = o[2] - 7.0 + (k % 2) * 0.6;
      table(b, x, z, 2.2, 0.9, 0.85, col("#9a7a52"), col("#6a4a30"));
      for (const sx of [-1, 1]) b.add(box(x + sx * 1.05, 1.2, z - 0.4, 0.06, 2.4, 0.06), col("#5a3a22"));
      b.add(boxGeo(V(x - 1.25, 2.3, z - 0.75), V(x + 1.25, 2.42, z + 0.75), 0, true), lam(`aw${k % 3}`, () => ({ map: stripeTex("s" + (k % 3), ["#3a6a9a", "#A23B32", "#3a7a4a"][k % 3], "#f2ead8") })));
      for (let c = 0; c < 4; c++) { const cx = x - 0.75 + c * 0.5; b.add(box(cx, 0.95, z, 0.42, 0.18, 0.5), col("#b48a52"));
        for (let v = 0; v < 6; v++) b.add(new THREE.IcosahedronGeometry(0.07, 1).translate(cx - 0.12 + (v % 3) * 0.12, 1.08, z - 0.1 + Math.floor(v / 3) * 0.2), col(VEG[(c + k) % 5])); }
      for (let c = 0; c < 3; c++) b.add(box(x - 0.8 + c * 0.7, 0.2, z + 0.75, 0.5, 0.4, 0.4), lam("crate", () => ({ map: crateHD() })));
    }
    // the cafe: red awning, two tables, chairs
    b.add(boxGeo(V(o[0] - 4.2, 2.55, o[2] - 5.4), V(o[0] - 0.6, 2.67, o[2] - 3.8), 0, true), lam("awR", () => ({ map: stripeTex("r", "#A23B32", "#e9dcc4") })));
    for (const x of [-3.4, -1.3]) b.add(box(o[0] + x, 1.3, o[2] - 3.9, 0.05, 2.6, 0.05), col("#2a2a2e"));
    table(b, o[0] - 2.2, o[2] - 3.4, 0.7, 0.7, 0.74, col("#e9e2d4"), col("#2a2a2e"));
    b.add(cyl(0.04, 0.03, 0.09).translate(o[0] - 2.05, 0.79, o[2] - 3.35), col("#f4f1ea"));
    for (let i = 0; i < 14; i++) { const a = rnd(i, 61) * 6.28, d = 3 + rnd(i, 62) * 9; b.add(new THREE.IcosahedronGeometry(0.06 + rnd(i, 63) * 0.05, 0).scale(1.4, 0.5, 1).translate(o[0] + Math.cos(a) * d, 0.02, o[2] - 4 + Math.sin(a) * d * 0.5), col(i % 2 ? "#6FA34A" : "#c9a060")); } // dropped leaves / peel
    for (const [x, z] of [[4.5, -3], [-6, -2.6], [6.5, 1.5]]) { b.add(cyl(0.22, 0.18, 0.3, 12).translate(o[0] + x, 0.15, o[2] + z), col("#a8844a")); }
    for (let i = 0; i < 3; i++) tree(b, o[0] - 12 + i * 11, o[2] - 9.5, 0.9, "#5a8a3a");
  }
  // ---------------- the Pyrenees snowfield (PY) + the ESPANA ridge ----------------
  private buildPyr(b: Batch) {
    const o = PY;
    b.add(ground(o[0] - 500, o[0] + 500, o[2] - 500, o[2] + 300, 0, 7), lam("snow", () => ({ map: snowHD() })));
    macro(b, o[0], o[2], "#7a90b8", 300);
    clutter(b, o[0], o[2] - 4, 26, 260, 71, "#8a93a4", "#dfe8f2", 3.0, [[o[0], o[2], 2.0]]);
    for (let i = 0; i < 26; i++) { const a = rnd(i, 81) * Math.PI - Math.PI, d = 9 + rnd(i, 82) * 50, x = o[0] + Math.cos(a) * d, z = o[2] + Math.sin(a) * d - 8;
      if (Math.abs(x - o[0]) < 4 && z > o[2] - 10) continue; pine(b, x, z, 0.8 + rnd(i, 83) * 0.7); }
    for (let i = 0; i < 9; i++) { const x = o[0] - 70 + i * 18 + rnd(i, 84) * 8, z = o[2] - 110 - rnd(i, 85) * 60; mountain(b, x, z, 40 + rnd(i, 86) * 20, 70 + rnd(i, 87) * 40, i * 1.7, 4, 0.55); }
    for (let i = 0; i < 8; i++) { const x = o[0] - 260 + i * 70, z = o[2] - 330 - rnd(i, 88) * 80; mountain(b, x, z, 90 + rnd(i, 89) * 40, 180 + rnd(i, 90) * 80, i * 2.3, 4, 0.4); }
    for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.5, x = o[0] + Math.cos(a) * 160, z = o[2] + Math.sin(a) * 120 + 60; mountain(b, x, z, 60, 90, i, 4, 0.5); }
    // the ridge at (30, 0, -20): the ESPANA sign half in snow + cairn
    const s = at(o, 29.2, 0, -20.6);
    for (const dx of [-0.55, 0.55]) b.add(box(s[0] + dx, 0.7, s[2], 0.09, 1.4, 0.09), col("#6a4a2a"));
    b.add(box(s[0], 1.15, s[2], 1.5, 0.45, 0.05), lam("espana", () => ({ map: espanaTex() })));
    for (let i = 0; i < 6; i++) b.add(new THREE.DodecahedronGeometry(0.18 - i * 0.02).translate(s[0] + 1.3, 0.12 + i * 0.16, s[2] + 0.3), lam("greyRock", () => ({ map: greyRockHD() })));
    clutter(b, o[0] + 30, o[2] - 20, 14, 140, 91, "#8a93a4", "#dfe8f2", 2.5, [[o[0] + 30, o[2] - 20, 1.6]]);
  }
  // ---------------- the French farm (FM): road at z = -9, barn interior at (14, 0, 0) ----------------
  private buildFarm(b: Batch) {
    const o = FM;
    b.add(ground(o[0] - 400, o[0] + 400, o[2] - 400, o[2] + 300, 0, 7), lam("grassF", () => ({ map: groundHD("farm", "#6FA34A", "#4f7a34", "#9cc46a", "#4a7030") })));
    macro(b, o[0], o[2], "#2e4a22", 300);
    clutter(b, o[0], o[2] - 1, 18, 420, 101, "#9a9488", "#4a7a30", 3.5, [[o[0] + 14, o[2], 3.2]]);
    b.add(ground(o[0] - 200, o[0] + 200, o[2] - 10.2, o[2] - 7.8, 0.01, 7), lam("roadF", () => ({ map: groundHD("road", "#a8906a", "#7a6448", "#c4ac84", "#6a8a40", true) })));
    for (let x = -30; x <= 30; x += 2.4) { b.add(box(o[0] + x, 0.55, o[2] - 6.5, 0.1, 1.1, 0.1), col("#7a5a3a")); }
    for (const y of [0.45, 0.85]) b.add(box(o[0], y, o[2] - 6.5, 60, 0.07, 0.05), col("#8a6a44"));
    // farmhouse
    const st = lam("farmStone", () => ({ map: tex(stoneHD("farmSt", ["#CFC3A8", "#c2b598", "#d8ccb2", "#b8aa8c"], "#8a7e66"), 2, 1) }));
    b.add(box(o[0] - 7, 2.2, o[2] - 4, 6, 4.4, 4.5, 2.2), st);
    b.add(new THREE.CylinderGeometry(0.0, 1, 1, 4, 1).scale(4.6, 2.2, 3.6).rotateY(Math.PI / 4).translate(o[0] - 7, 5.5, o[2] - 4), lam("roofF", () => ({ map: roofHD("#a8583a") })));
    b.add(box(o[0] - 6, 1.1, o[2] - 1.74, 1.0, 2.2, 0.06), col("#5a3a22"));
    for (const x of [-8.6, -4.6]) { b.add(box(o[0] + x, 2.6, o[2] - 1.74, 0.9, 1.0, 0.06), col("#26304a")); for (const s of [-1, 1]) b.add(box(o[0] + x + s * 0.62, 2.6, o[2] - 1.72, 0.34, 1.0, 0.05), col("#5B7DA6")); }
    for (let i = 0; i < 4; i++) { const x = o[0] - 8.8 + i * 0.6; b.add(cyl(0.16, 0.12, 0.26).translate(x, 0.13, o[2] - 1.5), col("#b4583a")); b.add(new THREE.IcosahedronGeometry(0.16, 1).translate(x, 0.36, o[2] - 1.5), col("#3a7a3a"));
      for (let k = 0; k < 4; k++) b.add(new THREE.IcosahedronGeometry(0.05, 0).translate(x - 0.08 + (k % 2) * 0.16, 0.44 + (k > 1 ? 0.06 : 0), o[2] - 1.42), col("#C0392B")); }
    for (const x of [-3.2, -2.6]) { b.add(cyl(0.16, 0.13, 0.32).translate(o[0] + x, 0.16, o[2] - 1.2), col("#a8a49a")); }
    for (let i = 0; i < 14; i++) b.add(new THREE.IcosahedronGeometry(1.3 + rnd(i, 111), 1).scale(1.6, 0.8, 1).translate(o[0] - 40 + i * 6, 0.6, o[2] - 16 - rnd(i, 112) * 2), col("#3e6a30")); // hedgerow
    for (let i = 0; i < 6; i++) tree(b, o[0] - 30 + i * 12 + rnd(i, 113) * 4, o[2] - 22 - rnd(i, 114) * 6, 1.3, "#4a7a34");
    for (let i = 0; i < 7; i++) mountain(b, o[0] - 300 + i * 100, o[2] - 260 - rnd(i, 115) * 60, 90, 70 + rnd(i, 116) * 40, i, 5, 0);
    for (let i = 0; i < 4; i++) { const h = 1.0; b.add(cyl(0.6, 0.6, h * 1.2, 16).rotateZ(Math.PI / 2).translate(o[0] + 6 + i * 1.5, 0.6, o[2] - 4 - (i % 2) * 1.3), lam("hayB", () => ({ map: tex(hayHD(), 2, 1) }))); } // hay bales
    // the barn (interior around (14, 0, 0))
    const bw = lam("barnW", () => ({ map: tex(floorV("barnW", "#8a5a3a"), 1, 1) }));
    room(b, at(o, 14, 0, 0), -2.5, 2.5, -2.5, 2.5, 3.6, bw, lam("hayF", () => ({ map: tex(hayHD(), 3, 3) })), [{ wall: "s", a0: -1.2, a1: 1.2, y0: 0, y1: 2.6 }], "#4a3020");
    b.add(new THREE.CylinderGeometry(0.0, 1, 1, 4, 1).scale(4.0, 1.8, 4.0).rotateY(Math.PI / 4).translate(o[0] + 14, 4.5, o[2]), lam("roofB", () => ({ map: roofHD("#7a4a32") })));
    for (let i = 0; i < 9; i++) b.add(new THREE.IcosahedronGeometry(0.5 + rnd(i, 117) * 0.35, 1).scale(1.3, 0.7, 1).translate(o[0] + 12.4 + (i % 3) * 0.9, 0.3, o[2] - 1.8 + Math.floor(i / 3) * 0.35), lam("hayL", () => ({ map: hayHD() })));
    b.add(box(o[0] + 14.35, 0.17, o[2] - 0.85, 0.5, 0.3, 0.34), col("#5a3a22")); // the suitcase radio
    b.add(box(o[0] + 14.35, 0.33, o[2] - 0.85, 0.44, 0.02, 0.28), lam("radioP", () => ({ map: radioPanelTex() })));
    b.add(box(o[0] + 15.9, 1.0, o[2] - 2.2, 0.8, 2.0, 0.5), col("#6a4a30"));
    for (let k = 0; k < 3; k++) b.add(cyl(0.02, 0.02, 1.4, 6).rotateZ(0.2 * k - 0.2).translate(o[0] + 15.6 + k * 0.2, 0.7, o[2] - 2.35), col("#8a6a44")); // pitchfork / tools
  }
  // ---------------- the night beach (BC) ----------------
  private buildBeach(b: Batch) {
    const o = BC;
    b.add(ground(o[0] - 200, o[0] + 200, o[2] - 4, o[2] + 120, 0, 7), lam("sandN", () => ({ map: tex(sandHD(), 1, 1) })));
    macro(b, o[0], o[2] + 20, "#2a2a40", 120);
    clutter(b, o[0], o[2], 12, 200, 121, "#6a6a72", "#5a6a4a", 3.0, [[o[0] + 0.4, o[2] - 3, 2.0]]);
    b.add(ground(o[0] - 600, o[0] + 600, o[2] - 600, o[2] - 3.6, -0.05, 6), lam("seaN", () => ({ map: water(), color: "#3a5a8a" })));
    const hull = new THREE.CylinderGeometry(0.55, 0.55, 3.2, 16, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.6, 1).rotateY(0.5);
    b.add(hull.translate(o[0] + 0.9, 0.3, o[2] - 3.9), col("#7a4a2e"));
    b.add(box(o[0] + 0.9, 0.34, o[2] - 3.9, 0.9, 0.05, 2.6).rotateY(0), col("#9a6a3e"));
    for (let i = 0; i < 2; i++) b.add(box(o[0] + 0.9, 0.12, o[2] - 3.9, 2.8, 0.04, 0.06).rotateY(0.9).translate(0, 0.2, 0), col("#c9a87a")); // oars
    for (let i = 0; i < 5; i++) mountain(b, o[0] - 120 + i * 60, o[2] - 260 - rnd(i, 122) * 40, 50, 40 + rnd(i, 123) * 30, i, 6, 0);
    for (let i = 0; i < 7; i++) b.add(new THREE.DodecahedronGeometry(0.4 + rnd(i, 124) * 0.8).scale(1.4, 0.7, 1).translate(o[0] - 6 + i * 2.2 + rnd(i, 125), 0.2, o[2] - 2.6 + rnd(i, 126) * 3), lam("greyRock", () => ({ map: greyRockHD() })));
  }
  // ---------------- the sepia forest memory (FO) ----------------
  private buildForest(b: Batch) {
    const o = FO;
    b.add(ground(o[0] - 120, o[0] + 120, o[2] - 120, o[2] + 40, 0, 6), lam("leaves", () => ({ map: leavesHD() })));
    macro(b, o[0], o[2], "#3a2a1a", 80);
    clutter(b, o[0], o[2], 9, 200, 131, "#7a6a5a", "#8a6a3a", 2.0, [[o[0], o[2], 0.9]]);
    for (let i = 0; i < 34; i++) { const x = o[0] + (rnd(i, 132) - 0.5) * 40, z = o[2] - 3 - rnd(i, 133) * 40; if (Math.abs(x - o[0]) < 2.5 && z > o[2] - 5) continue; tree(b, x, z, 1.2 + rnd(i, 134) * 0.7, i % 3 ? "#7a6a3a" : "#9a7a3a"); }
    // the rifle lying in the leaves (no people)
    const M = mat4(o[0] + 0.1, 0.05, o[2], 0.7, 0, Math.PI / 2 * 0.0);
    b.add(box(0, 0, 0, 1.15, 0.035, 0.035), col("#3a3a40"), M);
    b.add(box(-0.62, -0.01, 0, 0.42, 0.07, 0.06), col("#7a4b2a"), M);
    b.add(box(-0.2, -0.015, 0, 0.36, 0.05, 0.05), col("#7a4b2a"), M);
    for (let i = 0; i < 6; i++) b.add(new THREE.IcosahedronGeometry(0.05, 0).scale(1.5, 0.3, 1).translate(o[0] - 0.3 + i * 0.14, 0.07, o[2] + (rnd(i, 135) - 0.5) * 0.2), col("#c89a4a"));
  }
  // ---------------- State Department office (OF) ----------------
  private buildOffice(b: Batch) {
    const o = OF, p = (x: number, y: number, z: number) => at(o, x, y, z);
    room(b, o, -3, 3, -3.2, 3, 3.4, lam("panelO", () => ({ map: panelHD("o", "#5A3A28") })), lam("flO", () => ({ map: tex(floorV("o", "#6a4430"), 1, 1) })), [{ wall: "e", a0: -1.8, a1: -0.2, y0: 1.0, y1: 2.5 }], "#3a2418");
    b.add(box(p(3.35, 0, 0)[0], o[1] + 1.75, o[2] - 1.0, 0.05, 1.5, 1.6), glowMat("winO", hdr(1.6, 1.5, 1.2)));
    for (let k = 0; k < 7; k++) b.add(box(p(3.0, 0, 0)[0] + 0.02, o[1] + 1.1 + k * 0.2, o[2] - 1.0, 0.03, 0.04, 1.6), col("#c9b48a")); // blinds
    b.add(ground(o[0] - 2, o[0] + 2, o[2] - 1.6, o[2] + 2.2, 0.008, 4), lam("rug", () => ({ map: tex(canvasHD("rug", "#7a2a2a"), 2, 2) })));
    const mah = lam("mahog", () => ({ color: "#4A2618" }));
    b.add(box(o[0], 0.47, o[2] - 1.0, 2.8, 0.94, 1.0), mah); // the huge desk
    b.add(box(o[0], 0.955, o[2] - 1.0, 2.7, 0.03, 0.9), col("#2E4A3A")); // leather top
    b.add(box(o[0], 0.5, o[2] - 0.49, 2.6, 0.7, 0.02), col("#3a1c10"));
    b.add(box(p(-0.95, 0, 0)[0], 0.99, o[2] - 1.2, 0.18, 0.04, 0.18), col("#c9a85a")); // banker's lamp
    b.add(cyl(0.012, 0.012, 0.3, 6).translate(o[0] - 0.95, 1.15, o[2] - 1.2), col("#c9a85a"));
    b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(o[0] - 0.95, 1.32, o[2] - 1.15), col("#2E6B4F"));
    b.add(box(o[0] - 0.95, 1.29, o[2] - 1.15, 0.3, 0.02, 0.06), glowMat("bulbW", hdr(3, 2.6, 1.6)));
    for (let i = 0; i < 6; i++) b.add(box(o[0] + 0.9 + (i % 2) * 0.02, 0.98 + i * 0.03, o[2] - 1.15, 0.36, 0.025, 0.46), col(i % 2 ? "#f4efe2" : "#e8e0cc")); // paper stack
    b.add(cyl(0.05, 0.06, 0.12).translate(o[0] + 0.45, 1.03, o[2] - 1.3), col("#2a2a2e")); // inkwell
    this.formMats = [lam("formA", () => ({ map: formTex(false) })), lam("formB", () => ({ map: formTex(true) }))];
    this.form = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.48).rotateX(-Math.PI / 2), this.formMats[0]);
    this.form.position.set(o[0] + 0.1, 0.975, o[2] - 0.75); this.form.receiveShadow = true; this.root.add(this.form);
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.48).rotateX(-Math.PI / 2), this.formMats[1]);
    this.paper.position.set(o[0] + 0.1, 0.975, o[2] - 0.75); this.root.add(this.paper);
    b.add(box(o[0], 0.6, o[2] - 1.95, 0.8, 1.2, 0.2), col("#3a2a20")); b.add(box(o[0], 1.5, o[2] - 2.0, 0.9, 1.0, 0.16), col("#5a2a20")); // his high-back chair
    for (const y of [0.4, 0.9, 1.4, 1.9, 2.4]) { books(b, o[0] - 2.8, o[0] - 0.6, y, o[2] - 3.05, y * 7); books(b, o[0] + 0.6, o[0] + 2.8, y, o[2] - 3.05, y * 9); }
    b.add(cyl(0.025, 0.025, 2.4, 8).translate(o[0] - 2.5, 1.2, o[2] - 2.6), col("#c9a85a"));
    b.add(box(o[0] - 2.1, 1.95, o[2] - 2.6, 0.76, 0.42, 0.01), lam("flagUS", () => ({ map: flagTex(), side: THREE.DoubleSide })));
    b.add(cyl(0.22, 0.22, 0.04, 20).rotateX(Math.PI / 2).translate(o[0] + 1.7, 2.6, o[2] - 3.18), col("#f4efe2")); // wall clock
    b.add(cyl(0.24, 0.24, 0.03, 20).rotateX(Math.PI / 2).translate(o[0] + 1.7, 2.6, o[2] - 3.19), col("#3a2418"));
    b.add(box(o[0] - 2.6, 1.2, o[2] + 1.2, 0.6, 2.4, 0.8), col("#4a2c1c")); // cabinet
    b.add(cyl(0.18, 0.14, 0.3).translate(o[0] - 2.6, 0.15, o[2] + 2.4), col("#7a5a3a")); b.add(new THREE.IcosahedronGeometry(0.35, 1).translate(o[0] - 2.6, 0.55, o[2] + 2.4), col("#3a6a3a")); // palm
  }
  // ---------------- train compartment (TR) ----------------
  private buildTrain(b: Batch) {
    const o = TR;
    room(b, o, -1.2, 1.2, -1.0, 1.4, 2.4, lam("panelT", () => ({ map: panelHD("t", "#7a5236") })), lam("flT", () => ({ map: tex(canvasHD("carpT", "#5a2a2a"), 2, 2) })), [{ wall: "n", a0: -0.95, a1: 0.95, y0: 0.95, y1: 1.9 }], "#d9cdb4");
    this.country = tex(countryNightHD(), 1, 1);
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshBasicMaterial({ map: this.country, fog: false }));
    cm.position.set(o[0], 1.45, o[2] - 2.2); cm.layers.set(NOINK); this.root.add(cm);
    const rain = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95), new THREE.MeshBasicMaterial({ map: rainGlassHD(), transparent: true, depthWrite: false }));
    void rain; // no rain (user)
    const up = col("#2e5a4a");
    for (const [z, d] of [[-0.62, 1], [1.02, -1]] as const) { b.add(box(o[0], 0.24, o[2] + z, 2.3, 0.48, 0.6), up); b.add(box(o[0], 0.78, o[2] + z - d * 0.27, 2.3, 0.6, 0.12), up);
      b.add(box(o[0], 1.07, o[2] + z - d * 0.27, 2.3, 0.05, 0.16), col("#c9a85a")); for (let k = 0; k < 3; k++) b.add(box(o[0] - 0.75 + k * 0.75, 0.82, o[2] + z - d * 0.2, 0.03, 0.5, 0.1), col("#1e3a30")); }
    b.add(box(o[0], 0.75, o[2] - 0.9, 0.5, 0.04, 0.2), col("#6a4430")); // little window table
    b.add(box(o[0], 2.05, o[2] + 1.25, 2.3, 0.03, 0.3), col("#c9a85a")); // luggage rack
    b.add(box(o[0] - 0.5, 2.2, o[2] + 1.25, 0.6, 0.3, 0.26), col("#6a4430")); b.add(box(o[0] + 0.4, 2.18, o[2] + 1.25, 0.5, 0.26, 0.24), col("#4a5a6a"));
    b.add(box(o[0] - 1.1, 1.9, o[2] + 0.2, 0.06, 0.1, 0.2), glowMat("lampT", hdr(2.8, 2.2, 1.2)));
  }
  // ---------------- Gestapo office (GS) ----------------
  private buildGestapo(b: Batch) {
    const o = GS;
    room(b, o, -3, 3, -2.2, 3.0, 3.2, lam("plG", () => ({ map: plasterHD("g", "#6a7a70", "#4C5A52") })), lam("flG", () => ({ map: tex(floorV("g", "#5a5650"), 1, 1) })), [], "#3a4440");
    for (let i = 0; i < 18; i++) { const x = o[0] - 2.6 + (i % 6) * 0.56 + (rnd(i, 141) - 0.5) * 0.08, y = 1.05 + Math.floor(i / 6) * 0.62 + (rnd(i, 142) - 0.5) * 0.08;
      b.add(box(x, y, o[2] - 2.19 + (i % 3) * 0.002, 0.4, 0.54, 0.01).rotateZ(0), lam(`gpost${i % 4}`, () => ({ map: i % 4 === 0 ? wantedTex("g0", 1) : noteTex("g" + (i % 4)) }))); }
    b.add(box(o[0] - 0.55, 1.62, o[2] - 2.17, 0.62, 0.86, 0.01), lam("wantedMain", () => ({ map: wantedTex("main", 0) }))); // THE poster
    const red = col("#B22222");
    const pins: [number, number][] = [[-2.5, 1.2], [-1.6, 2.3], [-0.55, 1.95], [-1.9, 1.5], [0.2, 2.4], [0.1, 1.1], [-1.1, 0.95]];
    for (let i = 0; i < pins.length; i++) for (const j of [(i + 2) % pins.length, (i + 3) % pins.length]) {
      const [x0, y0] = pins[i], [x1, y1] = pins[j], l = Math.hypot(x1 - x0, y1 - y0);
      b.add(box(0, 0, 0, l, 0.012, 0.005).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate(o[0] + (x0 + x1) / 2, (y0 + y1) / 2, o[2] - 2.15), red); }
    for (const [x, y] of pins) b.add(new THREE.SphereGeometry(0.025, 8, 6).translate(o[0] + x, y, o[2] - 2.14), red);
    // France map + the grey occupation overlay (shot 20) on the right of the same wall
    b.add(box(o[0] + 1.8, 1.65, o[2] - 2.18, 1.6, 1.6, 0.02), lam("france", () => ({ map: franceTex() })));
    b.add(box(o[0] + 1.8, 1.65, o[2] - 2.19, 1.72, 1.72, 0.02), col("#2a2a2e"));
    this.greyPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), new THREE.MeshLambertMaterial({ color: "#5a5e62", transparent: true, opacity: 0.85 }));
    this.greyPlane.position.set(o[0] + 1.8, 2.45, o[2] - 2.155); this.greyPlane.layers.set(NOINK); this.root.add(this.greyPlane);
    const steel = col("#7a8288");
    b.add(box(o[0] - 0.8, 0.74, o[2] + 0.4, 1.6, 0.06, 0.8), steel); for (const sx of [-1, 1]) b.add(box(o[0] - 0.8 + sx * 0.6, 0.36, o[2] + 0.4, 0.36, 0.72, 0.76), col("#6a7278"));
    b.add(box(o[0] - 0.5, 0.8, o[2] + 0.3, 0.3, 0.06, 0.4), col("#2a2a2e")); // typewriter
    for (let i = 0; i < 3; i++) b.add(box(o[0] + 2.65, 0.7, o[2] - 1.4 + i * 0.55, 0.5, 1.4, 0.5), col("#6a7278"));
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) b.add(box(o[0] + 2.39, 0.3 + k * 0.42, o[2] - 1.4 + i * 0.55, 0.02, 0.06, 0.18), col("#c9ccd2"));
    b.add(cyl(0.006, 0.006, 0.9, 4).translate(o[0] - 0.3, 2.75, o[2] - 0.3), col("#1e1e22"));
    b.add(new THREE.SphereGeometry(0.07, 12, 8).translate(o[0] - 0.3, 2.28, o[2] - 0.3), glowMat("bulbG", hdr(4, 4, 3.6)));
    b.add(new THREE.ConeGeometry(0.22, 0.14, 16, 1, true).translate(o[0] - 0.3, 2.38, o[2] - 0.3), col("#2a3a34"));
    chair(b, o[0] - 0.8, o[2] - 0.3, col("#4a4e52"), 0.6);
  }
  // ---------------- the cafe back room (CF): map table, trapdoor, radio ----------------
  private buildCafe(b: Batch) {
    const o = CF, fl = lam("flC", () => ({ map: tex(floorV("c", "#7a5236"), 1, 1) }));
    room(b, o, -3, 3, -2.5, 3.0, 3.0, lam("plC", () => ({ map: plasterHD("c", "#a8825a", "#6B4A35") })), null, [], "#3a2418");
    // floor in pieces around the trapdoor hole (1.4..2.2, 0.8..1.6)
    const F = (x0: number, x1: number, z0: number, z1: number) => b.add(ground(o[0] + x0, o[0] + x1, o[2] + z0, o[2] + z1, 0, 2.5), fl);
    F(-3, 1.4, -2.5, 3.0); F(2.2, 3, -2.5, 3.0); F(1.4, 2.2, -2.5, 0.8); F(1.4, 2.2, 1.6, 3.0);
    { const dk = col("#120c08"); b.add(ground(o[0] + 1.4, o[0] + 2.2, o[2] + 0.8, o[2] + 1.6, -1.3, 1), dk); // the open cellar below
      for (const [cx, cz, ww, dd] of [[1.8, 0.8, 0.8, 0.02], [1.8, 1.6, 0.8, 0.02], [1.4, 1.2, 0.02, 0.8], [2.2, 1.2, 0.02, 0.8]] as const) b.add(box(o[0] + cx, -0.65, o[2] + cz, ww, 1.3, dd), dk);
      for (const [cx, cz, ww, dd] of [[1.8, 0.79, 0.9, 0.06], [1.8, 1.61, 0.9, 0.06], [1.39, 1.2, 0.06, 0.9], [2.21, 1.2, 0.06, 0.9]] as const) b.add(box(o[0] + cx, 0.015, o[2] + cz, ww, 0.03, dd), col("#4a2c1c")); // rim
      for (const dx of [-0.2, 0.2]) b.add(box(o[0] + 1.8 + dx, -0.5, o[2] + 1.5, 0.04, 1.3, 0.04), col("#7a5236")); // ladder
      for (let k = 0; k < 4; k++) b.add(box(o[0] + 1.8, -1.0 + k * 0.3, o[2] + 1.5, 0.4, 0.03, 0.03), col("#7a5236")); }
    b.add(box(o[0] + 1.8, 0.4, o[2] + 0.76, 0.8, 0.8, 0.05).rotateX(0), fl); // the lifted lid (standing up)
    b.add(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 28).translate(o[0], 0.75, o[2] - 0.2), col("#6a4430"));
    b.add(cyl(0.06, 0.2, 0.72, 10).translate(o[0], 0.36, o[2] - 0.2), col("#3a2418"));
    b.add(ground(o[0] - 0.55, o[0] + 0.55, o[2] - 0.6, o[2] + 0.2, 0.78, 1.1), lam("routemap", () => ({ map: routeMapTex() })));
    // the red string: segments between pins on the map, revealed by web()
    const pins: [number, number][] = ([[-0.35, -0.45], [0.1, -0.3], [0.38, -0.5], [-0.2, -0.05], [0.25, 0.05], [0.42, -0.15], [-0.45, 0.1]] as [number, number][]).map(([x, z]) => [x * 0.85, (z + 0.2) * 0.85]);
    const red = new THREE.MeshLambertMaterial({ color: "#c0262c" });
    for (let i = 0; i < pins.length; i++) { const [x0, z0] = pins[i], [x1, z1] = pins[(i + 1) % pins.length], [x2, z2] = pins[(i + 3) % pins.length];
      for (const [xa, za, xb, zb] of [[x0, z0, x1, z1], [x0, z0, x2, z2]]) { const l = Math.hypot(xb - xa, zb - za);
        const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.008, 0.012).translate(0.5, 0, 0), red); m.position.set(o[0] + xa, 0.79, o[2] - 0.2 + za); m.rotation.y = -Math.atan2(zb - za, xb - xa); m.userData.l = l; this.webSegs.push(m); this.root.add(m); } }
    for (const [x, z] of pins) b.add(new THREE.SphereGeometry(0.018, 8, 6).translate(o[0] + x, 0.8, o[2] - 0.2 + z), col("#c0262c"));
    for (const [x, z, c] of [[-0.6, 0.35, "#2e5a3a"], [0.62, 0.3, "#5a1a2a"], [0.5, -0.7, "#2e5a3a"]] as const) bottle(b, o[0] + x, 0.78, o[2] - 0.2 + z, c);
    for (const [x, z] of [[-0.3, 0.45], [0.7, -0.35]]) { b.add(cyl(0.025, 0.025, 0.12, 8).translate(o[0] + x, 0.84, o[2] - 0.2 + z), col("#f4efe2")); b.add(new THREE.SphereGeometry(0.02, 8, 6).scale(1, 1.8, 1).translate(o[0] + x, 0.93, o[2] - 0.2 + z), glowMat("flame", hdr(4, 2.6, 0.9))); }
    for (const [x, ry] of [[-0.9, 0.4], [0.9, -0.4]]) chair(b, o[0] + x, o[2] - 0.75, col("#5a3a22"), 0.6, ry);
    for (const y of [1.3, 1.8, 2.3]) { b.add(box(o[0], y, o[2] - 2.35, 2.6, 0.04, 0.26), col("#4a2c1c")); for (let k = 0; k < 10; k++) bottle(b, o[0] - 1.2 + k * 0.26, y + 0.02, o[2] - 2.35, k % 3 ? "#2e5a3a" : "#6a2a2a"); }
    for (let i = 0; i < 4; i++) b.add(cyl(0.3, 0.3, 0.8, 14).rotateZ(Math.PI / 2).translate(o[0] + 2.5, 0.3 + (i > 1 ? 0.58 : 0), o[2] - 1.8 + (i % 2) * 0.62), col("#7a4a2a")); // barrels
    // the radio table
    table(b, o[0] - 2.0, o[2] - 1.6, 1.0, 0.6, 0.76, col("#6a4430"), col("#3a2418"));
    b.add(box(o[0] - 2.0, 0.92, o[2] - 1.65, 0.5, 0.28, 0.34), col("#5a3a22"));
    b.add(box(o[0] - 2.0, 1.065, o[2] - 1.65, 0.44, 0.01, 0.28), lam("radioP", () => ({ map: radioPanelTex() })));
    b.add(box(o[0] - 1.72, 0.8, o[2] - 1.42, 0.12, 0.03, 0.06), col("#2a2a2e")); // the Morse key
    chair(b, o[0] - 2.0, o[2] - 1.0, col("#5a3a22"), 0.6, Math.PI);
    b.add(box(o[0] - 2.98, 1.6, o[2] + 0.8, 0.05, 0.8, 1.2), glowMat("winC", hdr(0.5, 0.6, 1.1)));
  }
  // ---------------- her room (RM) ----------------
  private buildRoom(b: Batch) {
    const o = RM;
    room(b, o, -2.2, 2.2, -2, 2, 2.8, lam("plR", () => ({ map: plasterHD("r", "#b8a888", "#7a5a40") })), lam("flR", () => ({ map: tex(floorV("r", "#7a5236"), 1, 1) })), [], "#4a3828");
    b.add(box(o[0] - 1.3, 0.25, o[2] - 1.1, 1.0, 0.5, 1.8), col("#e9e2d4")); b.add(box(o[0] - 1.3, 0.45, o[2] - 0.5, 1.0, 0.12, 0.6), col("#5B7DA6"));
    b.add(box(o[0] - 1.3, 0.7, o[2] - 1.95, 1.0, 1.0, 0.08), col("#5a3a22"));
    b.add(box(o[0] + 1.0, 1.6, o[2] - 1.99, 0.9, 1.1, 0.02), glowMat("winR", hdr(0.45, 0.55, 1.0)));
    for (const dx of [-0.48, 0.48]) b.add(box(o[0] + 1.0 + dx, 1.5, o[2] - 1.95, 0.32, 1.4, 0.04), col("#A23B32")); // curtains
    b.add(box(o[0] - 0.2, 1.7, o[2] - 1.98, 0.36, 0.45, 0.01), lam("cal", () => ({ map: calendarTex() })));
    table(b, o[0] + 0.5, o[2] - 1.2, 1.1, 0.6, 0.76, col("#6a4430"), col("#3a2418"));
    b.add(box(o[0] + 0.3, 0.86, o[2] - 1.2, 0.4, 0.18, 0.26), col("#5a3a22")); b.add(box(o[0] + 0.75, 0.84, o[2] - 1.15, 0.3, 0.14, 0.2), col("#3a3430")); // satchel + radio
    b.add(cyl(0.08, 0.1, 0.05).translate(o[0] + 0.95, 0.8, o[2] - 1.35), col("#c9a85a")); b.add(cyl(0.12, 0.16, 0.16, 12, ).translate(o[0] + 0.95, 1.05, o[2] - 1.35), glowMat("shadeR", hdr(2.4, 1.9, 1.1)));
    b.add(box(o[0] + 1.9, 0.9, o[2] + 0.5, 0.5, 1.8, 0.9), col("#5a3a22"));
  }
  // ---------------- the mountain hut (MH) ----------------
  private buildHut(b: Batch) {
    const o = MH;
    room(b, o, -2, 2, -1.8, 1.8, 2.6, lam("logs", () => ({ map: logHD() })), lam("flH", () => ({ map: tex(floorV("h", "#6a4a30"), 1, 1) })), [], "#3a2416");
    b.add(box(o[0] - 0.9, 1.5, o[2] - 1.79, 0.8, 0.7, 0.02), glowMat("winH", hdr(0.9, 1.1, 1.5)));
    b.add(box(o[0] - 0.9, 1.5, o[2] - 1.77, 0.86, 0.06, 0.03), col("#3a2416")); b.add(box(o[0] - 0.9, 1.5, o[2] - 1.77, 0.06, 0.76, 0.03), col("#3a2416"));
    b.add(box(o[0] - 0.9, 1.18, o[2] - 1.76, 0.8, 0.07, 0.04), col("#f4f7fa")); // snow on the sill
    table(b, o[0] + 0.05, o[2] - 0.9, 1.1, 0.6, 0.76, col("#7a5236"), col("#4a3020"));
    b.add(box(o[0] + 0.42, 0.92, o[2] - 0.92, 0.42, 0.28, 0.3), col("#5a3a22"));
    b.add(box(o[0] + 0.42, 1.065, o[2] - 0.92, 0.44, 0.01, 0.28), lam("radioP", () => ({ map: radioPanelTex() })));
    b.add(box(o[0] - 0.05, 0.8, o[2] - 0.7, 0.12, 0.03, 0.06), col("#2a2a2e"));
    b.add(cyl(0.2, 0.2, 0.05).translate(o[0] - 0.1, 0.45, o[2] - 1.35), col("#6a4430")); // stool
    // fireplace at the right
    b.add(box(o[0] + 1.8, 0.7, o[2] - 0.6, 0.4, 1.4, 1.2), lam("stoneH", () => ({ map: tex(stoneHD("stH", ["#7A7F86", "#6a6e74", "#868a90", "#5e6268"], "#3a3c40"), 1, 1) })));
    b.add(box(o[0] + 1.6, 0.35, o[2] - 0.6, 0.02, 0.5, 0.7), glowMat("fire", hdr(4.5, 2.2, 0.6)));
    for (let i = 0; i < 3; i++) b.add(cyl(0.06, 0.06, 0.6, 8).rotateZ(Math.PI / 2).rotateY(i * 0.4).translate(o[0] + 1.5, 0.12 + i * 0.03, o[2] - 0.6), col("#5a3a22"));
    b.add(box(o[0] - 1.8, 0.4, o[2] + 0.9, 0.3, 0.8, 0.9), col("#7a5236")); // woodpile
    b.add(box(o[0] - 1.6, 1.4, o[2] + 0.2, 0.06, 0.06, 0.06), col("#c9a85a")); b.add(box(o[0] - 1.6, 1.0, o[2] + 0.2, 0.4, 0.8, 0.1), col("#3E5641")); // coat on a peg
  }
  // ---------------- London radio room (LD) ----------------
  private buildLondon(b: Batch) {
    const o = LD;
    room(b, o, -2.4, 2.4, -2, 2, 2.8, lam("brickL", () => ({ map: brickWallHD() })), lam("flL", () => ({ map: tex(floorV("l", "#4a4440"), 1, 1) })), [], "#2a2420");
    table(b, o[0] - 0.1, o[2] - 1.0, 2.0, 0.8, 0.78, col("#6a4a30"), col("#3a2a1e"));
    b.add(box(o[0] - 0.1, 2.05, o[2] - 1.92, 1.6, 0.7, 0.16), col("#2a2c2e"));
    const rp = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshBasicMaterial({ map: radioPanelTex() })); rp.position.set(o[0] - 0.1, 2.05, o[2] - 1.835); rp.layers.set(NOINK); this.root.add(rp);
    b.add(box(o[0] + 0.5, 0.82, o[2] - 0.85, 0.36, 0.08, 0.3), col("#2a2a2e")); // typewriter
    b.add(new THREE.SphereGeometry(0.08, 12, 8).translate(o[0] + 1.6, 2.2, o[2] - 1.95), glowMat("onair", hdr(4, 0.4, 0.3)));
    b.add(box(o[0] + 1.6, 1.95, o[2] - 1.97, 0.5, 0.18, 0.02), lam("onairS", () => ({ map: (() => { const cv = document.createElement("canvas"); cv.width = 256; cv.height = 96; const g = cv.getContext("2d")!; g.fillStyle = "#1c1612"; g.fillRect(0, 0, 256, 96); g.fillStyle = "#ff5a4a"; g.font = '900 58px "WojCap", sans-serif'; g.textAlign = "center"; g.fillText("ON AIR", 128, 68); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })() })));
    b.add(box(o[0] - 1.5, 1.7, o[2] - 1.97, 1.0, 0.8, 0.02), lam("france", () => ({ map: franceTex() })));
    b.add(box(o[0] + 2.1, 0.7, o[2] - 1.0, 0.5, 1.4, 0.6), col("#5a5e52"));
    b.add(cyl(0.006, 0.006, 0.6, 4).translate(o[0] - 0.1, 2.5, o[2] - 0.7), col("#1e1e22"));
    b.add(new THREE.ConeGeometry(0.25, 0.16, 16, 1, true).translate(o[0] - 0.1, 2.15, o[2] - 0.7), col("#3a4a3a"));
    b.add(new THREE.SphereGeometry(0.06, 10, 8).translate(o[0] - 0.1, 2.08, o[2] - 0.7), glowMat("bulbL", hdr(3, 2.6, 1.8)));
    for (let i = 0; i < 5; i++) b.add(box(o[0] - 2.3, 0.3 + i * 0.45, o[2] + 0.6, 0.14, 0.04, 1.2), col("#4a3a2a"));
  }
  // ---------------- the farmhouse room with the cracked mirror (FR) ----------------
  private buildFarmRoom(b: Batch) {
    const o = FR;
    room(b, o, -2, 2, -1.8, 2.0, 2.8, lam("plF", () => ({ map: plasterHD("f", "#CFC3A8", "#8a6a4a") })), lam("flF", () => ({ map: tex(floorV("f", "#8a6a44"), 1, 1) })), [], "#5a4030");
    b.add(box(o[0] + 0.9, 1.4, o[2] - 1.78, 0.78, 1.3, 0.04), col("#6a4430"));
    b.add(box(o[0] + 0.9, 1.4, o[2] - 1.755, 0.66, 1.18, 0.01), lam("mirror", () => ({ map: mirrorTex() })));
    b.add(box(o[0] - 1.0, 1.6, o[2] - 1.79, 0.9, 1.0, 0.02), glowMat("winF", hdr(1.8, 1.7, 1.4)));
    for (const dx of [-0.5, 0.5]) b.add(box(o[0] - 1.0 + dx, 1.5, o[2] - 1.75, 0.26, 1.3, 0.04), col("#5B7DA6"));
    table(b, o[0] + 0.9, o[2] - 1.45, 0.8, 0.45, 0.8, col("#7a5236"), col("#4a3020"));
    b.add(cyl(0.22, 0.14, 0.12, 16).translate(o[0] + 0.75, 0.86, o[2] - 1.45), col("#e9e2d4")); b.add(cyl(0.06, 0.08, 0.26).translate(o[0] + 1.1, 0.93, o[2] - 1.5), col("#e9e2d4")); // washbasin + jug
    b.add(cyl(0.03, 0.03, 0.2).translate(o[0] + 0.5, 0.9, o[2] - 1.35), col("#8a8a8a")); // the dye bottle
    chair(b, o[0] - 1.4, o[2] - 0.6, col("#6a4430"), 0.7, 0.6);
    b.add(box(o[0] - 1.4, 0.65, o[2] - 0.75, 0.5, 0.35, 0.1), col("#6B5440")); // the brown dress draped
    b.add(box(o[0] + 1.85, 1.0, o[2] + 0.6, 0.3, 2.0, 1.0), col("#6a4430"));
    for (let i = 0; i < 3; i++) b.add(box(o[0] - 1.95, 1.9 + i * 0.01, o[2] + 0.4 + i * 0.3, 0.06, 0.45, 0.1), col(["#5B7DA6", "#1c1c1e", "#e9e2d4"][i])); // headscarf, shawl, apron on pegs
  }
  // ---------------- the navy void: medal + spotlight (VD) ----------------
  private buildVoid(b: Batch) {
    const o = VD;
    b.add(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2).translate(o[0], 0, o[2]), col("#141E33"));
    const pool = document.createElement("canvas"); pool.width = pool.height = 256; { const g = pool.getContext("2d")!, gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
      gr.addColorStop(0, "rgba(255,240,210,0.95)"); gr.addColorStop(0.55, "rgba(255,236,200,0.75)"); gr.addColorStop(0.75, "rgba(255,236,200,0.15)"); gr.addColorStop(1, "rgba(255,236,200,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pool), transparent: true, depthWrite: false }));
    pm.position.set(o[0], 0.01, o[2]); pm.layers.set(NOINK); this.root.add(pm);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 1.5, 9, 32, 1, true), new THREE.MeshBasicMaterial({ color: "#fff2d8", transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.set(o[0], 4.5, o[2]); cone.layers.set(NOINK); this.root.add(cone);
    // the Distinguished Service Cross: bronze cross, eagle disc, blue ribbon
    const br = new THREE.MeshLambertMaterial({ map: bronzeTex(false) }), eg = new THREE.MeshLambertMaterial({ map: bronzeTex(true) });
    const arm = (rz: number) => { const g = new THREE.CylinderGeometry(0.07, 0.11, 0.26, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.25).translate(0, 0.13, 0).rotateZ(rz); return new THREE.Mesh(g, br); };
    for (let k = 0; k < 4; k++) this.medal.add(arm((k * Math.PI) / 2));
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 28).rotateX(Math.PI / 2), [br, eg, eg]); this.medal.add(disc);
    const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.34), new THREE.MeshLambertMaterial({ map: ribbonTex(), side: THREE.DoubleSide })); rib.position.set(0, 0.45, -0.01); this.medal.add(rib);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.02), br); bar.position.set(0, 0.29, 0); this.medal.add(bar);
    this.medal.position.set(o[0], 1.48, o[2]); this.medal.scale.setScalar(1.6);
    this.medal.traverse((m) => { m.castShadow = false; });
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const o = SUN_SHOT[id] ?? {};
    const az = THREE.MathUtils.degToRad(o.az ?? L.az), el = THREE.MathUtils.degToRad(o.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    setLight(s.light);
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); void c.roll; // no camera tilt (user: reads as shaking)
    const inside = INTERIOR.has(s.set);
    cam.fov = c.fov; cam.near = inside ? 0.04 : 0.1; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L).clone();
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let lit: [number, number, number] = [...L.lit];
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 6, 6, 260);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 560; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color);
    const FOG: Partial<Record<string, [number, number]>> = { lyon: [12, 110], market: [40, 400], pyr: [60, 900], farm: [60, 700], beach: [25, 320], forest: [12, 90] };
    const [fn, ff] = inside ? [200, 2000] : FOG[s.set] ?? [100, 1000];
    this.fog.near = fn; this.fog.far = ff;
    scene.fog = this.fog; scene.background = null;
    const cloudy = !inside && s.light !== "night" && s.light !== "nightw";
    this.clouds.forEach((m, i) => {
      m.visible = cloudy;
      const a = (i / 12) * Math.PI * 2 + 0.3 + t * 0.002, d = 640 + (i % 3) * 60, w = 140 + (i % 4) * 34;
      m.position.set(cam.position.x + Math.cos(a) * d, 260 + (i % 4) * 42, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
    });
    // painted streak clouds low in the sky, the sun disc by day, moon + stars at night (placed around the view direction)
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const yaw = Math.atan2(fwd.z, fwd.x);
    const skyOn = !inside, isNight = s.light === "night" || s.light === "nightw", warm = s.light === "sunrise" || s.light === "dusk", dayish = skyOn && !isNight;
    const place = (m: THREE.Object3D, az: number, el: number, d: number) => { m.position.set(cam.position.x + Math.cos(az) * Math.cos(el) * d, cam.position.y + Math.sin(el) * d, cam.position.z + Math.sin(az) * Math.cos(el) * d); m.lookAt(cam.position); };
    this.streaks.forEach((m, i) => {
      m.visible = dayish;
      const az = yaw + (i / 18 - 0.5) * 2.6 + (rnd(i, 51) - 0.5) * 0.15 + t * 0.004, el = THREE.MathUtils.degToRad(7 + rnd(i, 52) * 22), w = 90 + rnd(i, 53) * 110;
      place(m, az, el, 950); m.scale.set(w, w / 4, 1);
      (m.material as THREE.MeshBasicMaterial).color.setScalar(s.light === "sepia" ? 0.95 : 1.05);
      if (warm) (m.material as THREE.MeshBasicMaterial).color.setRGB(1.05, 0.86, 0.8);
    });
    this.sunDisc.visible = dayish && s.light !== "dusk"; place(this.sunDisc, yaw + 0.38, THREE.MathUtils.degToRad(s.light === "sunrise" ? 6 : s.light === "snow" ? 14 : 19), 1000); this.sunDisc.scale.setScalar(s.light === "sunrise" ? 160 : 110);
    this.moon.visible = this.stars.visible = skyOn && isNight; place(this.moon, yaw - 0.22, THREE.MathUtils.degToRad(11), 1000); this.moon.scale.setScalar(55);
    this.stars.position.copy(cam.position);
    // ---- set dressing that moves ----
    this.country.offset.x = (t * 0.32) % 1;
    const gm = id === 20 ? greyMap(t) : id > 20 ? 1 : 0; this.greyPlane.visible = gm > 0.01; this.greyPlane.scale.set(1.6, Math.max(0.001, 0.62 * gm), 1);
    const w = id === 17 ? web(t) : id > 17 && id < 20 ? 1 : 0;
    this.webSegs.forEach((m, i) => { const k = clamp01(w * this.webSegs.length * 0.9 - i * 0.9); m.visible = k > 0.01; m.scale.set(Math.max(0.001, m.userData.l * k), 1, 1); });
    this.trucks.visible = id === 36; this.trucks.position.x = id === 36 ? convoy(t) : 0;
    this.medal.rotation.y = id === 39 ? medalTurn(t) : 0.3; this.medal.visible = id === 39;
    this.form.material = this.formMats[id >= 8 && stamped(t) ? 1 : 0]; this.form.visible = id !== 38;
    const pb = id === 38 ? paperBlow(t) : 0; this.paper.visible = id === 38;
    this.paper.position.set(OF[0] + 0.1 + pb * 2.4, 0.975 + Math.sin(pb * Math.PI) * 0.7, OF[2] - 0.75 + pb * 0.8); this.paper.rotation.set(-pb * 1.2, pb * 2.5, pb * 0.8);
    void smooth; void at; void FPS;
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, kk, p.draw);
      a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(p.pitch ?? 0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft); e2.mesh.visible = true; e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
