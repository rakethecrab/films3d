// The "No Tent" world (Walter Bonatti, K2 1954): one three.js scene holding every set, posed per frame from story.ts.
// Look machinery from the house template: tone-map-inverted sky stops, camera-relative key light frozen per shot,
// two-tone materials (shade.ts), lit character cards (cast.ts), fog = horizon colour.
// House rules (STYLE.md 7): every ground broken up, painted mountains, detailed skies, readable props.
import * as THREE from "three";
import { Batch, V, lam, col, flat, box, boxGeo, ground, mat4 } from "./geo";
import { cloudHD, stoneHD, water, roofHD } from "./paint";
import { sandHD } from "./tex";
import { canvasHD, greyRockHD, mountainHD, macroHD, streakHD, moonHD, crateHD } from "./ptex";
import { cobbleHD, facadeHD, plasterHD, brickWallHD, floorV } from "./vtex";
import { k2RockTex, crateK2Tex, rosterTex, tricolourTex, newsTex, plateTex, reportTex, thermoTex, labelTex, tentTex, cloudSeaHD, k2FaceHD, glacierHD, iceHD, snowK2HD, moraineHD,
  buntingTex, k2PhotoTex, kioskTex, walnutHD } from "./btex";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, setLight } from "./cast";
import { FPS, ShotDef, V3, camAt, clamp01, smooth, lerp, shotDef, RG, KR, SM, BC, BE, PZ, PR, CT, ST, TENT, STEP, hRG, hKR, hSM, at, thermo, carryUp, stampAt, sa, W } from "./story";

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** per-shot key light overrides (camera-relative az/el, degrees) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 110, el: 14 }, 9: { az: 80, el: 30 }
};
const hdr = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const tex = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
const INTERIOR = new Set(["press", "court", "study"]);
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
const mountain = (b: Batch, x: number, z: number, rad: number, hgt: number, seed: number, pal = 0, snow = 0, y0 = 0) => {
  const g = new THREE.ConeGeometry(rad, hgt, 28, 6), P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) { const px = P.getX(i), pz = P.getZ(i), a = Math.atan2(pz, px);
    const k = 1 + 0.16 * Math.sin(3 * a + seed) + 0.08 * Math.sin(7 * a + seed * 2.3) + 0.04 * Math.sin(13 * a + seed); P.setX(i, px * k); P.setZ(i, pz * k); }
  g.computeVertexNormals(); g.translate(x, hgt / 2 + y0, z);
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

/** a heightfield mesh over local [x0,x1] x [z0,z1] of origin o, world-tiled UVs */
const terrain = (b: Batch, o: V3, x0: number, x1: number, z0: number, z1: number, step: number, h: (x: number, z: number) => number, m: THREE.Material, tile: number) => {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2);
  const P = g.attributes.position as THREE.BufferAttribute, UV = g.attributes.uv as THREE.BufferAttribute, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (let i = 0; i < P.count; i++) { const lx = P.getX(i) + cx, lz = P.getZ(i) + cz; P.setXYZ(i, o[0] + lx, o[1] + h(lx, lz), o[2] + lz); UV.setXY(i, lx / tile, -lz / tile); }
  g.computeVertexNormals(); void b;
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.layers.set(NOINK); TERRAINS.push(mesh); // snow fields stay off the ink pass: no line grid on the slopes
};
const TERRAINS: THREE.Mesh[] = [];
const rock = (b: Batch, x: number, y: number, z: number, r: number, seed: number, m: THREE.Material, sy = 0.75) =>
  b.add(new THREE.DodecahedronGeometry(r, 1).scale(1.3 + rnd(seed, 1) * 0.4, sy, 1 + rnd(seed, 2) * 0.3).rotateY(rnd(seed, 3) * 6).translate(x, y + r * sy * 0.35, z), m);
