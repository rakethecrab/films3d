// The "No Tent" world (Walter Bonatti, K2 1954): one three.js scene holding every set, posed per frame from story.ts.
// Look machinery from the house template: tone-map-inverted sky stops, camera-relative key light frozen per shot,
// two-tone materials (shade.ts), lit character cards (cast.ts), fog = horizon colour.
// House rules (STYLE.md 7): every ground broken up, painted mountains, detailed skies, readable props.
import * as THREE from "three";
import { Batch, V, lam, col, flat, box, boxGeo, ground, mat4 } from "./geo";
import { cloudHD, water, rep } from "./paint";
import { greyRockHD, mountainHD, macroHD, streakHD, moonHD, crateHD, canvasHD, hullHD } from "./ptex";
import { cobbleHD, plasterHD, floorV } from "./vtex";
import { grassHD } from "./paint";
import { cloudSeaHD, glacierHD, iceHD, snowK2HD, tricolourTex, walnutHD } from "./btex";
import { slabHD, hornHD, chaletHD, slabRoofHD, ropeHD, rock1865Tex, signHD, swissFlagTex, nightWindowTex, museumWallHD, velvetHD, NotePage } from "./mtex";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, setLight } from "./cast";
import { FPS, ShotDef, V3, camAt, clamp01, smooth, lerp, lerp3, add3, shotDef, MF, SU, IT, ZM, HB, HO, IQ, MU, hMF, hSU, mf, at, sa, W, WE,
  climberAt, snapPt, fallen, WAIST, T_SNAP, T_RIP2, T_RIP1, T_KNOCK, knot } from "./story";

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** per-shot key light overrides (camera-relative az/el, degrees) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = { 7: { az: 100, el: 30 }, 23: { az: 150, el: 70 } };
const hdr = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const tex = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
const INTERIOR = new Set(["hotel", "inquiry", "museum"]);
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

/** the Matterhorn: a four-faced horn whose top hooks over to -x. Apex at (x, y, z); h tall, base radius r */
const hornGeo = (h: number, r: number, seed: number) => {
  const g = new THREE.ConeGeometry(r, h, 72, 48), P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) {
    const vx = P.getX(i), vz = P.getZ(i), v = P.getY(i) / h + 0.5, a = Math.atan2(vz, vx);
    const face = 0.7 + 0.42 * Math.pow(Math.abs(Math.cos(2 * (a + 0.35))), 2.2); // four ridges, four concave faces
    const k = face * (1 + 0.05 * Math.sin(11 * a + v * 9 + seed) + 0.03 * Math.sin(23 * a + seed * 2) * (1 - v));
    const bend = -0.11 * h * v * v * v - 0.035 * h * smooth((v - 0.86) / 0.14);
    P.setX(i, vx * k + bend); P.setZ(i, vz * k); P.setY(i, P.getY(i) + 0.03 * h * Math.sin(5 * a + seed) * v * (1 - v));
  }
  g.computeVertexNormals();
  g.translate(0.145 * h, -h / 2, 0); // apex to the origin
  return g;
};
const shirtTex = () => { const cv = document.createElement("canvas"); cv.width = 512; cv.height = 400; const g = cv.getContext("2d")!;
  g.fillStyle = "#3a5f9a"; g.strokeStyle = "#1c1612"; g.lineWidth = 10; g.lineJoin = "round";
  g.beginPath(); g.moveTo(20, 40); g.lineTo(200, 20); g.lineTo(320, 30); g.lineTo(500, 60); g.lineTo(470, 160); g.lineTo(380, 140); g.lineTo(390, 330);
  for (let x = 390; x > 120; x -= 30) g.lineTo(x - 15, 330 + ((x / 30) % 2 ? 40 : 0)); g.lineTo(120, 150); g.lineTo(40, 170); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = "#2a4a7a"; g.lineWidth = 6; g.beginPath(); g.moveTo(260, 30); g.lineTo(255, 320); g.stroke();
  for (let k = 0; k < 4; k++) { g.fillStyle = "#e8e2d4"; g.beginPath(); g.arc(270, 80 + k * 60, 8, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
/** a tiny summit flag on a distant peak */
const peakFlag = (b: Batch, x: number, y: number, z: number, s: number, m: THREE.Material) => {
  b.add(cyl(0.05 * s, 0.05 * s, 1.6 * s, 6).translate(x, y + 0.8 * s, z), col("#3a2a1e"));
  b.add(plane(1.0 * s, 0.65 * s).translate(x + 0.5 * s, y + 1.25 * s, z), m);
  b.add(plane(1.0 * s, 0.65 * s).rotateY(Math.PI).translate(x + 0.5 * s, y + 1.25 * s, z), m);
};
/** a 1865 chalet: stone base, dark log walls with windows, a stone-slab gable roof; front (with door) faces +x or -x */
const chalet = (b: Batch, x: number, z: number, w: number, d: number, h: number, face: 1 | -1, k: number, door = true) => {
  const stone = lam("chBase", () => ({ map: rep(greyRockHD(), 2, 1) })), logs = lam("chLog" + (k % 2), () => ({ map: chaletHD("w" + (k % 2), k % 2 ? "#5B3A22" : "#4e3220") })),
    roof = lam("slabRoof", () => ({ map: slabRoofHD() })), beam = col("#3a2414");
  b.add(box(x, 0.45, z, w, 0.9, d), stone);
  b.add(box(x, 0.9 + h / 2, z, w, h, d), logs);
  // gable roof, ridge along x (perpendicular to the lane), deep eaves
  const s = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.5, 0), new THREE.Vector2(d / 2 + 0.5, 0), new THREE.Vector2(0, d * 0.38)]);
  const gable = new THREE.ExtrudeGeometry(s, { depth: w + 0.8, bevelEnabled: false }).translate(0, 0, -(w + 0.8) / 2).rotateY(Math.PI / 2);
  b.add(gable.clone().translate(x, 0.9 + h, z), roof);
  b.add(box(x, 0.9 + h + 0.02, z, w + 0.8, 0.08, d + 1.0), beam);
  // gable-end log triangle, balcony with a rail along the lane side, a door
  const fx = x + face * (w / 2 + 0.02);
  b.add(box(x + face * (w / 2 + 0.45), 0.9 + h * 0.55, z, 0.9, 0.08, d * 0.85), beam);
  for (let i = 0; i < 9; i++) b.add(box(x + face * (w / 2 + 0.85), 0.9 + h * 0.55 + 0.4, z - d * 0.4 + i * (d * 0.8) / 8, 0.05, 0.8, 0.05), beam);
  b.add(box(x + face * (w / 2 + 0.85), 0.9 + h * 0.55 + 0.82, z, 0.07, 0.07, d * 0.85), beam);
  if (door) { b.add(box(fx, 1.05, z + d * 0.28, 0.06, 2.1, 0.95), col("#3a2414")); b.add(box(fx + face * 0.02, 1.05, z + d * 0.28 + 0.3, 0.04, 0.08, 0.08), col("#c9a85a")); }
};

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
  private mist: THREE.Mesh[] = []; private skyClouds: THREE.Mesh[] = [];
  private ropes: THREE.Mesh[] = []; private brushes: THREE.Group[] = []; private shirt!: THREE.Mesh; private note = new NotePage();
  private doc!: THREE.Mesh; private docMats: THREE.Material[] = []; private faceRocks = new THREE.Group();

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
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cloudHD(i % 4, LOOK.day.cloud), color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    for (let i = 0; i < 9; i++) { // view-placed clouds for the mountain shots (1-12): always in the part of the sky the camera sees
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cloudHD(i % 4 + 4, LOOK.day.cloud), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.layers.set(NOINK); m.renderOrder = -0.5; this.skyClouds.push(m); R.add(m);
    }
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: streakHD(i % 6), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.layers.set(NOINK); this.streaks.push(m); R.add(m);
    }
    const glow = document.createElement("canvas"); glow.width = glow.height = 256; { const g = glow.getContext("2d")!, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, "rgba(255,250,225,1)"); gr.addColorStop(0.32, "rgba(255,246,210,1)"); gr.addColorStop(0.36, "rgba(255,236,180,0.55)"); gr.addColorStop(1, "rgba(255,230,170,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
    this.sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glow), transparent: true, depthWrite: false, fog: false }));
    this.moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moonHD(), transparent: true, depthWrite: false, fog: false }));
    { const P: number[] = []; for (let i = 0; i < 900; i++) { const a = rnd(i, 41) * Math.PI * 2, e = Math.asin(0.04 + rnd(i, 42) * 0.96); P.push(Math.cos(a) * Math.cos(e) * 2400, Math.sin(e) * 2400, Math.sin(a) * Math.cos(e) * 2400); }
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
    this.buildFace(b); this.buildSummit(b); this.buildZermatt(b); this.buildHotel(b); this.buildInquiry(b); this.buildHarbour(b); this.buildMuseum(b);
    b.build(R);
    for (const m of TERRAINS) R.add(m);
    // the live ropes on the face: 6 segments + the broken lower piece; frayed brushes at the two broken ends
    for (let i = 0; i < 7; i++) {
      const thin = i === 2 || i === 6, m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ map: rep(ropeHD(thin), thin ? 50 : 26, 1) }));
      m.visible = false; this.ropes.push(m); R.add(m);
    }
    for (let i = 0; i < 2; i++) { const g = this.brush(); g.visible = false; this.brushes.push(g); R.add(g); }
    R.add(this.faceRocks);
  }

  /** a frayed brush of fibres along +Y from the origin */
  private brush(len = 0.05, spread = 0.5) {
    const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: "#a9a9a0" }), m2 = new THREE.MeshLambertMaterial({ color: "#d4d4cc" });
    for (let i = 0; i < 22; i++) { const a = rnd(i, 501) * Math.PI * 2, tilt = spread * (0.3 + rnd(i, 502) * 0.7), l = len * (0.5 + rnd(i, 503) * 0.8);
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0013, l, 4).translate(0, l / 2, 0), i % 3 ? m : m2);
      f.position.set(Math.cos(a) * 0.004, 0, Math.sin(a) * 0.004); f.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt); g.add(f); }
    return g;
  }
  /** static rope: a tube through pts, optional frayed brush at the last point */
  private staticRope(b: Batch, pts: V3[], thin: boolean, fray: boolean) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), L = c.getLength();
    b.add(new THREE.TubeGeometry(c, 48, thin ? 0.009 : 0.017, 10), lam(`ropeS${thin}${Math.round(L * 10)}`, () => ({ map: rep(ropeHD(thin), L / (thin ? 0.036 : 0.06), 1) })));
    if (fray) { const g = this.brush(0.06, 0.6), e = c.getPoint(1), tg = c.getTangent(1); g.position.copy(e); g.quaternion.setFromUnitVectors(V(0, 1, 0), tg); this.root.add(g); }
  }

  // ---------------- L-A the north-east face: icy slab, footholds, the guide's rock spike, a painted 1865 rock, cloud sea ----------------
  private buildFace(b: Batch) {
    const o = MF, slabM = lam("mslab", () => ({ map: slabHD() })), dark = lam("mhornA", () => ({ map: hornHD("a") }));
    terrain(b, o, -36, 36, -34, 40, 0.25, hMF, slabM, 5);
    b.add(ground(o[0] - 1400, o[0] + 1400, o[2] - 1400, o[2] + 1400, -38, 160), lam("csea", () => ({ map: cloudSeaHD("a", "#f4f6fb", "#dde3ee", "#b4c0d8") })));
    // the ridge above: big rock buttresses and the horn's upper face rising behind
    for (let i = 0; i < 34; i++) { const x = -34 + i * 2.1 + rnd(i, 1) * 1.2, z = -14 - rnd(i, 2) * 18, r = 1.2 + rnd(i, 3) * 2.6; if (Math.abs(x) < 7 && z > -18) continue; rock(b, o[0] + x, hMF(x, z) - 0.6, o[2] + z, r, i, dark, 1.3); }
    b.add(hornGeo(260, 240, 2), lam("mhornB", () => ({ map: rep(hornHD("b"), 3, 2) })), mat4(o[0] - 20, 150, o[2] - 120, 0.6));
    // stones, ice bulges and snow pockets over the slab; keep the footholds clear
    const ice = lam("iceS", () => ({ map: iceHD("a") })), snow = lam("snowM", () => ({ map: snowK2HD("m", "#eef3f8", "#c8d6ea") }));
    for (let i = 0; i < 220; i++) { const x = -26 + rnd(i, 11) * 52, z = -16 + rnd(i, 12) * 28;
      if (Math.abs(z - (-2.7 + (x + 3.4) * 0.52)) < 0.9 && x > -4.5 && x < 6) continue; // the rope line
      const k = rnd(i, 13);
      if (k < 0.45) rock(b, o[0] + x, hMF(x, z) - 0.06, o[2] + z, 0.08 + rnd(i, 14) * 0.35, i + 40, i % 3 ? dark : slabM, 0.55);
      else if (k < 0.7) b.add(new THREE.SphereGeometry(0.2 + rnd(i, 15) * 0.5, 9, 6).scale(1.5, 0.3, 1).translate(o[0] + x, hMF(x, z) + 0.02, o[2] + z), snow);
      else if (k < 0.82) b.add(new THREE.SphereGeometry(0.15 + rnd(i, 16) * 0.3, 8, 5).scale(1.3, 0.35, 1.1).translate(o[0] + x, hMF(x, z) + 0.02, o[2] + z), ice); }
    // the old guide's rock spike (he hugs it in shot 6) and a few knobs along the line for the others to brace on
    const spike = new THREE.ConeGeometry(0.3, 1.5, 7, 3).scale(1, 1, 0.8).translate(0, 0.6, 0);
    b.add(spike, dark, mat4(...mf(-1.25, -1.75, -0.1), 0.4, 0.12, -0.15));
    for (const [x, z, r] of [[-3.9, -3.0, 0.32], [-2.6, -2.4, 0.28], [0.3, -0.95, 0.22], [1.6, -0.1, 0.25], [3.0, 0.6, 0.24], [4.4, 1.3, 0.26], [5.6, 2.2, 0.3]] as const) rock(b, ...mf(x, z, -0.08), r, Math.round(x * 10) + 700, dark, 0.9);
    // the painted "1865" rock up-slope behind the guide, half under ice
    { const [x, y, z] = mf(-1.5, -3.6); rock(b, x, y - 0.35, z, 0.75, 77, dark, 1.05);
      b.add(plane(1.0, 0.5).rotateY(0.38).rotateX(-0.12).translate(x + 0.12, y + 0.42, z + 0.42), texM("r1865", rock1865Tex)); }
    // rope coils and an alpenstock left on the ledges (foreground props)
    b.add(new THREE.TorusGeometry(0.16, 0.035, 6, 18).rotateX(Math.PI / 2 - 0.6).translate(...mf(-2.9, -2.25, 0.05)), lam("ropeCoilG", () => ({ map: rep(ropeHD(false), 8, 1) })));
    b.add(cyl(0.018, 0.018, 1.4).rotateZ(1.1).rotateY(0.4).translate(...mf(-4.3, -2.4, 0.25)), col("#A0703C"));
    // distant Alps standing out of the cloud sea
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + rnd(i, 21) * 0.2, r = 900 + rnd(i, 22) * 500;
      massif(b, o[0] + Math.cos(a) * r, -260, o[2] + Math.sin(a) * r, 150 + rnd(i, 23) * 120, 380 + rnd(i, 24) * 260, i + 3, false); }
  }
  // ---------------- L-B the summit ridge on top of the great horn, the Alps around with tiny flags, the Italians' ledge ----------------
  private buildSummit(b: Batch) {
    const o = SU, snow = lam("snowK2", () => ({ map: snowK2HD("a") })), dark = lam("mhornA", () => ({ map: hornHD("a") }));
    terrain(b, o, -24, 24, -24, 24, 0.2, (x, z) => Math.max(-26, hSU(x, z)), snow, 6);
    b.add(hornGeo(1250, 640, 1), lam("mhornC", () => ({ map: rep(hornHD("c"), 5, 4) })), mat4(o[0] + 0.5, -2.5, o[2]));
    b.add(ground(o[0] - 3000, o[0] + 3000, o[2] - 3000, o[2] + 3000, -430, 220), lam("csea2", () => ({ map: cloudSeaHD("b", "#f6f8fc", "#e2e8f2", "#bac6dc") })));
    // summit rocks poking through the snow, a cornice lip
    for (let i = 0; i < 46; i++) { const x = -16 + rnd(i, 31) * 32, z = (rnd(i, 32) < 0.5 ? -1 : 1) * (1.6 + rnd(i, 33) * 9); rock(b, o[0] + x, hSU(x, z) - 0.15, o[2] + z, 0.2 + rnd(i, 34) * 0.7, i + 120, dark, 0.8); }
    // the makeshift flag: a rough pole with the tattered blue shirt (waves in update)
    const [px, py, pz] = [o[0] + 0.4, hSU(0.4, -0.5), o[2] - 0.5];
    b.add(cyl(0.03, 0.035, 2.4).rotateZ(0.04).translate(px, py + 1.2, pz), col("#8a6a44"));
    for (let k = 0; k < 3; k++) rock(b, px + Math.cos(k * 2.1) * 0.25, py - 0.05, pz + Math.sin(k * 2.1) * 0.25, 0.14, 900 + k, dark, 0.8);
    this.shirt = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.6, 12, 4), new THREE.MeshLambertMaterial({ map: shirtTex(), alphaTest: 0.5, side: THREE.DoubleSide }));
    this.shirt.position.set(px + 0.4, py + 2.05, pz); this.root.add(this.shirt);
    // ice axes and a rope coil on the summit
    for (let k = 0; k < 3; k++) b.add(cyl(0.016, 0.016, 1.1).rotateZ(0.2 * (k - 1)).translate(o[0] - 2.2 + k * 0.25, hSU(-2.2, 0.4) + 0.45, o[2] + 0.4), col("#A0703C"));
    b.add(new THREE.TorusGeometry(0.2, 0.04, 6, 18).rotateX(Math.PI / 2).translate(o[0] + 2.4, hSU(2.4, 0.2) + 0.05, o[2] + 0.2), lam("ropeCoilG", () => ({ map: rep(ropeHD(false), 8, 1) })));
    // the Alps: glaciated peaks standing out of the clouds, each with a tiny flag
    const fl = [lam("pf0", () => ({ map: swissFlagTex(), side: THREE.DoubleSide })), lam("pf1", () => ({ color: "#D7263D", side: THREE.DoubleSide })), lam("pf2", () => ({ color: "#f4f1ea", side: THREE.DoubleSide }))];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + rnd(i, 41) * 0.25, r = 1300 + rnd(i, 42) * 900, rad = 260 + rnd(i, 43) * 200, hgt = 900 + rnd(i, 44) * 380;
      const x = o[0] + Math.cos(a) * r, z = o[2] + Math.sin(a) * r, y0 = -1250;
      massif(b, x, y0, z, rad, hgt, i + 31, false); peakFlag(b, x, y0 + hgt - 6, z, 10 + rnd(i, 45) * 4, fl[i % 3]); }
    // the Italians' ledge on the other ridge, far below: a rock shelf with snow, boulders and their tricolour pole
    const [ix, iy, iz] = IT;
    b.add(new THREE.CylinderGeometry(9, 6, 4, 10).scale(1.3, 1, 1).translate(ix, iy - 2, iz), dark);
    b.add(new THREE.CylinderGeometry(9.2, 9.2, 0.2, 10).scale(1.3, 1, 1).translate(ix, iy - 0.06, iz), snow);
    for (let i = 0; i < 16; i++) { const a = rnd(i, 51) * 6.28, r = 3 + rnd(i, 52) * 7; rock(b, ix + Math.cos(a) * r * 1.2, iy - 0.2, iz + Math.sin(a) * r, 0.3 + rnd(i, 53) * 0.9, i + 950, dark, 0.9); }
    b.add(new THREE.ConeGeometry(14, 60, 7).translate(ix - 10, iy - 32, iz - 6), dark); // the ridge falling away below
  }
  // ---------------- L-C Zermatt 1865: a cobbled lane of dark larch chalets, the church, the Matterhorn with a cloud flag ----------------
  private buildZermatt(b: Batch) {
    const o = ZM;
    b.add(ground(o[0] - 3.2, o[0] + 3.2, o[2] - 40, o[2] + 30, 0.01, 2.2), lam("cobZ", () => ({ map: cobbleHD("zm", "#8a8070", "#5a5048", "#b8ae9a") })));
    b.add(ground(o[0] - 400, o[0] + 400, o[2] - 600, o[2] + 300, 0, 6), lam("grassZ", () => ({ map: grassHD() })));
    macro(b, o[0], o[2], "#3a4a2a", 200);
    // chalets either side of the lane; the right one at z -6 is the inquiry house (door onto the lane)
    let k = 0;
    for (const z of [9, 3, -3, -9, -15, -21]) { chalet(b, o[0] - 5.6, o[2] + z, 4.2, 4.6, 3.6 + (k % 3) * 0.5, 1, k++); chalet(b, o[0] + 5.6, o[2] + z, 4.2, 4.6, 3.4 + (k % 3) * 0.6, -1, k++); }
    // the little stone church with its white steeple at the end of the lane
    const white = lam("church", () => ({ map: rep(plasterHD("church", "#efe9dc", "#cfc6b4"), 1, 1) }));
    b.add(box(o[0] - 0.5, 2.6, o[2] - 30, 6, 5.2, 9), white);
    b.add(box(o[0] - 0.5, 5.6, o[2] - 30, 6.4, 0.3, 9.4), col("#6a6a68"));
    b.add(box(o[0] + 2.2, 6, o[2] - 25.6, 2, 12, 2), white);
    b.add(new THREE.ConeGeometry(1.5, 5, 4).rotateY(Math.PI / 4).translate(o[0] + 2.2, 14.5, o[2] - 25.6), col("#5a5a5c"));
    b.add(cyl(0.45, 0.45, 0.06, 20).rotateX(Math.PI / 2).translate(o[0] + 2.2, 10, o[2] - 24.58), col("#f4f1ea"));
    // fences, woodpiles, lamps, a hay cart, geranium tubs, a water trough; the sign "ZERMATT · 1865"
    const wood = col("#6a4a2a");
    for (const s of [-1, 1]) for (let z = -18; z < 12; z += 1.2) if (Math.abs(z - 4.6) > 0.8 && Math.abs(z + 6.1) > 1.2) b.add(box(o[0] + s * 3.0, 0.45, o[2] + z, 0.06, 0.9, 0.06), wood);
    for (const s of [-1, 1]) b.add(box(o[0] + s * 3.0, 0.78, o[2] - 3, 0.05, 0.06, 30), wood);
    for (const [x, z] of [[-3.6, 6.2], [3.7, -0.4], [-3.7, -12]] as const) for (let i = 0; i < 9; i++) b.add(cyl(0.09, 0.09, 0.7, 8).rotateX(Math.PI / 2).translate(o[0] + x + (i % 3) * 0.19 - 0.2, 0.1 + Math.floor(i / 3) * 0.17, o[2] + z), col(i % 2 ? "#8a6a44" : "#7a5a38"));
    for (const [x, z] of [[2.6, 1.0], [-2.6, -5.5], [2.6, -12], [-2.6, 7.5]] as const) { b.add(cyl(0.05, 0.06, 2.6).translate(o[0] + x, 1.3, o[2] + z), col("#26282c")); b.add(box(o[0] + x, 2.7, o[2] + z, 0.26, 0.34, 0.26), glowMat("lampZ", hdr(2.4, 1.7, 0.8))); }
    for (const [x, z] of [[-2.7, 2.2], [2.7, 5.6], [-2.7, -8], [2.7, -15]] as const) { b.add(cyl(0.28, 0.22, 0.4, 12).translate(o[0] + x, 0.2, o[2] + z), col("#8a5a32")); bush(b, o[0] + x, o[2] + z, 0.3, "#3a7a3a");
      for (let f = 0; f < 5; f++) b.add(new THREE.IcosahedronGeometry(0.07, 0).translate(o[0] + x - 0.2 + f * 0.1, 0.62, o[2] + z + (f % 2) * 0.1), col("#D64545")); }
    { const [cx, cz] = [o[0] - 2.2, o[2] + 4.0]; b.add(box(cx, 0.7, cz, 0.9, 0.4, 1.6), col("#7a5a38")); for (const dz of [-0.6, 0.6]) b.add(cyl(0.32, 0.32, 0.06, 14).rotateZ(Math.PI / 2).translate(cx - 0.48, 0.32, cz + dz), col("#5a3a22"));
      b.add(new THREE.SphereGeometry(0.7, 10, 6).scale(0.7, 0.5, 1.1).translate(cx, 1.05, cz), lam("hay", () => ({ color: "#d8b860" }))); }
    b.add(box(o[0] + 2.4, 0.35, o[2] + 2.4, 0.5, 0.5, 1.8), lam("trough", () => ({ map: rep(greyRockHD(), 1, 1) })));
    b.add(cyl(0.06, 0.06, 1.9).translate(o[0] + 2.3, 0.95, o[2] + 6.4), col("#6a4a2a"));
    b.add(plane(1.3, 0.42).rotateY(-0.35).translate(o[0] + 2.3, 1.65, o[2] + 6.45), texM("zmSign", () => signHD("ZERMATT · 1865", { wood: true, px: 120 })));
    // the table outside the inn (shots 14-15): the thin spare beside a thick rope, a "RESERVE" tag; a bench, mugs
    { const [tx, tz] = [o[0] - 2.5, o[2] - 2.0];
      table(b, tx, tz, 1.4, 0.8, 0.8, lam("tableZ", () => ({ map: rep(walnutHD("z", "#8a6a44"), 1, 1) })), col("#5a3a22"));
      b.add(box(tx, 0.45, tz + 0.75, 1.4, 0.06, 0.3), col("#6a4a2a"));
      this.staticRope(b, [[tx - 0.55, 0.818, tz - 0.12], [tx - 0.1, 0.818, tz - 0.13], [tx + 0.5, 0.818, tz - 0.1]], false, false);
      this.staticRope(b, [[tx - 0.55, 0.81, tz + 0.08], [tx - 0.15, 0.81, tz + 0.06], [tx + 0.18, 0.81, tz + 0.1], [tx + 0.32, 0.81, tz + 0.08]], true, true);
      b.add(plane(0.16, 0.1).rotateX(-Math.PI / 2).rotateZ(0.2).translate(tx - 0.3, 0.812, tz + 0.2), texM("reserve", () => signHD("RESERVE", { w: 512, h: 320, px: 92, bg: "#efe4c8", fg: "#2a2420" })));
      b.add(cyl(0.0015, 0.0015, 0.12).rotateZ(Math.PI / 2).rotateY(0.9).translate(tx - 0.32, 0.812, tz + 0.13), col("#c9b48a"));
      b.add(cyl(0.05, 0.045, 0.14).translate(tx + 0.45, 0.87, tz + 0.25), col("#8a8a86")); b.add(cyl(0.05, 0.045, 0.14).translate(tx - 0.55, 0.87, tz - 0.3), col("#8a8a86")); }
    // the valley: green slopes with pines either side, and the Matterhorn at the head of the valley with a cloud flag
    mountain(b, o[0] - 420, o[2] - 600, 380, 520, 3, 5, 0.25); mountain(b, o[0] + 450, o[2] - 520, 400, 600, 7, 5, 0.3);
    mountain(b, o[0] - 160, o[2] - 260, 120, 140, 9, 5, 0); mountain(b, o[0] + 180, o[2] - 240, 130, 160, 11, 5, 0);
    for (let i = 0; i < 70; i++) { const s = rnd(i, 61) < 0.5 ? -1 : 1, x = s * (9 + rnd(i, 62) * 60), z = -40 - rnd(i, 63) * 140; pine(b, o[0] + x, o[2] + z, 1.2 + rnd(i, 64) * 1.6); }
    b.add(hornGeo(1100, 560, 3), lam("mhornZ", () => ({ map: rep(hornHD("z", "#6a645c", "#3a3a40"), 4, 3) })), mat4(o[0] + 120, 950, o[2] - 2900));
    for (const [x, z, s] of [[-700, -1900, 1.0], [800, -2100, 1.1], [-1200, -2400, 1.2], [1300, -2500, 1.1]] as const) massif(b, o[0] + x, -50, o[2] + z, 380 * s, 900 * s, Math.round(x / 100), false);
  }
  // ---------------- L-D the hotel room by candlelight ----------------
  private buildHotel(b: Batch) {
    const o = HO, wall = lam("panelH", () => ({ map: rep(walnutHD("h", "#6a4428"), 2, 1) }));
    room(b, o, -2.6, 2.6, -2.2, 3, 3.0, wall, lam("flH", () => ({ map: rep(floorV("hotel", "#5a3a24"), 2, 2) })), [{ wall: "n", a0: -0.6, a1: 0.6, y0: 1.0, y1: 2.5 }]);
    b.add(plane(1.2, 1.5).translate(o[0], o[1] + 1.75, o[2] - 2.26), texM("nightWin", nightWindowTex));
    const wd = col("#4a2e1c");
    table(b, o[0], o[2] - 0.75, 1.3, 0.7, 0.75, wd, wd);
    chair(b, o[0] - 0.05, o[2] - 1.35, wd, 0.9, 0);
    // the notebook (pages redrawn per frame), a pencil, the candle with its flame, an inkpot, the coil of rope on the floor
    const nm = new THREE.Mesh(plane(0.44, 0.29).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: this.note.tex })); nm.position.set(o[0] + 0.1, o[1] + 0.758, o[2] - 0.62); this.root.add(nm);
    b.add(box(o[0] + 0.1, o[1] + 0.752, o[2] - 0.62, 0.46, 0.012, 0.31), col("#1c1a18"));
    b.add(cyl(0.004, 0.004, 0.16).rotateZ(Math.PI / 2).rotateY(0.5).translate(o[0] + 0.32, o[1] + 0.765, o[2] - 0.52), col("#c9a03a"));
    b.add(cyl(0.03, 0.03, 0.18).translate(o[0] - 0.45, o[1] + 0.84, o[2] - 0.8), col("#f4ecd8")); b.add(cyl(0.06, 0.07, 0.02).translate(o[0] - 0.45, o[1] + 0.76, o[2] - 0.8), col("#b8893b"));
    b.add(new THREE.SphereGeometry(0.022, 10, 8).scale(1, 1.8, 1).translate(o[0] - 0.45, o[1] + 0.96, o[2] - 0.8), glowMat("flame", hdr(4, 2.6, 0.9)));
    b.add(cyl(0.035, 0.04, 0.05).translate(o[0] + 0.5, o[1] + 0.775, o[2] - 0.85), col("#1a1a2a"));
    b.add(new THREE.TorusGeometry(0.2, 0.035, 6, 18).rotateX(Math.PI / 2).translate(o[0] + 0.9, o[1] + 0.04, o[2] - 0.5), lam("ropeCoilG", () => ({ map: rep(ropeHD(false), 8, 1) })));
    b.add(box(o[0] - 1.9, o[1] + 0.3, o[2] - 1.2, 1.0, 0.6, 1.9), col("#e9e2d4")); b.add(box(o[0] - 1.9, o[1] + 0.65, o[2] - 2.05, 1.0, 1.3, 0.08), wd); // the bed
    const pool = document.createElement("canvas"); pool.width = pool.height = 256; { const g = pool.getContext("2d")!, gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
      gr.addColorStop(0, "rgba(255,200,120,0.55)"); gr.addColorStop(1, "rgba(255,170,90,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pool), transparent: true, depthWrite: false }));
    pm.position.set(o[0] - 0.3, o[1] + 0.757, o[2] - 0.75); pm.layers.set(NOINK); this.root.add(pm);
  }
  // ---------------- L-E the inquiry room ----------------
  private buildInquiry(b: Batch) {
    const o = IQ;
    room(b, o, -3.6, 3.6, -2.6, 4, 3.6, lam("plIQ", () => ({ map: rep(plasterHD("iq", "#EDE6D6", "#8a7a64"), 2, 1) })), lam("flIQ", () => ({ map: rep(floorV("iq", "#7a5a3c"), 2, 2) })), [], "#5a3a24");
    for (let k = 0; k < 5; k++) b.add(box(o[0] - 3 + k * 1.5, o[1] + 3.45, o[2] + 0.7, 0.2, 0.2, 6.6), col("#3a2414")); // dark beams
    const green = lam("cloth", () => ({ color: "#2E6B4A" }));
    b.add(box(o[0], o[1] + 0.76, o[2] - 0.9, 3.2, 0.06, 1.0), green); b.add(box(o[0], o[1] + 0.45, o[2] - 0.42, 3.2, 0.62, 0.04), green);
    for (const sx of [-1, 1]) b.add(box(o[0] + sx * 1.5, o[1] + 0.38, o[2] - 0.9, 0.08, 0.76, 0.9), col("#3a2414"));
    for (const x of [-1, 0, 1]) chair(b, o[0] + x, o[2] - 1.75, col("#3a2414"), 1.0, 0);
    b.add(plane(0.9, 0.9).translate(o[0] - 1.6, o[1] + 2.4, o[2] - 2.58), texM("swiss", swissFlagTex));
    b.add(plane(0.7, 0.9).translate(o[0] + 1.4, o[1] + 2.2, o[2] - 2.58), texM("unters", () => signHD("UNTERSUCHUNG", { w: 700, h: 900, px: 74, bg: "#efe4c8", fg: "#2a2420", sub: "1865" })));
    b.add(box(o[0] + 3.55, o[1] + 2.1, o[2] - 0.6, 0.04, 1.6, 1.1), flat("winIQ", () => ({ color: new THREE.Color(1.7, 1.62, 1.4) })));
    // quill and inkpot, an hourglass, the magnifying glass, the frayed rope on the table, the document (stamped in update)
    b.add(cyl(0.04, 0.045, 0.06).translate(o[0] - 0.9, o[1] + 0.82, o[2] - 1.05), col("#1a1a2a")); b.add(cyl(0.003, 0.002, 0.3).rotateZ(-0.4).translate(o[0] - 0.85, o[1] + 0.95, o[2] - 1.05), col("#f4f1ea"));
    b.add(new THREE.ConeGeometry(0.07, 0.12, 10).translate(o[0] + 1.0, o[1] + 0.85, o[2] - 1.1), lam("glassH", () => ({ color: "#e8d8a8" }))); b.add(new THREE.ConeGeometry(0.07, 0.12, 10).rotateX(Math.PI).translate(o[0] + 1.0, o[1] + 0.97, o[2] - 1.1), lam("glassH", () => ({ color: "#e8d8a8" })));
    b.add(new THREE.TorusGeometry(0.06, 0.008, 6, 20).rotateX(-Math.PI / 2).translate(o[0] - 0.4, o[1] + 0.8, o[2] - 0.7), col("#b8893b")); b.add(cyl(0.008, 0.008, 0.12).rotateZ(Math.PI / 2).translate(o[0] - 0.28, o[1] + 0.8, o[2] - 0.7), col("#3a2414"));
    this.staticRope(b, [[o[0] - 0.75, o[1] + 0.8, o[2] - 0.55], [o[0] - 0.5, o[1] + 0.8, o[2] - 0.62], [o[0] - 0.25, o[1] + 0.8, o[2] - 0.58]], true, true);
    const paper = (stamped: boolean) => { const cv = document.createElement("canvas"); cv.width = 512; cv.height = 680; const g = cv.getContext("2d")!; g.fillStyle = "#f3ead2"; g.fillRect(0, 0, 512, 680);
      g.strokeStyle = "rgba(60,55,60,0.5)"; g.lineWidth = 5; for (let y = 80; y < 600; y += 44) { g.beginPath(); g.moveTo(50, y); g.lineTo(460 - (y % 3) * 20, y); g.stroke(); }
      if (stamped) { g.save(); g.translate(330, 520); g.rotate(-0.2); g.strokeStyle = "#c4202c"; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, 100, 0, 7); g.stroke(); g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 78, 0, 7); g.stroke();
        g.fillStyle = "#c4202c"; g.font = "900 46px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("FREI", 0, 0); g.restore(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t }); };
    this.docMats = [paper(false), paper(true)];
    this.doc = new THREE.Mesh(plane(0.3, 0.4).rotateX(-Math.PI / 2), this.docMats[0]); this.doc.position.set(o[0], o[1] + 0.795, o[2] - 0.85); this.root.add(this.doc);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.8, 5, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#fff2c8", transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(o[0] + 1.8, o[1] + 2.0, o[2] - 0.6); beam.rotation.z = -0.9; beam.layers.set(NOINK); this.root.add(beam);
  }
  // ---------------- L-F the harbour: a steamship, a gangway under "NEW YORK", crates, bollards ----------------
  private buildHarbour(b: Batch) {
    const o = HB;
    b.add(ground(o[0] - 40, o[0] + 40, o[2] - 1.2, o[2] + 30, 0, 2.2), lam("cobH", () => ({ map: cobbleHD("hb", "#8a8a86", "#5a5a58", "#b4b4ae") })));
    b.add(box(o[0], -0.6, o[2] - 1.5, 80, 1.2, 0.6), lam("quayStone", () => ({ map: rep(greyRockHD(), 20, 1) })));
    b.add(ground(o[0] - 800, o[0] + 800, o[2] - 800, o[2] - 1.5, -1.1, 9), lam("seaH", () => ({ map: water(), color: "#5F7A8C" })));
    // the steamship along x: black hull, white deckhouse, two masts, a funnel
    const hull = lam("hull", () => ({ map: rep(hullHD(), 2, 1) })), wht = col("#ece8de"), blk = col("#1c1c20");
    b.add(box(o[0] + 2, 1.0, o[2] - 7.5, 40, 4.2, 8), hull);
    b.add(box(o[0] + 2, 3.15, o[2] - 7.5, 40, 0.1, 8), col("#a88a5a"));
    b.add(box(o[0] - 2, 4.2, o[2] - 7.5, 10, 2.0, 5), wht);
    b.add(cyl(1.0, 1.1, 6, 18).translate(o[0] + 1, 7, o[2] - 7.5), col("#c4402c")); b.add(cyl(1.02, 1.02, 0.9, 18).translate(o[0] + 1, 9.6, o[2] - 7.5), blk);
    for (const x of [-12, 13]) { b.add(cyl(0.18, 0.22, 16).translate(o[0] + x, 11, o[2] - 7.5), col("#8a6a44")); b.add(cyl(0.08, 0.08, 7).rotateZ(Math.PI / 2).translate(o[0] + x, 14, o[2] - 7.5), col("#8a6a44")); }
    for (const x of [-12, 13]) for (const s of [-1, 1]) b.add(cyl(0.02, 0.02, 15).rotateZ(s * 0.5).translate(o[0] + x + s * 3.6, 9.6, o[2] - 7.5), col("#3a3a3a"));
    for (let i = 0; i < 14; i++) b.add(cyl(0.22, 0.22, 0.05, 14).rotateX(Math.PI / 2).translate(o[0] - 14 + i * 2.4, 2.0, o[2] - 3.48), col("#d8d4c8")); // portholes
    // the gangway from the quay up to the deck, rails, the sign over it
    const gang = new THREE.Group(), plank = col("#8a6a44");
    b.add(box(0, 0, 0, 1.1, 0.08, 4.6), plank, new THREE.Matrix4().compose(V(o[0], 1.6, o[2] - 1.8), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.62, 0, 0)), V(1, 1, 1)));
    for (const s of [-1, 1]) b.add(box(0, 0.5, 0, 0.05, 0.05, 4.6), col("#3a2a1e"), new THREE.Matrix4().compose(V(o[0] + s * 0.55, 1.6, o[2] - 1.8), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.62, 0, 0)), V(1, 1, 1)));
    void gang;
    for (const s of [-1, 1]) b.add(cyl(0.06, 0.06, 4.2).translate(o[0] + s * 0.9, 2.1, o[2] - 0.3), col("#3a2a1e"));
    b.add(plane(1.9, 0.55).translate(o[0], 4.0, o[2] - 0.28), texM("ny", () => signHD("NEW YORK", { wood: true, px: 150 })));
    // crates, barrels, sacks, bollards with mooring ropes, a cart, gas lamps
    const crate = lam("crateH", () => ({ map: crateHD() }));
    for (const [x, z, n] of [[-3.2, 1.6, 3], [3.4, 2.4, 4], [-6, 3.5, 2], [6.5, 1.2, 2]] as const) for (let k = 0; k < n; k++) b.add(box(o[0] + x + (k % 2) * 0.9, 0.35 + Math.floor(k / 2) * 0.7, o[2] + z, 0.8, 0.7, 0.7), crate);
    for (const [x, z] of [[2.0, 0.6], [2.6, 0.9], [-2.3, 3.2]] as const) barrel(b, o[0] + x, o[2] + z, "#6a4a2a");
    for (const x of [-8, -4.5, 4.5, 9]) { b.add(cyl(0.2, 0.25, 0.5, 12).translate(o[0] + x, 0.25, o[2] - 0.6), blk); b.add(new THREE.TorusGeometry(0.24, 0.04, 6, 14).rotateX(Math.PI / 2).translate(o[0] + x, 0.35, o[2] - 0.6), lam("ropeCoilG", () => ({ map: rep(ropeHD(false), 8, 1) }))); }
    for (const x of [-7, 7]) { b.add(cyl(0.05, 0.07, 3.4).translate(o[0] + x, 1.7, o[2] + 3), col("#26282c")); b.add(box(o[0] + x, 3.5, o[2] + 3, 0.3, 0.4, 0.3), col("#f2e2b8")); }
    // warehouses behind the quay
    for (let k = 0; k < 6; k++) b.add(box(o[0] - 20 + k * 8, 4, o[2] + 14, 7.6, 8, 6), lam(`wh${k % 2}`, () => ({ map: rep(chaletHD("hb" + (k % 2), k % 2 ? "#6a5a4a" : "#5a4a3c", true), 2, 2) })));
  }
  // ---------------- L-G the museum: a dark room, one warm spotlight on the glass case ----------------
  private buildMuseum(b: Batch) {
    const o = MU;
    room(b, o, -4, 4, -3, 6, 3.6, lam("muWall", () => ({ map: rep(museumWallHD(), 2, 1) })), lam("flMU", () => ({ map: rep(floorV("mu", "#2a2420"), 3, 3) })), [], "#121418");
    // the pedestal, red velvet, the old rope (frayed end toward camera), the label plate
    b.add(box(o[0], 0.45, o[2], 1.3, 0.9, 0.8), col("#2a2420"));
    b.add(box(o[0], 0.92, o[2], 1.2, 0.04, 0.7), lam("velvet", () => ({ map: velvetHD() })));
    this.staticRope(b, [[o[0] - 0.5, 0.95, o[2] - 0.15], [o[0] - 0.3, 0.953, o[2] + 0.05], [o[0] - 0.05, 0.953, o[2] - 0.08], [o[0] + 0.12, 0.951, o[2] - 0.02], [o[0] + 0.2, 0.95, o[2] + 0.0]], true, true);
    b.add(plane(0.62, 0.16).rotateX(-0.5).translate(o[0], 0.72, o[2] + 0.43), texM("muLbl", () => signHD("MATTERHORN MUSEUM", { w: 1024, h: 260, px: 92, bg: "#d8c8a0", fg: "#1c1612", sub: "ZERMATT" })));
    // the glass case: a thin brass frame and a faint glass skin
    const brass = col("#B8893B"), [cx, cy, cz] = [o[0], 1.2, o[2]];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(box(cx + sx * 0.6, cy, cz + sz * 0.35, 0.03, 0.52, 0.03), brass);
    for (const sy of [-1, 1]) { for (const sz of [-1, 1]) b.add(box(cx, cy + sy * 0.26, cz + sz * 0.35, 1.23, 0.03, 0.03), brass); for (const sx of [-1, 1]) b.add(box(cx + sx * 0.6, cy + sy * 0.26, cz, 0.03, 0.03, 0.73), brass); }
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.52, 0.7), new THREE.MeshBasicMaterial({ color: "#cfe6ff", transparent: true, opacity: 0.07, depthWrite: false }));
    glass.position.set(cx, cy, cz); glass.layers.set(NOINK); this.root.add(glass);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.85, 2.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: "#FFD9A0", transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.set(cx, 2.3, cz); cone.layers.set(NOINK); this.root.add(cone);
    b.add(cyl(0.08, 0.1, 0.18).translate(cx, 3.5, cz), col("#1a1a1a"));
    // other cases and framed photographs on the walls, a rope barrier
    for (const [x, z] of [[-2.8, -1.0], [2.8, -1.4]] as const) { b.add(box(o[0] + x, 0.45, o[2] + z, 1.0, 0.9, 0.6), col("#2a2420")); b.add(box(o[0] + x, 1.15, o[2] + z, 0.9, 0.5, 0.5), lam("glassD", () => ({ color: "#2a3038" }))); }
    for (let k = 0; k < 4; k++) { b.add(box(o[0] - 2.4 + k * 1.6, 2.0, o[2] - 2.96, 0.8, 0.6, 0.03), col("#3a2a1e")); b.add(box(o[0] - 2.4 + k * 1.6, 2.0, o[2] - 2.94, 0.68, 0.48, 0.02), col(["#8a8070", "#6a6a6a", "#9a8a74", "#7a7468"][k])); }
    for (const sx of [-1, 1]) b.add(cyl(0.03, 0.05, 0.9).translate(o[0] + sx * 0.9, 0.45, o[2] + 1.2), brass);
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(o[0] - 0.9, 0.85, o[2] + 1.2), V(o[0], 0.62, o[2] + 1.22), V(o[0] + 0.9, 0.85, o[2] + 1.2)]), 16, 0.02, 6), col("#8B1E2D"));
  }

  /** set the rope tube through pts (sagging, kept above the slab) */
  private setRope(i: number, pts: V3[], r: number) {
    const m = this.ropes[i], c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
    m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(c, Math.max(40, pts.length * 7), r, 8); m.visible = true;
    return c;
  }
  private poseRopes(id: number, t: number) {
    this.ropes.forEach((m) => (m.visible = false)); this.brushes.forEach((g) => (g.visible = false));
    if (id < 1 || id > 8) return;
    const t0 = sa(id), waist = (k: number): V3 => add3(climberAt(k, t), [0.04 * (k % 2 ? 1 : -1), WAIST, 0.05]);
    const started = (k: number) => t > [Infinity, Infinity, Infinity, T_RIP2, T_RIP1, T_KNOCK - 0.4, T_KNOCK][k];
    const span = (a: V3, b: V3, sag: number, jit = 0): V3[] => {
      const out: V3[] = [];
      for (let s = 0; s <= 18; s++) { const u = s / 18, p = lerp3(a, b, u); p[1] -= sag * 4 * u * (1 - u); p[1] = Math.max(p[1], hMF(p[0] - MF[0], p[2] - MF[2]) + 0.045);
        if (jit) { p[0] += jit * Math.sin(t * 95 + s * 1.7) * Math.sin(Math.PI * u); p[1] += jit * Math.cos(t * 83 + s) * Math.sin(Math.PI * u); }
        out.push(p); }
      return out;
    };
    const setBrush = (k: number, c: THREE.CatmullRomCurve3, end: number) => { const g = this.brushes[k], p = c.getPoint(end), tg = c.getTangent(end); if (end === 0) tg.negate();
      g.position.copy(p); g.quaternion.setFromUnitVectors(V(0, 1, 0), tg); g.scale.setScalar(1); g.visible = true; };
    for (let i = 0; i < 6; i++) {
      const a = waist(i), b = waist(i + 1), thin = i === 2;
      if (fallen(i, t) && fallen(i + 1, t)) continue;
      if (thin && t >= T_SNAP) continue;
      const taut = started(i + 1), near = thin && id >= 6 ? 0.0035 : 0;
      this.setRope(i, span(a, b, taut ? 0 : 0.16, near), thin ? (id === 7 ? 0.009 * (1 - 0.15 * smooth((t - T_SNAP + 0.9) / 0.9)) : 0.009) : 0.017);
    }
    if (t >= T_SNAP) { // the broken thin rope: the upper end whips up, falls back, and in shot 8 he hauls it up in his hands
      const a = waist(2), u = t - T_SNAP, mid = snapPt();
      let e: V3;
      if (id === 8) { const hand = add3(climberAt(2, t), [0.22, 1.0, 0.28]), dangle = add3(a, [0.15, -0.5, 0.22]), k = smooth((t - t0 - 0.35) / 0.8); e = lerp3(dangle, add3(hand, [0.06, -0.14, 0.04]), k);
        const c = this.setRope(2, k > 0.05 ? [a, add3(a, [0.12, -0.18, 0.2]), lerp3(add3(a, [0.15, -0.4, 0.2]), hand, k), e] : span(a, e, 0.05), 0.009); setBrush(0, c, 1); }
      else if (id === 7) { const k = 1 - (1 - Math.min(1, u / 0.5)) ** 2; e = add3(mid, [0.3 * k, 0.32 * k, 0.16 * k]); // the upper end recoils up past the lens
        const c = this.setRope(2, span(a, e, 0), 0.009); setBrush(0, c, 1);
        const lo = add3(mid, [-0.02 * u, -1.4 * u * u - 0.06 * u, -0.03 * u]), far = add3(climberAt(3, T_SNAP - 0.01), [0.04, WAIST, 0.05]); const c2 = this.setRope(6, [lo, lerp3(lo, far, 0.5), far], 0.009); setBrush(1, c2, 0); }
      else { e = u < 0.28 ? lerp3(mid, add3(a, [0.3, 0.5, 0.35]), smooth(u / 0.28)) : lerp3(add3(a, [0.3, 0.5, 0.35]), add3(a, [0.15, -0.5, 0.22]), smooth((u - 0.28) / 0.5));
        const c = this.setRope(2, [a, lerp3(a, e, 0.35), lerp3(a, e, 0.7), e], 0.009); setBrush(0, c, 1);
        if (u < 0.6) { const lo = add3(mid, [0.02 * u, -3.2 * u * u - 0.25 * u, 0.05 * u]), far = add3(lo, [0.1, -0.6, 0.35]); const c2 = this.setRope(6, [lo, lerp3(lo, far, 0.5), far], 0.009); setBrush(1, c2, 0); } }
    }
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotDef(id), L = LIGHTS[s.light], t0 = s.a / FPS;
    setLight(s.light);
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look);
    const inside = INTERIOR.has(s.set);
    cam.fov = c.fov; cam.near = inside || id === 7 || id === 23 || id === 14 ? 0.02 : 0.06; cam.far = 6000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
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
    const sk = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, sk["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    sk.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color);
    const FOG: Partial<Record<string, number>> = { face: 2600, summit: 5200, italians: 4000, zermatt: 5200, harbour: 600 };
    const [fn, ff] = inside ? [200, 2000] : [s.set === "summit" || s.set === "zermatt" ? 120 : 30, FOG[s.set] ?? 1000];
    this.fog.near = fn; this.fog.far = ff;
    scene.fog = this.fog; scene.background = null;
    const isNight = s.light === "night", skyOn = !inside, dayish = skyOn && !isNight;
    this.clouds.forEach((m, i) => {
      m.visible = dayish;
      (m.material as THREE.MeshBasicMaterial).map = cloudHD(i % 4, K.cloud);
      const a = (i / 12) * Math.PI * 2 + 0.3 + t * 0.002, d = 1400 + (i % 3) * 120, w = 300 + (i % 4) * 70;
      m.position.set(cam.position.x + Math.cos(a) * d, cam.position.y + 340 + (i % 4) * 90, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
    });
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const yaw = Math.atan2(fwd.z, fwd.x);
    const warm = s.light === "evening" || s.light === "dusk";
    const place = (m: THREE.Object3D, az: number, el: number, d: number) => { m.position.set(cam.position.x + Math.cos(az) * Math.cos(el) * d, cam.position.y + Math.sin(el) * d, cam.position.z + Math.sin(az) * Math.cos(el) * d); m.lookAt(cam.position); };
    this.streaks.forEach((m, i) => {
      m.visible = dayish;
      const az = yaw + (i / 18 - 0.5) * 2.6 + (rnd(i, 51) - 0.5) * 0.15 + t * 0.004, el = THREE.MathUtils.degToRad(4 + rnd(i, 52) * 22), w = 200 + rnd(i, 53) * 240;
      place(m, az, el, 2200); m.scale.set(w, w / 4, 1);
      (m.material as THREE.MeshBasicMaterial).color.setScalar(s.light === "grey" || s.light === "harbour" ? 0.85 : 1.05);
      if (warm) (m.material as THREE.MeshBasicMaterial).color.setRGB(1.05, 0.86, 0.8);
    });
    { const mtn = dayish && (s.set === "face" || s.set === "summit" || s.set === "italians"), pitch = Math.asin(THREE.MathUtils.clamp(fwd.y, -1, 1));
      const vf = THREE.MathUtils.degToRad(cam.fov), grey = s.light === "grey";
      this.skyClouds.forEach((m, i) => {
        m.visible = mtn; if (!mtn) return;
        (m.material as THREE.MeshBasicMaterial).map = cloudHD(i % 4 + 4, K.cloud);
        (m.material as THREE.MeshBasicMaterial).color.setScalar(grey ? 0.9 : 1.04);
        // spread across the frame's width and over the upper 3/4 of its height; drift slowly sideways
        const u = (rnd(i, 71) - 0.5) * 1.5 + ((t * 0.006 + i * 0.37) % 1 - 0.5) * 0.25, az = yaw + u * vf * 0.75;
        const el = THREE.MathUtils.clamp(pitch + (rnd(i, 72) * 0.95 - 0.15) * vf * 0.9, THREE.MathUtils.degToRad(3), THREE.MathUtils.degToRad(75));
        const w = (0.28 + rnd(i, 73) * 0.32) * 2000 * vf;
        place(m, az, el, 2000); m.scale.set(w, w * 0.5, 1);
      }); }
    this.sunDisc.visible = dayish && s.light !== "grey" && s.light !== "harbour" && s.light !== "dusk"; place(this.sunDisc, yaw + 0.38, THREE.MathUtils.degToRad(warm ? 4 : 22), 2300); this.sunDisc.scale.setScalar(warm ? 380 : 250);
    this.moon.visible = this.stars.visible = skyOn && isNight; place(this.moon, yaw - 0.22, THREE.MathUtils.degToRad(14), 2300); this.moon.scale.setScalar(120);
    this.stars.position.copy(cam.position);
    // ---- mist bands between the subject and the background ----
    { const mc = new THREE.Color(); untone(L.fog, mc); mc.lerp(new THREE.Color(1, 1, 1), 0.35);
      const dmin = Math.max(12, dist * 1.6), on = !inside && s.set !== "zermatt" && s.set !== "harbour" && id !== 10 && id !== 4;
      this.mist.forEach((m, i) => { m.visible = on; if (!on) return;
        const near = i < 6, k = near ? i : i - 6, az = yaw + (k / 5 - 0.5) * 1.5 + (rnd(i, 71) - 0.5) * 0.2;
        const d = near ? dmin * (1.1 + k * 0.45) : 260 + k * 90, y = near ? focus.y - 0.8 + (k % 3) * 0.9 : Math.max(focus.y, cam.position.y) - 25 + (k % 3) * 22;
        m.position.set(cam.position.x + Math.cos(az) * d, y, cam.position.z + Math.sin(az) * d); m.lookAt(cam.position.x, y, cam.position.z);
        m.scale.set(d * 1.1, d * 0.22, 1);
        const mm = m.material as THREE.MeshBasicMaterial; mm.color.copy(mc); mm.opacity = near ? 0.7 : 1.0; }); }
    // ---- set dressing that moves ----
    this.poseRopes(id, t);
    { const P = this.shirt.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + 0.39; P.setZ(i, 0.1 * x * Math.sin(x * 6 - t * 8) + 0.03 * Math.sin(P.getY(i) * 9 + t * 5)); } P.needsUpdate = true; }
    if (id === 17) { const n = [156, 157, 158, 159, 160, 161].filter((w) => t >= W(w) - 0.05).length; this.note.draw(n, t > WE(161) ? clamp01((t - WE(161)) / 0.5) : 0); }
    this.doc.material = this.docMats[id === 18 && t >= W(170) - 0.05 ? 1 : 0];
    void lerp; void IT; void at; void knot; void HO; void IQ;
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
    void smooth; void HB; void MU; void mf; void hSU; void ZM; void SU;
    return focus;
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
}