/** an ice serac cluster: tilted blue ice towers with snow caps */
const serac = (b: Batch, x: number, y: number, z: number, s: number, seed: number, hf?: (x: number, z: number) => number) => {
  const ice = lam("iceSerac", () => ({ map: iceHD("a") })), cap = col("#f6f9fd"), drift = lam("snowK2", () => ({ map: snowK2HD("a") }));
  const n = 3 + Math.floor(rnd(seed, 1) * 4);
  for (let k = 0; k < n; k++) {
    const h = s * (0.7 + rnd(seed, k + 2) * 1.1), r = s * (0.22 + rnd(seed, k + 9) * 0.18), dx = (rnd(seed, k + 15) - 0.5) * s * 1.2, dz = (rnd(seed, k + 21) - 0.5) * s * 0.9;
    const yb = hf ? hf(x + dx, z + dz) : y, sink = s * 0.6; // buried well into the snow on every side of the slope
    const m = mat4(x + dx, yb, z + dz, rnd(seed, k + 27) * 6, (rnd(seed, k + 33) - 0.5) * 0.12, (rnd(seed, k + 39) - 0.5) * 0.14);
    b.add(new THREE.CylinderGeometry(r * 0.75, r * 1.05, h + sink, 5).translate(0, (h - sink) / 2, 0), ice, m);
    b.add(new THREE.SphereGeometry(r * 0.95, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.45, 1.05).translate(0, h, 0), cap, m);
    b.add(new THREE.SphereGeometry(r * 2.0, 12, 6).scale(1, 0.32, 1).translate(x + dx, yb + r * 0.05, z + dz), drift); // the snow drift banked around its foot
  }
};
/** a glaciated peak: a ridged main cone (arêtes, not a smooth pyramid), side peaks and buttresses sticking out, ice towers on its shoulders */
const massif = (b: Batch, x: number, y0: number, z: number, rad: number, hgt: number, seed: number, detail = true) => {
  const gm = lam("glacier", () => ({ map: tex(glacierHD("a"), 3, 2) })), gm2 = lam("glacier2", () => ({ map: tex(glacierHD("b", "#e6edf6", "#a9c2e2", "#56739f"), 2, 2) }));
  const peak = (px: number, pz: number, r: number, h: number, sd: number, m: THREE.Material, lean = 0) => {
    const g = new THREE.ConeGeometry(r, h, 36, 12), P = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) { const vx = P.getX(i), vz = P.getZ(i), v = P.getY(i) / h + 0.5, a = Math.atan2(vz, vx);
      const ridge = Math.pow(Math.abs(Math.sin(2.5 * a + sd)), 0.6), k = 0.78 + 0.34 * ridge + 0.07 * Math.sin(9 * a + v * 8 + sd) + 0.05 * Math.sin(17 * a + sd * 3) * (1 - v);
      P.setX(i, vx * k + lean * v * r * 0.25); P.setZ(i, vz * k); P.setY(i, P.getY(i) + 0.04 * h * Math.sin(5 * a + sd) * (1 - v) * v); }
    g.computeVertexNormals(); g.translate(px, y0 + h / 2, pz); b.add(g, m);
  };
  peak(x, z, rad, hgt, seed, gm);
  // two high shoulders breaking the pyramid outline
  for (const [a, k] of [[seed * 2.1, 0.72], [seed * 2.1 + 2.4, 0.6]] as const) peak(x + Math.cos(a) * rad * 0.34, z + Math.sin(a) * rad * 0.34 + rad * 0.15, rad * 0.5, hgt * k, seed + a, gm2, Math.cos(a));
  const n = 6;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd(seed, i) * 0.8, d = rad * (0.42 + rnd(seed, i + 7) * 0.3);
    peak(x + Math.cos(a) * d, z + Math.sin(a) * d, rad * (0.3 + rnd(seed, i + 3) * 0.16), hgt * (0.42 + rnd(seed, i + 5) * 0.28), seed + i * 1.7, i % 2 ? gm2 : gm, Math.cos(a)); }
  // buttress ridges running down from the summit like spines
  for (let i = 0; i < 4; i++) { const a = rnd(seed, i + 40) * Math.PI * 2, L = rad * 0.9;
    const g = new THREE.CylinderGeometry(0, rad * 0.09, L, 5).rotateZ(Math.PI / 2).translate(L / 2, 0, 0); // a spine along +x, tip at the summit end
    b.add(g, gm2, mat4(x, y0 + hgt * 0.45, z, -a, 0, -Math.atan2(hgt * 0.5, L)));
  }
  if (detail) for (let i = 0; i < 10; i++) { const a = rnd(seed, i + 60) * Math.PI * 2, v = 0.12 + rnd(seed, i + 61) * 0.3, r = rad * (1 - v) * 0.92;
    serac(b, x + Math.cos(a) * r, y0 + v * hgt - hgt * 0.01, z + Math.sin(a) * r, hgt * 0.035, seed * 10 + i); }
};
/** a ridge tent (prism, ridge along z, door at +z), w wide, h high, d deep */
const ridgeTent = (b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material, ry = 0) => {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  b.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), m, mat4(x, y, z, ry));
};
const plane = (w: number, h: number) => new THREE.PlaneGeometry(w, h);
const texM = (key: string, t: () => THREE.Texture, side: THREE.Side = THREE.FrontSide) => lam(key, () => ({ map: t(), side }));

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
  private thermo = new THREE.Group(); private liquid!: THREE.Mesh;
  private bottles = new THREE.Group(); private rollers: THREE.Mesh[] = []; private papers: THREE.Mesh[] = [];
  private mist: THREE.Mesh[] = [];
  private report!: THREE.Mesh; private reportMats: THREE.Material[] = []; private flag!: THREE.Mesh; private masks = new THREE.Group();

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
    { const P: number[] = []; for (let i = 0; i < 900; i++) { const a = rnd(i, 41) * Math.PI * 2, e = Math.asin(0.04 + rnd(i, 42) * 0.96); P.push(Math.cos(a) * Math.cos(e) * 1000, Math.sin(e) * 1000, Math.sin(a) * Math.cos(e) * 1000); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: "#fff6dc", size: 3.2, sizeAttenuation: false, fog: false, depthWrite: false })); this.stars.frustumCulled = false; }
    for (const m of [this.sunDisc, this.moon, this.stars]) { m.layers.set(NOINK); m.renderOrder = 0; R.add(m); }
    { const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128; const g = cv.getContext("2d")!;
      for (let i = 0; i < 14; i++) { const x = 60 + i * 30, y = 64 + Math.sin(i * 1.7) * 14, gr = g.createRadialGradient(x, y, 0, x, y, 64);
        gr.addColorStop(0, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 512, 128); }
      const mt = new THREE.CanvasTexture(cv);
      for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: mt, transparent: true, depthWrite: false, fog: false, opacity: 0.5 }));
        m.layers.set(NOINK); m.renderOrder = 1; this.mist.push(m); R.add(m); } }
    const b = new Batch();
    this.buildHigh(b); this.buildSlope(b); this.buildRidge(b); this.buildSummit(b); this.buildCamp(b); this.buildBeach(b); this.buildPiazza(b);
    this.buildPress(b); this.buildCourt(b); this.buildStudy(b);
    b.build(R);
    for (const m of TERRAINS) R.add(m);
    this.buildBottles();
    R.add(this.thermo, this.bottles, this.masks);
  }

  // ---------------- shared high-mountain backdrop: sea of clouds + the Karakoram ----------------
  private buildHigh(b: Batch) {
    b.add(ground(-1400, 2800, -1300, 1300, -45, 160), lam("csea", () => ({ map: cloudSeaHD("a", "#f4f6fb", "#d6deee", "#aebcd8") })));
    const ring = (o: V3, n: number, r0: number, r1: number, seed: number) => {
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd(i, seed) * 0.3, r = r0 + rnd(i, seed + 1) * (r1 - r0), rad = 90 + rnd(i, seed + 2) * 110;
        massif(b, o[0] + Math.cos(a) * r, -60, o[2] + Math.sin(a) * r, rad * 1.6, 260 + rnd(i, seed + 3) * 320, i + seed, false); }
    };
    // pull the cones down so their bases sit in the cloud sea
    const tmp = new Batch(); void tmp;
    ring([700, 0, 0], 26, 1150, 1500, 11);
  }
  // ---------------- the K2 upper slope (RG): shoulder, rock band, the tent ledge, the bivouac step ----------------
  private buildSlope(b: Batch) {
    const o = RG, snow = lam("snowK2", () => ({ map: snowK2HD("a") }));
    terrain(b, o, -70, 70, -90, 30, 0.5, hRG, snow, 7);
    const face = lam("k2face", () => ({ map: k2FaceHD("a") })), dark = lam("k2dark", () => ({ map: k2FaceHD("b", "#2B2626", "#3a3232", "#EAF0F7") }));
    // the ice band across the slope (z -9.5 .. -13): seracs and snow-capped ice blocks, a few dark rocks, a gully at x 2..5 the crane rises through
    const iceB = lam("iceSerac", () => ({ map: iceHD("a") }));
    for (let i = 0; i < 46; i++) { const x = -22 + i * 1.0 + rnd(i, 3) * 0.6, z = -10 - rnd(i, 4) * 3.2; if (x > 1.6 && x < 5.4 && rnd(i, 5) < 0.7) continue;
      if (i % 5 === 0) rock(b, o[0] + x, hRG(x, z) - 0.2, o[2] + z, 0.5 + rnd(i, 6) * 0.6, i, dark, 0.8);
      else if (i % 2) serac(b, o[0] + x, hRG(x, z), o[2] + z, 1.0 + rnd(i, 6) * 1.0, i, hRG);
      else rock(b, o[0] + x, hRG(x, z) - 0.25, o[2] + z, 0.7 + rnd(i, 6) * 0.8, i, iceB, 0.8); }
    // ice towers behind and beside the tent ledge so it reads as tucked in
    for (let i = 0; i < 14; i++) { const a = -0.3 - (i / 13) * 2.6, x = TENT[0] + Math.cos(a) * (3.4 + rnd(i, 7)), z = TENT[2] + Math.sin(a) * (2.6 + rnd(i, 8));
      if (i % 2) serac(b, o[0] + x, hRG(x, z) - 0.1, o[2] + z, 0.7 + rnd(i, 9) * 0.7, i + 50, hRG); else rock(b, o[0] + x, hRG(x, z) - 0.15, o[2] + z, 0.5 + rnd(i, 9) * 0.6, i + 50, iceB, 1.0); }
    // crevasses (dark blue slits with snow lips) and big serac fields further up the slope
    for (let i = 0; i < 26; i++) { const x = -38 + rnd(i, 81) * 76, z = -20 - rnd(i, 82) * 60; if (x > 13 && x < 26 && z < -22 && z > -44) continue;
      const w = 2 + rnd(i, 83) * 5, ry = (rnd(i, 84) - 0.5) * 0.4, y = hRG(x, z);
      b.add(new THREE.PlaneGeometry(w, 0.35).rotateX(-Math.PI / 2 + 0.5).rotateY(ry).translate(o[0] + x, y + 0.03, o[2] + z), col("#3e5e92"));
      b.add(new THREE.CapsuleGeometry(0.12, w, 3, 6).rotateZ(Math.PI / 2).rotateY(ry).translate(o[0] + x, y + 0.08, o[2] + z + 0.2), snow); }
    for (let i = 0; i < 30; i++) { const x = -45 + rnd(i, 91) * 90, z = -18 - rnd(i, 92) * 70; if ((x > 12 && x < 27 && z < -22 && z > -44) || Math.hypot(x - TENT[0], z - TENT[2]) < 5) continue;
      serac(b, o[0] + x, hRG(x, z), o[2] + z, 1.2 + rnd(i, 93) * 2.2, 300 + i, hRG); }
    // scattered stones and spindrift humps across the slope (keep the shoulder and the step clear)
    for (let i = 0; i < 160; i++) { const x = -40 + rnd(i, 21) * 80, z = -80 + rnd(i, 22) * 86;
      if (Math.hypot(x, z) < 6.5 || Math.hypot(x - STEP[0], z - STEP[2]) < 2.6 || Math.hypot(x - TENT[0], z - TENT[2]) < 3.2 || (x > 14 && x < 24 && z < -24 && z > -42)) continue;
      if (i % 3) rock(b, o[0] + x, hRG(x, z) - 0.05, o[2] + z, 0.12 + rnd(i, 23) * 0.45, i + 90, i % 4 ? iceB : dark, 0.6);
      else b.add(new THREE.SphereGeometry(0.5 + rnd(i, 24) * 0.8, 10, 6).scale(1.6, 0.28, 1).translate(o[0] + x, hRG(x, z), o[2] + z), snow); }
    // shot 14: bamboo wands with red flags and a fixed rope along the zig-zag, a small depot
    { let prev: THREE.Vector3 | null = null;
      for (let k = 0; k <= 16; k++) { const u = k / 16, v = (u * 3) % 1, x = 18 + 3.2 * (1 - 4 * Math.abs(v - 0.5)) - 1.6 + 0.6, z = -26 - 14 * u, y = hRG(x, z);
        b.add(cyl(0.012, 0.012, 1.2).translate(o[0] + x, y + 0.6, o[2] + z), col("#c9a060")); b.add(plane(0.22, 0.14).translate(o[0] + x + 0.11, y + 1.1, o[2] + z), lam("wandF", () => ({ color: "#D7263D", side: THREE.DoubleSide })));
        const p = V(o[0] + x, y + 0.75, o[2] + z); if (prev) { const d = p.distanceTo(prev), g = cyl(0.008, 0.008, d, 4).translate(0, d / 2, 0); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), p.clone().sub(prev).normalize());
          b.add(g, col("#C9A66B"), new THREE.Matrix4().compose(prev, q, V(1, 1, 1))); } prev = p; }
      const [dx, dz] = [21.5, -31]; b.add(box(o[0] + dx, hRG(dx, dz) + 0.2, o[2] + dz, 0.8, 0.4, 0.5), lam("crateK2", () => ({ map: crateK2Tex() })));
      b.add(new THREE.CapsuleGeometry(0.2, 0.3, 4, 8).translate(o[0] + dx + 0.6, hRG(dx, dz) + 0.32, o[2] + dz + 0.2), col("#2E5AAC")); }
    // around the bivouac step: the ice axe planted in the snow, a rope coil, ice chunks, seracs behind
    { const [sx, sy, sz] = STEP;
      b.add(cyl(0.018, 0.018, 0.7).rotateZ(0.15).translate(o[0] + sx - 0.95, sy + 0.3, o[2] + sz - 0.35), col("#A0703C"));
      b.add(box(o[0] + sx - 0.9, sy + 0.66, o[2] + sz - 0.35, 0.34, 0.04, 0.05), col("#8A939B"));
      b.add(new THREE.TorusGeometry(0.18, 0.04, 6, 16).rotateX(Math.PI / 2).translate(o[0] + sx - 0.55, sy + 0.04, o[2] + sz - 0.4), col("#C9A66B"));
      for (let k = 0; k < 6; k++) b.add(new THREE.DodecahedronGeometry(0.06 + rnd(k, 141) * 0.06).translate(o[0] + sx - 1.2 + rnd(k, 142) * 2.4, sy + 0.04, o[2] + sz - 0.1 + rnd(k, 143) * 0.45), lam("iceSerac", () => ({ map: iceHD("a") })));
      for (const [dx, dz, ss] of [[-2.6, -3.0, 1.3], [-1.0, -3.8, 1.6], [3.8, -3.6, 1.4], [-3.6, -1.0, 1.1], [-4.6, -4.4, 1.8]] as const) serac(b, o[0] + sx + dx, hRG(sx + dx, sz + dz) - 0.1, o[2] + sz + dz, ss, 900 + Math.round(dx * 10), hRG); }
    // the summit pyramid above, and the ice cliff edge below the shoulder (foreground for the high shots)
    massif(b, o[0] + 10, 28, o[2] - 240, 150, 200, 4.2);
    // the bivouac step: an ice block whose top is the step and whose front is the drop
    const ice = lam("iceBlk", () => ({ map: snowK2HD("ice", "#dce8f4", "#a8c2e2") }));
    b.add(boxGeo(V(o[0] + STEP[0] - 1.5, STEP[1] - 1.6, o[2] + STEP[2] - 0.6), V(o[0] + STEP[0] + 1.5, STEP[1], o[2] + STEP[2] + 0.46), 1.5), ice);
    for (let i = 0; i < 7; i++) b.add(new THREE.ConeGeometry(0.05, 0.22 + rnd(i, 31) * 0.2, 5).rotateX(Math.PI).translate(o[0] + STEP[0] - 1.3 + i * 0.42, STEP[1] - 0.12 - rnd(i, 31) * 0.1, o[2] + STEP[2] + 0.47), col("#d8ecfa"));
    // the tent on its ledge: canvas walls, a glowing interior, the masks hanging from the ridge pole, the pennant
    const [tx, ty, tz] = [o[0] + TENT[0], TENT[1], o[2] + TENT[2]], tw = 1.8, th = 1.35, td = 2.2;
    const canvas = lam("tentY", () => ({ map: tentTex(), side: THREE.DoubleSide })), warm = flat("tentGlow", () => ({ color: new THREE.Color(2.6, 1.55, 0.6), toneMapped: true, side: THREE.DoubleSide }));
    for (const s of [-1, 1]) { // the two roof slopes
      const g = new THREE.PlaneGeometry(Math.hypot(tw / 2, th), td).rotateX(-Math.PI / 2).rotateZ(-s * Math.atan2(th, tw / 2));
      g.translate(tx + s * tw / 4, ty + th / 2, tz); b.add(g, canvas);
      const gi = g.clone(); gi.translate(-s * 0.03, -0.02, 0); b.add(gi, warm);
    }
    const back = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-tw / 2, 0), new THREE.Vector2(tw / 2, 0), new THREE.Vector2(0, th)]));
    b.add(back.clone().translate(tx, ty, tz - td / 2), canvas); b.add(back.clone().translate(tx, ty, tz - td / 2 + 0.03), warm);
    b.add(ground(tx - tw / 2, tx + tw / 2, tz - td / 2, tz + td / 2, ty + 0.015, 1), warm);
    for (const s of [-1, 1]) { // the door flaps tied back
      const f = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(s * 0.5, 0), new THREE.Vector2(0, th)]));
      b.add(f.translate(tx + s * tw / 2 - s * 0.08, ty, tz + td / 2 + 0.05), canvas, mat4(0, 0, 0)); }
    b.add(cyl(0.025, 0.025, th + 0.35).translate(tx, ty + (th + 0.35) / 2, tz + td / 2 + 0.02), col("#6a4a2a"));
    b.add(cyl(0.02, 0.02, td + 0.2).rotateX(Math.PI / 2).translate(tx, ty + th - 0.02, tz), col("#6a4a2a"));
    b.add(plane(0.32, 0.2).translate(tx + 0.18, ty + th + 0.24, tz + td / 2 + 0.03), texM("tric", tricolourTex, THREE.DoubleSide));
    for (const s of [-1, 1]) b.add(cyl(0.01, 0.01, 1.4).rotateZ(s * 1.0).translate(tx + s * (tw / 2 + 0.3), ty + 0.4, tz + td / 2 - 0.1), col("#c9a66b")); // guy lines
    // a rucksack and a coil of rope by the door, footprints of the summit pair
    b.add(new THREE.CapsuleGeometry(0.16, 0.22, 4, 8).translate(tx + 1.25, ty + 0.27, tz + 0.9), col("#2E5AAC"));
    b.add(new THREE.TorusGeometry(0.2, 0.04, 6, 18).rotateX(Math.PI / 2).translate(tx - 1.2, ty + 0.05, tz + 1.1), col("#C9A66B"));
    // the warm pool of light on the snow in front of the door
    const pool = document.createElement("canvas"); pool.width = pool.height = 256; { const g = pool.getContext("2d")!, gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
      gr.addColorStop(0, "rgba(255,190,110,0.75)"); gr.addColorStop(0.6, "rgba(255,170,90,0.3)"); gr.addColorStop(1, "rgba(255,170,90,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pool), transparent: true, depthWrite: false }));
    pm.position.set(tx, ty + 0.03, tz + td / 2 + 0.9); pm.layers.set(NOINK); this.root.add(pm);
    // the masks: 1950s rubber oxygen masks (black face cup, grey rim, brass valve, head-strap loop, ribbed grey hose with a brass coupling),
    // hung by their straps from the ridge pole just inside the open door, dark against the glowing canvas
    const blk = new THREE.MeshLambertMaterial({ color: "#1e1e1e" }), rim = new THREE.MeshLambertMaterial({ color: "#7a7a7a" }), hose = new THREE.MeshLambertMaterial({ color: "#9a9a9a" }),
      brass = new THREE.MeshLambertMaterial({ color: "#C9A043" }), strapM = new THREE.MeshLambertMaterial({ color: "#2a2a2a" });
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(tx + s * 0.17, ty + th - 0.08, tz + td / 2 - 0.3); g.scale.setScalar(1.45);
      // the head strap: an elastic loop hanging from the pole down to the cup
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 24).scale(1, 1.5, 1), strapM); loop.position.set(0, -0.12, -0.02); g.add(loop);
      // the face cup: a deep rounded cone pointing at the camera (nose + mouth), with a grey sealing rim
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.85, 1.1, 1.2).rotateX(Math.PI / 2), blk); cup.position.set(0, -0.27, 0); g.add(cup);
      const seal = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.012, 8, 24).scale(0.88, 1.12, 1), rim); seal.position.set(0, -0.27, 0); g.add(seal);
      // the brass inlet valve on the front and the coupling to the hose
      const valve = new THREE.Mesh(cyl(0.025, 0.025, 0.03, 16).rotateX(Math.PI / 2), brass); valve.position.set(0, -0.29, 0.1); g.add(valve);
      const bolt = new THREE.Mesh(cyl(0.01, 0.01, 0.012, 10).rotateX(Math.PI / 2), blk); bolt.position.set(0, -0.29, 0.118); g.add(bolt);
      const path = new THREE.CatmullRomCurve3([V(0, -0.32, 0.1), V(s * 0.02, -0.42, 0.11), V(s * 0.06, -0.56, 0.06), V(s * 0.03, -0.7, 0.03), V(s * 0.06, -0.82, 0.02)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 24, 0.017, 8), hose));
      for (let k = 1; k < 14; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0045, 5, 12), blk); const q = path.getPoint(k / 14), tg = path.getTangent(k / 14);
        ring.position.copy(q); ring.quaternion.setFromUnitVectors(V(0, 0, 1), tg); g.add(ring); }
      const coup = new THREE.Mesh(cyl(0.022, 0.022, 0.05, 12), brass); coup.position.copy(path.getPoint(1)); coup.position.y -= 0.02; g.add(coup);
      g.userData.s = s; this.masks.add(g);
    }
    // the giant thermometer (shot 5)
    const [mx, mz] = [1.6, 0.6], my = hRG(mx, mz) + 0.12;
    const face2 = new THREE.Mesh(plane(0.26, 1.04), new THREE.MeshLambertMaterial({ map: thermoTex() })); face2.position.set(o[0] + mx, my + 0.55, o[2] + mz); this.thermo.add(face2);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.14, 0.04), new THREE.MeshLambertMaterial({ color: "#8a939b" })); frame.position.set(o[0] + mx, my + 0.55, o[2] + mz - 0.025); this.thermo.add(frame);
    const tube = new THREE.Mesh(cyl(0.028, 0.028, 0.92, 12), new THREE.MeshLambertMaterial({ color: "#eaf4ff", transparent: true, opacity: 0.55 })); tube.position.set(o[0] + mx - 0.01, my + 0.56, o[2] + mz + 0.035); this.thermo.add(tube);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), new THREE.MeshLambertMaterial({ color: "#d42f2f" })); bulb.position.set(o[0] + mx - 0.01, my + 0.07, o[2] + mz + 0.035); this.thermo.add(bulb);
    this.liquid = new THREE.Mesh(cyl(0.017, 0.017, 1, 10).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: "#d42f2f" })); this.liquid.position.set(o[0] + mx - 0.01, my + 0.08, o[2] + mz + 0.035); this.thermo.add(this.liquid);
    const stake = new THREE.Mesh(cyl(0.025, 0.025, 0.4), new THREE.MeshLambertMaterial({ color: "#5a4030" })); stake.position.set(o[0] + mx, my - 0.1, o[2] + mz - 0.05); this.thermo.add(stake);
  }
  // ---------------- the knife-edge ridge (KR), with the painted altitude rock and the 8,100 m flag ----------------
  private buildRidge(b: Batch) {
    const o = KR, snow = lam("snowK2", () => ({ map: snowK2HD("a") })), dark = lam("k2dark", () => ({ map: k2FaceHD("b", "#2B2626", "#3a3232", "#EAF0F7") }));
    terrain(b, o, -40, 90, -30, 30, 0.25, hKR, snow, 7);
    for (let i = 0; i < 70; i++) { const x = -35 + rnd(i, 61) * 120, s = i % 2 ? 1 : -1, z = s * (1.6 + rnd(i, 62) * 14);
      rock(b, o[0] + x, hKR(x, z) - 0.15, o[2] + z, 0.3 + rnd(i, 63) * 1.1, i + 200, dark, 0.7); }
    // the painted boulder "K2 . 8,100 m" just below the crest, facing the opening shot
    const [rx, rz] = [3.6, 1.35], ry = hKR(rx, rz);
    rock(b, o[0] + rx, ry - 0.45, o[2] + rz - 0.1, 0.75, 7, dark, 0.95);
    b.add(plane(1.1, 0.55).rotateY(1.05).translate(o[0] + rx + 0.42, ry + 0.25, o[2] + rz + 0.36), texM("k2rock", k2RockTex));
    // a bamboo wand flag "8,100 m"
    const [fx, fz] = [7.6, -0.35], fy = hKR(fx, fz);
    b.add(cyl(0.02, 0.02, 1.8).translate(o[0] + fx, fy + 0.9, o[2] + fz), col("#c9a060"));
    b.add(plane(0.6, 0.24).translate(o[0] + fx + 0.31, fy + 1.62, o[2] + fz), texM("lbl8100", () => labelTex("8,100 m", "#D7263D", "#ffffff", 512, 192, 110), THREE.DoubleSide));
    for (let i = 0; i < 9; i++) b.add(cyl(0.012, 0.012, 1.1).translate(o[0] - 6 + i * 4.5, hKR(-6 + i * 4.5, 0) + 0.5, o[2] + 0.2), col(i % 2 ? "#D7263D" : "#c9a060")); // fixed-line wands
  }
  // ---------------- the summit dome (SM) ----------------
  private buildSummit(b: Batch) {
    const o = SM, snow = lam("snowK2", () => ({ map: snowK2HD("a") })), ochre = lam("k2face", () => ({ map: k2FaceHD("a") }));
    terrain(b, o, -40, 40, -40, 40, 0.5, (x, z) => Math.max(-40, hSM(x, z)), snow, 7);
    for (let i = 0; i < 40; i++) { const a = rnd(i, 71) * 6.28, r = 9 + rnd(i, 72) * 18, x = Math.cos(a) * r, z = Math.sin(a) * r; rock(b, o[0] + x, hSM(x, z) - 0.3, o[2] + z, 0.5 + rnd(i, 73) * 1.2, i + 300, ochre, 0.9); }
    // the flags on an ice axe, and the marker sign
    b.add(cyl(0.02, 0.02, 1.1).translate(o[0] + 0.05, 0.4, o[2] - 0.55), col("#A0703C"));
    b.add(plane(0.5, 0.33).translate(o[0] + 0.3, 0.8, o[2] - 0.55), texM("tric", tricolourTex, THREE.DoubleSide));
    b.add(plane(0.9, 0.3).translate(o[0] - 1.2, 0.35 + hSM(-1.2, -0.9), o[2] - 0.9), texM("lblK2", () => labelTex("K2 · 8,611 m", "#f6ecd2", "#1c1612", 768, 192, 100)));
    b.add(cyl(0.03, 0.03, 0.6).translate(o[0] - 1.2, hSM(-1.2, -0.9) + 0.1, o[2] - 0.92), col("#6a4a2a"));
  }
  // ---------------- base camp on the Baltoro glacier (BC), K2 at -z ----------------
  private buildCamp(b: Batch) {
    const o = BC, bc = (x: number, z: number) => [o[0] + x, o[2] + z] as const;
    b.add(ground(o[0] - 160, o[0] + 160, o[2] - 260, o[2] + 120, 0, 5), lam("moraine", () => ({ map: moraineHD() })));
    macro(b, o[0], o[2] - 40, "#5a5048", 160);
    clutter(b, o[0], o[2], 26, 520, 7, "#8a8076", "#d8dde6", 3.5, [[0, 0, 4.6], [6.2, 0.9, 1.4]]);
    // K2: a huge dark pyramid at the head of the glacier, Broad Peak and friends either side
    massif(b, o[0] - 40, 0, o[2] - 1100, 330, 760, 1.3);
    for (const [x, z, r, h, s] of [[-520, -900, 260, 420, 3], [420, -950, 300, 520, 5], [-300, -500, 160, 240, 8], [330, -480, 170, 260, 9], [-700, -300, 200, 300, 12], [700, -320, 220, 330, 14]] as const) massif(b, o[0] + x, 0, o[2] + z, r, h, s);
    // the glacier tongue running down to camp: ice hummocks and seracs between the moraine ridges
    for (let i = 0; i < 40; i++) { const x = -60 + rnd(i, 101) * 120, z = -40 - rnd(i, 102) * 300; serac(b, o[0] + x, 0, o[2] + z, 2 + rnd(i, 103) * 5, 500 + i); }
    // tents: khaki and orange ridge tents in rows, guy lines, crates
    const khaki = lam("tentK", () => ({ map: canvasHD("tentK", "#b8a27a"), side: THREE.DoubleSide })), orange = lam("tentO", () => ({ map: canvasHD("tentO", "#e0782a"), side: THREE.DoubleSide }));
    const T: [number, number, number][] = [[-5.5, 10, 0.1], [5, 9, -0.2], [-6.5, 4.5, 0.3], [9.8, 5.5, -0.1], [-7, -2, 0.0], [9.5, -1.5, 0.2], [-3, -6.5, 0.1], [2.5, -7, -0.15], [7, -7.5, 0.3], [-9, -8, 0], [11, 12, 0.4], [-10.5, 13, -0.3], [0.5, -12, 0.2], [-4, 17, 0.1], [4.5, 18, -0.2]];
    T.forEach(([x, z, ry], i) => ridgeTent(b, ...[bc(x, z)[0], 0, bc(x, z)[1]] as [number, number, number], 2.0, 1.4, 2.6, i % 3 ? khaki : orange, ry));
    const crate = lam("crateK2", () => ({ map: crateK2Tex() })), plain = lam("crate", () => ({ map: crateHD() }));
    for (const [x, z, n] of [[-2.8, 7, 3], [3.4, 6, 2], [-4.6, 1.6, 2], [4.6, -3.4, 3], [-1.8, -3.6, 2], [8.2, 2.4, 2], [3.6, -0.45, 1]] as const) for (let k = 0; k < n; k++) {
      const [cx, cz] = bc(x + (k % 2) * 0.05, z); b.add(box(cx, 0.21 + k * 0.42, cz, 0.84, 0.42, 0.52), k % 2 ? plain : crate); }
    // the roster board leaning on the crate beside the youngest
    b.add(plane(0.5, 0.62).rotateX(-0.18).translate(...[bc(3.42, -0.2)[0], 0.72, bc(3.42, -0.2)[1]] as [number, number, number]), texM("roster", rosterTex));
    // the flagpole with the tricolour (waves in update)
    b.add(cyl(0.04, 0.05, 6).translate(bc(-1.2, -9)[0], 3, bc(-1.2, -9)[1]), col("#d8d2c4"));
    this.flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0, 12, 1), new THREE.MeshLambertMaterial({ map: tricolourTex(), side: THREE.DoubleSide }));
    this.flag.position.set(bc(-1.2, -9)[0] + 0.76, 5.4, bc(-1.2, -9)[1]); this.root.add(this.flag);
    // ice-axe racks, barrels, a stove smoke-pipe, prayer-flag style bunting between two tents
    for (const [x, z] of [[1.6, 2.6], [-1.4, 11.5], [5.2, 1.6]] as const) for (let k = 0; k < 3; k++) b.add(cyl(0.015, 0.015, 0.8).rotateZ(0.12 * (k - 1)).translate(bc(x + k * 0.12, z)[0], 0.4, bc(x, z)[1]), col("#A0703C"));
    for (const [x, z] of [[-3.6, 3.2], [2.2, 10.2], [7.6, -2.2], [-6, -3.5], [-6.6, -3.1], [-6.3, -3.9]] as const) barrel(b, bc(x, z)[0], bc(x, z)[1], "#6a7a5a");
    // more tents further out, and the big mess tent
    const T2: [number, number, number][] = [[-13, 2, 0.2], [14, 0, -0.3], [-14, 8, 0.1], [15, 7, 0.2], [-12, -12, -0.2], [12, -12, 0.3], [-17, -4, 0.4], [17, -5, -0.2], [-8, 21, 0], [8, 23, 0.2], [-15, 17, 0.3], [16, 16, -0.1], [-5, -16, 0.2], [6, -17, -0.3]];
    T2.forEach(([x, z, ry], i) => ridgeTent(b, bc(x, z)[0], 0, bc(x, z)[1], 2.0, 1.4, 2.6, i % 3 === 1 ? orange : khaki, ry));
    ridgeTent(b, bc(-1, -10.5)[0], 0, bc(-1, -10.5)[1], 4.2, 2.5, 5.5, khaki, Math.PI / 2);
    // porters' loads: burlap sacks tied with rope, in piles
    const sack = lam("sack", () => ({ map: canvasHD("sack", "#a8895a") }));
    for (const [x, z, n] of [[-3.5, -2.6, 5], [5.3, -1.6, 4], [-2.2, 4.2, 4], [3.0, 12.5, 6], [-8.5, 6.5, 5], [1.0, -4.6, 3]] as const) for (let k = 0; k < n; k++) {
      const [cx, cz] = bc(x + (k % 3) * 0.55 - 0.5, z + Math.floor(k / 3) * 0.5); b.add(new THREE.CapsuleGeometry(0.2, 0.32, 4, 8).rotateZ(Math.PI / 2).rotateY(rnd(k, 3) * 0.6).translate(cx, 0.2 + (k > 2 ? 0.3 : 0), cz), sack); }
    for (const [x, z, n] of [[0.6, -2.8, 2], [6.9, -3.2, 3], [-5.2, -5.4, 2], [10.5, 3.6, 2], [-11, 0, 3]] as const) for (let k = 0; k < n; k++) {
      const [cx, cz] = bc(x, z); b.add(box(cx, 0.21 + k * 0.42, cz, 0.84, 0.42, 0.52), k % 2 ? plain : crate); }
    // rope coils, a cooking fire ring with a pot, big moraine boulders
    for (const [x, z] of [[1.5, -2.2], [-4.8, 0.8], [8.8, 1.2]] as const) b.add(new THREE.TorusGeometry(0.22, 0.05, 6, 18).rotateX(Math.PI / 2).translate(bc(x, z)[0], 0.05, bc(x, z)[1]), col("#C9A66B"));
    { const [cx, cz] = bc(-4.2, -7.8); for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28; b.add(new THREE.DodecahedronGeometry(0.13).translate(cx + Math.cos(a) * 0.4, 0.08, cz + Math.sin(a) * 0.4), col("#6e6a66")); }
      b.add(cyl(0.2, 0.17, 0.26, 14).translate(cx, 0.3, cz), col("#3a3c40")); b.add(new THREE.TorusGeometry(0.2, 0.02, 4, 16).rotateX(Math.PI / 2).translate(cx, 0.44, cz), col("#2a2c30")); }
    const boulder = lam("greyRock", () => ({ map: greyRockHD() }));
    for (let i = 0; i < 60; i++) { const x = -45 + rnd(i, 111) * 90, z = -40 + rnd(i, 112) * 70; if (Math.abs(x) < 12 && z > -14 && z < 20) continue; rock(b, bc(x, z)[0], 0, bc(x, z)[1], 0.4 + rnd(i, 113) * 1.4, 700 + i, boulder, 0.7); }
    for (let i = 0; i < 25; i++) { const x = -11 + rnd(i, 121) * 22, z = -12 + rnd(i, 122) * 30; if (Math.hypot(x, z) < 5 || Math.hypot(x - 6.2, z - 0.9) < 1.8 || (Math.abs(x) < 3 && z > 2)) continue; rock(b, bc(x, z)[0], 0, bc(x, z)[1], 0.15 + rnd(i, 123) * 0.35, 800 + i, boulder, 0.7); }
    // bunting lines between bamboo poles
    for (const [x, z, ry] of [[-6, -4.5, 0.2], [6.5, -5, -0.3], [0, 14, 0]] as const) { for (const sx of [-1, 1]) b.add(cyl(0.03, 0.03, 2.6).translate(bc(x + sx * 2.4 * Math.cos(ry), z)[0], 1.3, bc(x, z - sx * 2.4 * Math.sin(ry))[1]), col("#c9a060"));
      b.add(plane(4.8, 0.4).rotateY(ry).translate(bc(x, z)[0], 2.3, bc(x, z)[1]), texM("bunting", buntingTex, THREE.DoubleSide)); }
    b.add(plane(9, 0.6).translate(bc(0, 4.8)[0] - 1, 2.0, bc(0, 4.8)[1] - 13), texM("bunting", buntingTex, THREE.DoubleSide));
  }
  // ---------------- the sunny beach (BE) for the split screen ----------------
  private buildBeach(b: Batch) {
    const o = BE;
    b.add(ground(o[0] - 60, o[0] + 60, o[2] - 8, o[2] + 40, 0, 4), lam("sand", () => ({ map: sandHD() })));
    b.add(ground(o[0] - 600, o[0] + 600, o[2] - 600, o[2] - 7.6, -0.05, 9), lam("sea", () => ({ map: water(), color: "#7fc8e8" })));
    for (let i = 0; i < 6; i++) b.add(box(o[0] - 30 + i * 12, 0.02, o[2] - 7.4, 9, 0.04, 0.18), col("#ffffff")); // surf line
    // a deckchair under him, a striped umbrella, a bucket and spade, the "0 m" sign
    const st = lam("stripeB", () => ({ map: stripeTex("b", "#2E5AAC", "#ffffff") }));
    b.add(boxGeo(V(o[0] + 0.05, 0.38, o[2] - 0.2), V(o[0] + 0.65, 0.42, o[2] + 0.3), 0, true), st);
    b.add(box(o[0] + 0.35, 0.62, o[2] - 0.26, 0.6, 0.5, 0.04), st);
    for (const [x, z] of [[0.08, -0.18], [0.62, -0.18], [0.08, 0.28], [0.62, 0.28]] as const) b.add(cyl(0.015, 0.015, 0.4).translate(o[0] + x, 0.2, o[2] + z), col("#c9a060"));
    b.add(cyl(0.025, 0.025, 2.4).translate(o[0] + 1.3, 1.2, o[2] - 0.8), col("#f4f1ea"));
    b.add(new THREE.ConeGeometry(1.3, 0.55, 12, 1, true).translate(o[0] + 1.3, 2.4, o[2] - 0.8), lam("umb", () => ({ map: stripeTex("u", "#E85A4A", "#ffffff"), side: THREE.DoubleSide })));
    b.add(cyl(0.12, 0.09, 0.2).translate(o[0] - 0.6, 0.1, o[2] + 0.6), col("#FFD23F"));
    b.add(cyl(0.025, 0.025, 1.2).translate(o[0] - 1.1, 0.6, o[2] - 0.4), col("#8a6a4a"));
    b.add(plane(0.55, 0.3).translate(o[0] - 1.1, 1.1, o[2] - 0.38), texM("lbl0m", () => labelTex("0 m", "#ffffff", "#1c1612", 512, 256, 150)));
    for (let i = 0; i < 6; i++) bush(b, o[0] - 8 + i * 3.2, o[2] + 6 + (i % 2), 0.4, "#5a9a4a");
    for (let i = 0; i < 40; i++) b.add(new THREE.SphereGeometry(0.04 + rnd(i, 81) * 0.05, 6, 4).scale(1.4, 0.5, 1).translate(o[0] - 6 + rnd(i, 82) * 12, 0.01, o[2] - 5 + rnd(i, 83) * 8), col(i % 3 ? "#f4e4c4" : "#e8a0a0")); // shells
  }
  // ---------------- the Italian piazza (PZ): stage at (0,0,-8), kiosk at (6.7,0,-3) ----------------
  private buildPiazza(b: Batch) {
    const o = PZ;
    b.add(ground(o[0] - 40, o[0] + 40, o[2] - 30, o[2] + 20, 0, 2.2), lam("cobP", () => ({ map: cobbleHD("piazza", "#b8a68e", "#7a6a5a", "#e0d4bc") })));
    macro(b, o[0], o[2], "#5a5244", 60);
    const C = [["#d98e5a", "#3a6a5a"], ["#e2b98c", "#6a4a3a"], ["#c8704a", "#4a5a7a"], ["#e6c08a", "#7a3a32"], ["#d4a070", "#3a5a4a"]];
    for (let k = 0; k < 12; k++) { const x = o[0] - 33 + k * 6, h = 10 + (k * 5) % 4, ci = k % 5;
      b.add(box(x, h / 2, o[2] - 13, 6, h, 0.6, 0), lam(`facP${ci}`, () => ({ map: facadeHD(`p${ci}`, C[ci][0], C[ci][1], 0) })));
      b.add(new THREE.CylinderGeometry(0.0, 1, 1, 4, 1).scale(4.2, 1.6, 1.1).rotateY(Math.PI / 4).translate(x, h + 1.1, o[2] - 13), lam("roofP", () => ({ map: roofHD("#b4583a") }))); }
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const z = o[2] - 10 + k * 6, ci = (k + 2) % 5;
      b.add(box(o[0] + s * 14, 5.5, z, 0.6, 11, 6, 0), lam(`facP${ci}`, () => ({ map: facadeHD(`p${ci}`, C[ci][0], C[ci][1], 0) }))); }
    // cypress trees, lamp posts, a fountain
    for (const [x, z] of [[-11, -10], [11, -10], [-11, 4], [11.5, 6]] as const) { b.add(new THREE.ConeGeometry(0.7, 5.5, 10).translate(o[0] + x, 3.2, o[2] + z), col("#2f4a2a")); b.add(cyl(0.12, 0.14, 0.6).translate(o[0] + x, 0.3, o[2] + z), col("#5a3a22")); }
    for (const [x, z] of [[-4.5, -5], [4, -5.5], [-6, 2]] as const) { b.add(cyl(0.05, 0.07, 3.6).translate(o[0] + x, 1.8, o[2] + z), col("#26282c")); b.add(box(o[0] + x, 3.7, o[2] + z, 0.3, 0.4, 0.3), col("#f2e2b8")); }
    b.add(cyl(1.6, 1.7, 0.5, 24).translate(o[0] - 7, 0.25, o[2] - 3), lam("fount", () => ({ map: stoneHD("fount") })));
    b.add(cyl(0.25, 0.3, 1.4, 12).translate(o[0] - 7, 0.9, o[2] - 3), lam("fount", () => ({ map: stoneHD("fount") })));
    // the stage with bunting, a microphone and the tricolour
    b.add(box(o[0], 0.5, o[2] - 8.2, 6.4, 1.0, 2.6), lam("stage", () => ({ map: tex(canvasHD("stageW", "#8a5a3a"), 3, 1) })));
    b.add(box(o[0], 0.75, o[2] - 6.88, 6.4, 0.5, 0.04), lam("tricS", () => ({ map: tricolourTex() })));
    b.add(cyl(0.015, 0.02, 1.4).translate(o[0], 1.7, o[2] - 7.6), col("#26282c")); b.add(new THREE.SphereGeometry(0.06, 10, 8).translate(o[0], 2.42, o[2] - 7.6), col("#3a3a3a"));
    for (const s of [-1, 1]) b.add(cyl(0.05, 0.05, 4).translate(o[0] + s * 3.3, 2, o[2] - 7.0), col("#6a4a2a"));
    b.add(plane(6.6, 0.5).translate(o[0], 3.7, o[2] - 7.0), texM("bunting", buntingTex, THREE.DoubleSide));
    for (let k = 0; k < 3; k++) b.add(plane(8, 0.5).rotateY(0.1 * (k - 1)).translate(o[0], 5.5 + k * 0.6, o[2] - 2 - k * 4), texM("bunting", buntingTex, THREE.DoubleSide));
    // the green newspaper kiosk: counter front at z -2.3, back at -3.6
    const kg = col("#2F5D50");
    b.add(box(o[0] + 6.7, 0.5, o[2] - 2.45, 2.2, 1.0, 0.3), kg);
    b.add(box(o[0] + 6.7, 1.3, o[2] - 3.5, 2.2, 2.6, 0.2), kg);
    for (const s of [-1, 1]) b.add(box(o[0] + 6.7 + s * 1.05, 1.3, o[2] - 2.95, 0.12, 2.6, 1.2), kg);
    b.add(boxGeo(V(o[0] + 5.45, 2.6, o[2] - 3.7), V(o[0] + 7.95, 2.78, o[2] - 1.9), 0, true), col("#25483e"));
    b.add(plane(2.2, 0.5).translate(o[0] + 6.7, 2.36, o[2] - 2.39), texM("kiosk", kioskTex));
    for (let k = 0; k < 4; k++) b.add(plane(0.34, 0.45).translate(o[0] + 5.85 + k * 0.56, 1.75, o[2] - 3.38), texM("news", newsTex));
    for (let k = 0; k < 3; k++) b.add(box(o[0] + 6.1 + k * 0.6, 1.05 + k * 0.012, o[2] - 2.45, 0.4, 0.08, 0.3), col("#efe8d6")); // paper stacks on the counter
    // market stalls with striped awnings, crates of fruit, veg and flowers
    const VEG = ["#c0392b", "#e08a2a", "#6FA34A", "#d9c04a", "#8a3a6a", "#e86a8a"];
    for (const [x, z, k] of [[-1.9, -5.4, 0], [2.2, -5.2, 2], [-5.2, -5.6, 1], [-8.4, -4.8, 0], [-5.6, 2.4, 2], [10.4, -4.6, 1]] as const) {
      table(b, o[0] + x, o[2] + z, 2.2, 0.9, 0.85, col("#9a7a52"), col("#6a4a30"));
      for (const sx of [-1, 1]) b.add(box(o[0] + x + sx * 1.05, 1.2, o[2] + z - 0.4, 0.06, 2.4, 0.06), col("#5a3a22"));
      b.add(boxGeo(V(o[0] + x - 1.25, 2.3, o[2] + z - 0.75), V(o[0] + x + 1.25, 2.42, o[2] + z + 0.75), 0, true), lam(`awP${k}`, () => ({ map: stripeTex("p" + k, ["#3a6a9a", "#A23B32", "#3a7a4a"][k], "#f2ead8") })));
      for (let c = 0; c < 4; c++) { const cx = o[0] + x - 0.75 + c * 0.5; b.add(box(cx, 0.95, o[2] + z, 0.42, 0.18, 0.5), col("#b48a52"));
        for (let v = 0; v < 6; v++) b.add(new THREE.IcosahedronGeometry(0.07, 1).translate(cx - 0.12 + (v % 3) * 0.12, 1.08, o[2] + z - 0.1 + Math.floor(v / 3) * 0.2), col(VEG[(c + k + v) % 6])); }
      for (let c = 0; c < 3; c++) b.add(box(o[0] + x - 0.8 + c * 0.7, 0.2, o[2] + z + 0.75, 0.5, 0.4, 0.4), lam("crate", () => ({ map: crateHD() }))); }
    // the back facade comes alive: ground-floor shop awnings and signs, window boxes, laundry lines across the street
    for (let k = 0; k < 8; k++) { const x = o[0] - 10.5 + k * 3, c = ["#A23B32", "#2E5AAC", "#3a7a4a", "#C9A227"][k % 4];
      b.add(boxGeo(V(x - 1.1, 2.9, o[2] - 12.7), V(x + 1.1, 3.0, o[2] - 11.9), 0, true), lam(`awF${k % 4}`, () => ({ map: stripeTex("f" + (k % 4), c, "#f2ead8") })));
      b.add(box(x, 2.0, o[2] - 12.68, 1.4, 1.6, 0.06), col(k % 2 ? "#3a2a22" : "#2a3a4a"));
      for (let w = 0; w < 2; w++) { b.add(box(x - 0.6 + w * 1.2, 5.4, o[2] - 12.62, 0.8, 0.2, 0.25), col("#8a5a3a")); for (let f = 0; f < 4; f++) b.add(new THREE.IcosahedronGeometry(0.09, 0).translate(x - 0.85 + w * 1.2 + f * 0.17, 5.58, o[2] - 12.55), col(f % 2 ? "#e0262c" : "#4a8a3a")); } }
    const SIGNS: [string, string][] = [["CAFFÈ", "#A23B32"], ["TABACCHI", "#1c1612"], ["PANE", "#2E5AAC"], ["GIORNALI", "#3a7a4a"]];
    SIGNS.forEach(([t, c], k) => b.add(plane(1.6, 0.42).translate(o[0] - 9 + k * 6, 3.45, o[2] - 12.66), texM("sign" + t, () => labelTex(t, "#f6ecd2", c, 640, 168, 104))));
    for (let k = 0; k < 2; k++) { const y = 7 + k * 1.6, z = o[2] - 11.5 - k * 0.3; b.add(cyl(0.008, 0.008, 22).rotateZ(Math.PI / 2).translate(o[0], y, z), col("#3a3a3a"));
      for (let c = 0; c < 12; c++) b.add(plane(0.5 + rnd(c, k) * 0.4, 0.6 + rnd(c, k + 5) * 0.4).translate(o[0] - 9 + c * 1.6, y - 0.4, z), lam(`cloth${c % 5}`, () => ({ color: ["#f4f1ea", "#7fb3d5", "#e8a0a0", "#f4e4a0", "#a8d0a0"][c % 5], side: THREE.DoubleSide }))); }
    // a foreground cafe table (shot 7) with an espresso cup and a folded paper, and pigeons pecking on the stones
    table(b, o[0] - 0.15, o[2] + 2.0, 0.7, 0.7, 0.74, col("#e9e2d4"), col("#2a2a2e"));
    b.add(cyl(0.035, 0.028, 0.07).translate(o[0] - 0.05, 0.78, o[2] + 2.05), col("#f4f1ea")); b.add(box(o[0] - 0.3, 0.755, o[2] + 1.95, 0.28, 0.02, 0.2), lam("newsFlat", () => ({ map: newsTex() })));
    chair(b, o[0] - 0.65, o[2] + 2.2, col("#3a3a40"), 0.9, Math.PI / 2);
    for (let k = 0; k < 7; k++) { const x = o[0] + 0.5 + rnd(k, 151) * 1.4, z = o[2] + 0.6 + rnd(k, 152) * 1.2;
      b.add(new THREE.SphereGeometry(0.07, 10, 8).scale(1.3, 0.9, 0.9).rotateY(rnd(k, 153) * 6).translate(x, 0.08, z), col(k % 3 ? "#8a8e96" : "#6a6e76"));
      b.add(new THREE.SphereGeometry(0.04, 8, 6).translate(x + 0.08, 0.15, z), col("#5a5e66")); }
    // cafe tables with umbrellas, chairs, a Vespa, a bicycle, flower pots, a hand cart
    for (const [x, z, c] of [[4.2, 2.6, "#A23B32"], [9.2, 0.4, "#2E5AAC"], [-9.6, 0.8, "#3a7a4a"]] as const) {
      table(b, o[0] + x, o[2] + z, 0.7, 0.7, 0.74, col("#e9e2d4"), col("#2a2a2e")); chair(b, o[0] + x + 0.5, o[2] + z + 0.3, col("#3a3a40")); chair(b, o[0] + x - 0.5, o[2] + z - 0.2, col("#3a3a40"), 0.9, Math.PI);
      b.add(cyl(0.02, 0.02, 2.2).translate(o[0] + x, 1.1, o[2] + z), col("#6a6a6a"));
      b.add(new THREE.ConeGeometry(1.1, 0.45, 10, 1, true).translate(o[0] + x, 2.3, o[2] + z), lam(`umbP${c}`, () => ({ map: stripeTex("u" + c, c, "#ffffff"), side: THREE.DoubleSide }))); }
    { const [vx, vz] = [o[0] + 4.0, o[2] - 0.6], vc = col("#8fc1b5");
      b.add(new THREE.CapsuleGeometry(0.22, 0.7, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 0.8).translate(vx, 0.48, vz), vc);
      for (const dx of [-0.5, 0.5]) b.add(cyl(0.2, 0.2, 0.09, 16).rotateX(Math.PI / 2).translate(vx + dx, 0.2, vz), col("#222")); b.add(box(vx + 0.45, 0.95, vz, 0.08, 0.6, 0.08), col("#3a3a3a")); b.add(box(vx + 0.45, 1.24, vz, 0.06, 0.04, 0.6), col("#3a3a3a"));
      b.add(new THREE.CapsuleGeometry(0.12, 0.4, 4, 8).rotateZ(Math.PI / 2).translate(vx - 0.1, 0.78, vz), col("#5a3a22")); }
    for (const [x, z] of [[-1.05, 2.6], [1.5, 2.4], [-3.6, 4.6], [3.4, 4.9], [-11, -6], [11.5, -2], [-1.5, -11.5], [2.5, -11.5]] as const) { b.add(cyl(0.3, 0.22, 0.45, 12).translate(o[0] + x, 0.22, o[2] + z), col("#b4583a")); bush(b, o[0] + x, o[2] + z, 0.38, "#4a8a3a"); b.add(new THREE.IcosahedronGeometry(0.06, 0).translate(o[0] + x + 0.1, 0.75, o[2] + z + 0.2), col("#e86a8a")); }
    { const [cx, cz] = [o[0] - 10.5, o[2] - 1.4]; b.add(box(cx, 0.7, cz, 1.4, 0.5, 0.8), col("#8a5a32")); for (const dz of [-0.45, 0.45]) b.add(cyl(0.35, 0.35, 0.06, 14).rotateX(Math.PI / 2).translate(cx, 0.35, cz + dz), col("#5a3a22"));
      for (let v = 0; v < 8; v++) b.add(new THREE.IcosahedronGeometry(0.1, 1).translate(cx - 0.5 + (v % 4) * 0.3, 1.0, cz - 0.2 + Math.floor(v / 4) * 0.35), col(VEG[v % 6])); }
  }
  // ---------------- the printing press room (PR) ----------------
  private buildPress(b: Batch) {
    const o = PR;
    room(b, o, -4, 4, -3.5, 4, 3.6, lam("brickP", () => ({ map: tex(brickWallHD(), 2, 1) })), lam("flP", () => ({ map: tex(floorV("press", "#5a5048"), 2, 2) })));
    const iron = col("#26282c"), red = col("#B3362E");
    b.add(box(o[0] + 0.3, 0.45, o[2] - 1.2, 2.6, 0.9, 1.2), iron);
    for (const s of [-1, 1]) b.add(box(o[0] + 0.3 + s * 1.3, 1.1, o[2] - 1.2, 0.14, 1.4, 1.0), iron);
    for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(0.42, 0.05, 6, 20).rotateY(Math.PI / 2).translate(o[0] + 0.3 + s * 1.42, 1.0, o[2] - 1.2), iron);
    for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(cyl(0.16, 0.16, 2.4, 16).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ map: stripeTex("rl", "#B3362E", "#8a2a24") })); m.position.set(o[0] + 0.3, 0.98 + k * 0.3, o[2] - 1.45 + k * 0.22); this.rollers.push(m); this.root.add(m); }
    void red;
    for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(plane(0.36, 0.48), new THREE.MeshLambertMaterial({ map: newsTex(), side: THREE.DoubleSide })); this.papers.push(m); this.root.add(m); }
    for (const [x, z, n] of [[2.4, -2.5, 6], [-2.6, -2.2, 4], [2.9, 0.8, 3]] as const) for (let k = 0; k < n; k++) b.add(box(o[0] + x, 0.06 + k * 0.12, o[2] + z, 0.5, 0.12, 0.7), col(k % 2 ? "#efe8d6" : "#e2dccb"));
    b.add(box(o[0] - 2.8, 2.3, o[2] - 3.45, 1.4, 1.0, 0.04), flat("winP", () => ({ color: new THREE.Color(1.4, 1.5, 1.7) })));
    b.add(box(o[0], 3.3, o[2] - 1.2, 0.4, 0.2, 0.4), col("#2a2a2e")); b.add(box(o[0], 3.18, o[2] - 1.2, 0.3, 0.05, 0.3), glowMat("bulbP", hdr(3, 2.6, 1.8)));
  }
  // ---------------- the courtroom (CT) ----------------
  private buildCourt(b: Batch) {
    const o = CT;
    room(b, o, -4.5, 4.5, -3.2, 4, 4.6, lam("creamC", () => ({ map: tex(plasterHD("court", "#EFE6D2", "#5B3A29"), 2, 1) })), lam("flC", () => ({ map: tex(floorV("court", "#6a4a34"), 2, 2) })));
    const wal = lam("walnut", () => ({ map: walnutHD("a") }));
    b.add(box(o[0], 0.375, o[2] - 1.75, 3.6, 0.75, 1.4), wal); // the dais
    b.add(box(o[0], 0.85, o[2] - 1.15, 3.6, 1.7, 0.2), wal); // the bench front
    b.add(box(o[0], 1.72, o[2] - 1.3, 3.8, 0.06, 0.6), col("#3e2618"));
    b.add(plane(1.4, 0.35).translate(o[0], 1.15, o[2] - 1.04), texM("plate", plateTex));
    for (const s of [-1, 1]) { b.add(cyl(0.02, 0.06, 0.28).translate(o[0] + s * 1.3, 1.89, o[2] - 1.3), col("#c9a85a")); b.add(new THREE.CylinderGeometry(0.1, 0.16, 0.12, 14, 1, true).translate(o[0] + s * 1.3, 2.06, o[2] - 1.3), lam("lampG", () => ({ color: "#2E6B4A", side: THREE.DoubleSide }))); }
    for (const x of [-3.5, 3.5]) b.add(box(o[0] + x, 2.6, o[2] - 3.15, 1.2, 3.0, 0.04), flat("winC", () => ({ color: new THREE.Color(1.7, 1.6, 1.3) })));
    b.add(cyl(0.45, 0.45, 0.06, 32).rotateX(Math.PI / 2).translate(o[0], 3.6, o[2] - 3.15), col("#f6f1e4")); b.add(new THREE.TorusGeometry(0.45, 0.04, 6, 32).translate(o[0], 3.6, o[2] - 3.12), col("#3e2618"));
    b.add(box(o[0], 3.75, o[2] - 3.1, 0.03, 0.32, 0.02), col("#1c1612")); b.add(box(o[0] + 0.1, 3.6, o[2] - 3.1, 0.22, 0.03, 0.02), col("#1c1612"));
    for (const x of [-2.8, 2.8]) { b.add(box(o[0] + x, 0.45, o[2] + 1.2, 2.2, 0.9, 0.5), wal); b.add(box(o[0] + x, 0.9, o[2] + 1.45, 2.2, 0.9, 0.06), wal); } // benches
    // the sunbeam from the high window onto the climber
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 5, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#fff2c8", transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(o[0] + 2.0, 2.4, o[2] - 0.9); beam.rotation.z = 0.5; beam.rotation.x = 0.35; beam.layers.set(NOINK); this.root.add(beam);
  }
  // ---------------- the study (ST): desk, report, K2 photo ----------------
  private buildStudy(b: Batch) {
    const o = ST;
    room(b, o, -3, 3, -2.5, 3, 3.2, lam("plS", () => ({ map: tex(plasterHD("study", "#d9c8a8", "#6a4a34"), 2, 1) })), lam("flS", () => ({ map: tex(floorV("study", "#7a5236"), 2, 2) })));
    const wd = col("#5B3A29");
    for (const x of [1.6, -2.4]) { b.add(box(o[0] + x, 1.2, o[2] - 2.3, 1.4, 2.4, 0.36), wd); for (let r = 0; r < 4; r++) books(b, o[0] + x - 0.62, o[0] + x + 0.62, 0.32 + r * 0.55, o[2] - 2.2, r + (x > 0 ? 10 : 20)); }
    table(b, o[0] + 0.05, o[2] - 0.75, 1.6, 0.8, 0.75, wd, wd);
    this.reportMats = [new THREE.MeshLambertMaterial({ map: reportTex(false) }), new THREE.MeshLambertMaterial({ map: reportTex(true) })];
    this.report = new THREE.Mesh(plane(0.36, 0.48).rotateX(-Math.PI / 2), this.reportMats[0]); this.report.position.set(o[0] + 0.05, 0.768, o[2] - 0.75); this.root.add(this.report);
    b.add(cyl(0.08, 0.1, 0.03).translate(o[0] - 0.55, 0.77, o[2] - 0.9), col("#c9a85a")); b.add(cyl(0.012, 0.012, 0.4).rotateZ(0.3).translate(o[0] - 0.5, 0.95, o[2] - 0.9), col("#c9a85a"));
    b.add(new THREE.CylinderGeometry(0.06, 0.14, 0.14, 14, 1, true).translate(o[0] - 0.42, 1.14, o[2] - 0.9), lam("lampG", () => ({ color: "#2E6B4A", side: THREE.DoubleSide })));
    b.add(box(o[0] + 0.55, 0.8, o[2] - 0.6, 0.12, 0.08, 0.16), col("#2a5a8a")); b.add(cyl(0.04, 0.035, 0.1).translate(o[0] + 0.45, 0.8, o[2] - 0.95), col("#f4f1ea"));
    b.add(box(o[0] - 0.75, 1.7, o[2] - 2.47, 0.62, 0.78, 0.03), col("#3e2618"));
    b.add(plane(0.52, 0.65).translate(o[0] - 0.75, 1.7, o[2] - 2.45), texM("k2photo", k2PhotoTex));
    b.add(box(o[0] + 2.95, 1.8, o[2] - 0.3, 0.04, 1.4, 1.2), flat("winS", () => ({ color: new THREE.Color(1.5, 1.4, 1.15) })));
    chair(b, o[0] - 0.3, o[2] - 1.5, wd, 0.9, Math.PI);
  }
  private buildBottles() {
    const or = new THREE.MeshLambertMaterial({ color: "#F28C28" }), brass = new THREE.MeshLambertMaterial({ color: "#B8893B" }), wh = new THREE.MeshLambertMaterial({ color: "#f4f1ea" });
    const lbl = new THREE.MeshLambertMaterial({ map: labelTex("O₂", "#F28C28", "#1c1612", 256, 192, 120), transparent: false });
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(cyl(0.085, 0.085, 0.42, 16).translate(0, 0.21, 0), or); c.position.x = s * 0.09; this.bottles.add(c);
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.42, 0), or); d.position.x = s * 0.09; this.bottles.add(d);
      const v = new THREE.Mesh(cyl(0.025, 0.03, 0.07).translate(0, 0.53, 0), brass); v.position.x = s * 0.09; this.bottles.add(v);
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.02).translate(0, 0.565, 0), brass); w.position.x = s * 0.09; this.bottles.add(w);
      const band = new THREE.Mesh(cyl(0.087, 0.087, 0.04, 16).translate(0, 0.33, 0), wh); band.position.x = s * 0.09; this.bottles.add(band);
      const l = new THREE.Mesh(plane(0.12, 0.09).translate(0, 0.2, 0.088), lbl); l.position.x = s * 0.09; this.bottles.add(l);
    }
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.19).translate(0, 0.27, 0), new THREE.MeshLambertMaterial({ color: "#6a4424" })); this.bottles.add(strap);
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
  /** where the oxygen bottles are in this shot (null = not on the ground) */
  private bottlePose(id: number, t: number): [V3, number] | null {
    const stp: V3 = [STEP[0] + 0.78, STEP[1], STEP[2] + 0.12];
    switch (id) {
      case 9: return [[RG[0] + 0.95, hRG(0.95, 1.25) + 0.09, RG[2] + 1.25], 1];
      case 12: return t < W(76) - 0.05 ? [at(BC, 6.85, 0, 1.15), 0] : null;
      case 6: case 24: case 25: case 26: case 27: case 36: return [stp, 0];
      case 28: { const u = carryUp(t); if (u <= 0) return [stp, 0];
        const x = STEP[0] + 1.45 - u * 0.4, z = STEP[2] - 0.3 - u * 1.6; return [[x, hRG(x, z) + 0.72, z + 0.14], 0]; }
    }
    return null;
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotDef(id), L = LIGHTS[s.light], t0 = s.a / FPS;
    setLight(s.light);
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look);
    const inside = INTERIOR.has(s.set);
    cam.fov = c.fov; cam.near = inside ? 0.04 : 0.06; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L).clone();
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const lit: [number, number, number] = [...L.lit];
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
    const FOG: Partial<Record<string, [number, number]>> = { ridge: [200, 2600], slope: [200, 2600], summit: [200, 2600], camp: [150, 2400], beach: [60, 700], piazza: [40, 400] };
    const [fn, ff] = inside ? [200, 2000] : [30, (FOG[s.set] ?? [100, 1000])[1]];
    this.fog.near = fn; this.fog.far = ff;
    scene.fog = this.fog; scene.background = null;
    const isNight = s.light === "night" || s.light === "flash", skyOn = !inside, dayish = skyOn && !isNight;
    this.clouds.forEach((m, i) => {
      m.visible = dayish;
      (m.material as THREE.MeshBasicMaterial).map = cloudHD(i % 4, K.cloud);
      const a = (i / 12) * Math.PI * 2 + 0.3 + t * 0.002, d = 640 + (i % 3) * 60, w = 140 + (i % 4) * 34;
      m.position.set(cam.position.x + Math.cos(a) * d, cam.position.y + 160 + (i % 4) * 42, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
    });
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const yaw = Math.atan2(fwd.z, fwd.x);
    const warm = s.light === "sunrise" || s.light === "dusk";
    const place = (m: THREE.Object3D, az: number, el: number, d: number) => { m.position.set(cam.position.x + Math.cos(az) * Math.cos(el) * d, cam.position.y + Math.sin(el) * d, cam.position.z + Math.sin(az) * Math.cos(el) * d); m.lookAt(cam.position); };
    this.streaks.forEach((m, i) => {
      m.visible = dayish;
      const az = yaw + (i / 18 - 0.5) * 2.6 + (rnd(i, 51) - 0.5) * 0.15 + t * 0.004, el = THREE.MathUtils.degToRad(4 + rnd(i, 52) * 22), w = 90 + rnd(i, 53) * 110;
      place(m, az, el, 950); m.scale.set(w, w / 4, 1);
      (m.material as THREE.MeshBasicMaterial).color.setScalar(s.light === "overcast" ? 0.85 : 1.05);
      if (warm) (m.material as THREE.MeshBasicMaterial).color.setRGB(1.05, 0.86, 0.8);
    });
    this.sunDisc.visible = dayish && s.light !== "overcast"; place(this.sunDisc, yaw + 0.38, THREE.MathUtils.degToRad(warm ? 3 : s.light === "snow" ? 14 : 19), 1000); this.sunDisc.scale.setScalar(warm ? 170 : 110);
    this.moon.visible = this.stars.visible = skyOn && isNight; place(this.moon, yaw - 0.22, THREE.MathUtils.degToRad(14), 1000); this.moon.scale.setScalar(55);
    this.stars.position.copy(cam.position); this.stars.rotation.set(0, 0, id === 25 ? (t - t0) * 0.35 : 0);
    // ---- mist: soft bands between the subject and the background (user: "add some mist to make the foreground pop") ----
    { const mc = new THREE.Color(); untone(L.fog, mc); mc.lerp(new THREE.Color(1, 1, 1), isNight ? 0.05 : 0.35);
      const dmin = Math.max(12, dist * 1.6), on = !inside && s.set !== "piazza";
      this.mist.forEach((m, i) => { m.visible = on; if (!on) return;
        const near = i < 6, k = near ? i : i - 6, az = yaw + (k / 5 - 0.5) * 1.5 + (rnd(i, 71) - 0.5) * 0.2;
        const d = near ? dmin * (1.1 + k * 0.45) : 260 + k * 90, y = near ? focus.y - 0.8 + (k % 3) * 0.9 : Math.max(focus.y, cam.position.y) - 25 + (k % 3) * 22;
        m.position.set(cam.position.x + Math.cos(az) * d, y, cam.position.z + Math.sin(az) * d); m.lookAt(cam.position.x, y, cam.position.z);
        m.scale.set(d * 1.1, d * 0.22, 1);
        const mm = m.material as THREE.MeshBasicMaterial; mm.color.copy(mc); mm.opacity = isNight ? 0.45 : near ? 0.85 : 1.0; }); }
    // ---- set dressing that moves ----
    this.thermo.visible = id === 5; this.liquid.scale.y = lerp(0.84, 0.18, thermo(t));
    const bp = this.bottlePose(id, t); this.bottles.visible = !!bp;
    if (bp) { this.bottles.position.set(...bp[0]); this.bottles.rotation.set(0, id === 9 ? 0.3 : -0.2, bp[1] ? Math.PI / 2 : 0); }
    this.masks.children.forEach((g) => { g.rotation.z = 0.06 * Math.sin(t * 1.7 + g.userData.s) ; g.rotation.x = 0.04 * Math.sin(t * 1.3 + g.userData.s * 2); });
    this.rollers.forEach((m, k) => { m.rotation.x = -t * 6 * (k % 2 ? -1 : 1); m.visible = id === 31; });
    this.papers.forEach((m, k) => { const u = ((t - t0) * 0.7 + k / 5) % 1; m.visible = id === 31;
      m.position.set(PR[0] + 0.3 + u * 1.6, 1.4 + Math.sin(u * Math.PI) * 1.2, PR[2] - 1.0 + u * 1.8); m.rotation.set(-u * 2.4, u * 3 + k, u * 1.2); });
    this.report.material = this.reportMats[id === 34 && t >= stampAt() ? 1 : id > 34 ? 1 : 0];
    { const P = this.flag.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + 0.75; P.setZ(i, 0.12 * x * Math.sin(x * 4 - t * 7)); } P.needsUpdate = true; }
    void smooth; void clamp01; void KR; void SM; void sa; void CT; void ST; void BE; void PZ;
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir, fwd: fwd.clone() });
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
