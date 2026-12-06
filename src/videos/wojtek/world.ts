// The "Wojtek" world: one three.js scene holding every set, posed per frame from story.ts (pure function of
// shot + frame). Look machinery from the house template: tone-map-inverted sky stops, camera-relative key light frozen
// per shot, two-tone materials (shade.ts), lit character cards (cast.ts), fog = horizon colour.
import * as THREE from "three";
import { Batch, V, lam, col, flat, boxGeo, ground, box, mat4 } from "./geo";
import { cloudHD, planksHD, grassHD, stoneHD, water } from "./paint";
import { sandHD } from "./tex";
import { groundHD, hullHD, deckHouseHD, noAnimalsTex, noticeTex, truckDoorTex, oliveTex, canvasHD, tinHD, medMapTex, crateHD, dirtHD, greyRockHD, monasteryTex, mountainHD, macroHD, streakHD, moonHD } from "./ptex";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, setLight } from "./cast";
import { FPS, SHOTS, ShotDef, V3, camAt, smooth, clamp01, DK, RD, CP, TN, HU, CM, CS, ZO, PK, SHIP, at, shipOff, hutDoor, lapse } from "./story";

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** per-shot key light overrides (camera-relative az/el, degrees) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 120, el: 40 }, 2: { az: 130, el: 40 }, 15: { az: 60, el: 35 }, 6: { az: 170, el: 80 }, 10: { az: 160, el: 50 }, 27: { az: 20, el: 35 },
  33: { az: 60, el: 25 }, 35: { az: 20, el: 10 },
};
const hdr = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const tex = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };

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
  const PAL: [string, string, string][] = [["#c4a074", "#93714e", "#e0c79c"], ["#b8936a", "#856448", "#d6b88c"], ["#a89a92", "#7a6e6a", "#cfc4bc"], ["#8a7a66", "#5e5244", "#ab9a84"]];
  const [bs, dk, lt] = PAL[pal];
  b.add(g, lam(`mtn${pal}_${snow}`, () => ({ map: tex(mountainHD(`${pal}_${snow}`, bs, dk, lt, snow), 3, 1) })));
};
/** ridge tent (ridge along local z), w wide, d deep, h high: two roof slopes + two gable ends */
const tentGeo = (w: number, d: number, h: number) => {
  const a = [-w / 2, 0], t = [0, h], c = [w / 2, 0], z0 = -d / 2, z1 = d / 2, P: number[] = [], UVs: number[] = [];
  const tri = (p: number[][], uv: number[][]) => { for (const q of p) P.push(...q); for (const q of uv) UVs.push(...q); };
  tri([[a[0], a[1], z1], [t[0], t[1], z1], [t[0], t[1], z0]], [[0, 0], [0, 1], [1, 1]]); tri([[a[0], a[1], z1], [t[0], t[1], z0], [a[0], a[1], z0]], [[0, 0], [1, 1], [1, 0]]);
  tri([[c[0], c[1], z0], [t[0], t[1], z0], [t[0], t[1], z1]], [[0, 0], [0, 1], [1, 1]]); tri([[c[0], c[1], z0], [t[0], t[1], z1], [c[0], c[1], z1]], [[0, 0], [1, 1], [1, 0]]);
  tri([[a[0], a[1], z1], [c[0], c[1], z1], [t[0], t[1], z1]], [[0, 0], [1, 0], [0.5, 1]]); tri([[c[0], c[1], z0], [a[0], a[1], z0], [t[0], t[1], z0]], [[0, 0], [1, 0], [0.5, 1]]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UVs, 2)); g.computeVertexNormals();
  return g;
};
/** an army truck along local +x (rear at x = 0, bumper at x = 6.7), 2.2 m wide; m = placement */
const addTruck = (b: Batch, m: THREE.Matrix4, door = false) => {
  const olive = lam("oliveT", () => ({ map: oliveTex() })), tilt = lam("tilt", () => ({ map: tex(canvasHD("tilt", "#8a8650"), 1, 1) })), blk = col("#26262a"), glass = col("#8fb0c0");
  const A = (g: THREE.BufferGeometry, mt: THREE.Material) => b.add(g, mt, m);
  A(box(2.2, 1.05, 0, 4.4, 0.3, 2.2), olive);
  for (const z of [-1.08, 1.08]) A(box(2.2, 1.45, z, 4.4, 0.5, 0.06), olive);
  A(box(0.03, 1.45, 0, 0.06, 0.5, 2.2), olive);
  A(new THREE.CylinderGeometry(1.1, 1.1, 4.4, 18, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(2.2, 1.7, 0), tilt);
  A(box(5.0, 1.55, 0, 1.4, 1.5, 2.1), olive);
  A(box(5.71, 1.95, 0, 0.04, 0.55, 1.7), glass);
  A(box(6.15, 1.05, 0, 0.9, 0.7, 1.7), olive);
  A(box(6.62, 0.75, 0, 0.1, 0.25, 2.2), blk);
  for (const z of [-0.6, 0.6]) A(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12).rotateZ(Math.PI / 2).translate(6.64, 1.2, z), col("#f1e7b0"));
  for (const x of [0.9, 2.2, 5.6]) for (const z of [-1.0, 1.0]) { A(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 16).rotateX(Math.PI / 2).translate(x, 0.48, z), blk); A(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 10).rotateX(Math.PI / 2).translate(x, 0.48, z), col("#5a5e3a")); }
  const dr = lam("door22", () => ({ map: truckDoorTex() }));
  if (door) { A(box(5.0, 1.55, 1.06, 0.95, 0.95, 0.02), dr); A(box(5.0, 1.55, -1.06, 0.95, 0.95, 0.02), dr); }
};
const sandbags = (b: Batch, x: number, z: number, n: number, ry = 0, rows = 2) => {
  const m = mat4(x, 0, z, ry), bag = lam("sandbag", () => ({ color: "#c2ad7e" }));
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) b.add(new THREE.CapsuleGeometry(0.16, 0.36, 4, 8).rotateZ(Math.PI / 2).scale(1, 0.7, 1.15).translate(i * 0.6 + (r % 2) * 0.3 - n * 0.3, 0.12 + r * 0.22, 0), bag, m);
};
const bush = (b: Batch, x: number, z: number, s: number, c = "#7d8a4a") => { b.add(new THREE.IcosahedronGeometry(s, 1).scale(1.2, 0.7, 1.0).translate(x, s * 0.45, z), col(c)); };
const barrel = (b: Batch, x: number, z: number, c = "#5f6438") => { b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.88, 14).translate(x, 0.44, z), col(c)); };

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
  private ship = new THREE.Group(); private plank = new THREE.Group(); private door = new THREE.Group();
  private tentRoof!: THREE.Mesh; private lanterns: THREE.Mesh[] = []; private stack: THREE.Mesh[] = []; private bucket = new THREE.Group();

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
    const b = new Batch(), inner = new Batch();
    this.buildDock(b);
    this.buildRoad(b);
    this.buildCamp(b, inner);
    this.buildCass(b);
    this.buildZoo(b);
    this.buildPark(b);
    b.build(R); inner.build(R, false);
  }

  // ---------------- the harbour (origin) ----------------
  private buildDock(b: Batch) {
    const R = this.root, o = DK;
    const p = (x: number, y: number, z: number) => V(o[0] + x, o[1] + y, o[2] + z);
    const quay = lam("quay", () => ({ map: tex(planksHD(), 1, 1) }));
    b.add(ground(-600, 600, -600, 6, 0, 6), quay);
    b.add(boxGeo(p(-600, -1.4, 5.7), p(600, 0, 6.0)), col("#5a4a3a"));                         // quay edge timber
    for (let x = -40; x <= 40; x += 2.5) b.add(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 8).translate(x, -0.6, 6.05), col("#4a3a2c")); // piles
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1200), lam("sea", () => ({ map: tex(water(), 120, 90), color: "#7fa9c8" })));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -1.2, 606); sea.receiveShadow = true; R.add(sea);
    for (const x of [-6, -3.5, 3.6, 7]) { b.add(new THREE.CylinderGeometry(0.22, 0.26, 0.5, 10).translate(x, 0.25, 5.5), col("#2e2e33")); }
    // bollards with life rings, crates, a stack of kitbags on the quay
    for (const [x, z] of [[-4.5, 4.8], [5.4, 4.6]]) b.add(new THREE.TorusGeometry(0.32, 0.08, 8, 20).translate(x, 0.75, z), col("#e2453c"));
    for (const [x, z, s] of [[-6.5, 2.5, 0.8], [-6.9, 3.3, 0.7], [6.2, 1.5, 0.9], [-13, 1, 1.0], [-14, 2.2, 0.8]]) b.add(box(x, s / 2, z, s, s, s), lam("crateW", () => ({ map: crateHD() })));
    // harbour sheds and a crane far down the quay
    for (let i = 0; i < 8; i++) { const x = -70 + i * 20 + rnd(i) * 6, w = 12 + rnd(i, 2) * 6, hh = 6 + rnd(i, 3) * 4; b.add(boxGeo(V(x - w / 2, 0, -40 - rnd(i, 4) * 20), V(x + w / 2, hh, -28 - rnd(i, 4) * 20)), col(["#b8a58a", "#9e8f7c", "#c9b18f"][i % 3])); }
    // NO ANIMALS sign on a post at the foot of the gangplank, facing -z (the camera side)
    b.add(box(-1.15, 0.85, 1.42, 0.09, 1.7, 0.09), col("#5a4030"));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.45), flat("noanimals", () => ({ map: noAnimalsTex() })));
    sign.position.set(-1.15, 1.8, 1.36); sign.rotation.y = Math.PI; R.add(sign);
    b.add(box(-1.15, 1.8, 1.4, 0.76, 0.49, 0.04), col("#3a2a1e"));
    // the notice board (shot 15)
    for (const x of [2.35, 3.45]) b.add(box(x, 1.1, 1.52, 0.1, 2.2, 0.1), col("#5a4030"));
    const nb = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), flat("notice", () => ({ map: noticeTex() })));
    nb.position.set(2.9, 1.75, 1.46); nb.rotation.y = Math.PI; R.add(nb);
    b.add(box(2.9, 1.75, 1.5, 1.26, 0.96, 0.05), col("#4a3324"));
    // the troopship (moves in shots 16 / 34)
    const S = this.ship, sb = new Batch(), hull = lam("hull", () => ({ map: tex(hullHD(), 3, 1) }));
    sb.add(boxGeo(V(-SHIP.x, -3, SHIP.z0), V(SHIP.x, SHIP.deck, SHIP.z1)), hull);
    sb.add(new THREE.CylinderGeometry(8, 8, SHIP.deck + 3, 24, 1, false, 0, Math.PI).rotateY(Math.PI / 2).scale(1.6, 1, 1).translate(SHIP.x, SHIP.deck / 2 - 1.5, (SHIP.z0 + SHIP.z1) / 2), hull); // bow
    sb.add(boxGeo(V(-SHIP.x, SHIP.deck - 0.05, SHIP.z0), V(SHIP.x, SHIP.deck, SHIP.z1)), col("#9a8a72"));
    sb.add(boxGeo(V(-16, SHIP.deck, 13), V(14, SHIP.deck + 6, 23)), lam("deckhouse", () => ({ map: tex(deckHouseHD(), 3, 1) })));
    sb.add(boxGeo(V(-8, SHIP.deck + 6, 14.5), V(6, SHIP.deck + 9, 21.5)), lam("deckhouse2", () => ({ map: tex(deckHouseHD(), 1, 1) })));
    sb.add(new THREE.CylinderGeometry(2.4, 2.6, 9, 20).translate(-1, SHIP.deck + 12, 18), col("#2f3236"));
    sb.add(new THREE.CylinderGeometry(2.45, 2.45, 1.6, 20).translate(-1, SHIP.deck + 15.6, 18), col("#c4202c"));
    for (const x of [-30, 26]) sb.add(new THREE.CylinderGeometry(0.25, 0.3, 16, 8).translate(x, SHIP.deck + 8, 18), col("#5a5048"));
    for (let x = -SHIP.x; x <= SHIP.x; x += 1.5) sb.add(box(x, SHIP.deck + 0.55, SHIP.z0 + 0.15, 0.06, 1.1, 0.06), col("#e9e5da"));
    sb.add(box(0, SHIP.deck + 1.1, SHIP.z0 + 0.15, SHIP.x * 2, 0.07, 0.07), col("#e9e5da"));
    sb.build(S); R.add(S);
    // the gangplank from the quay (0, 0, 1) to the deck
    const len = Math.hypot(SHIP.deck, SHIP.z0 + 0.4 - 1), ang = Math.atan2(SHIP.deck, SHIP.z0 + 0.4 - 1);
    const gb = new Batch(), wood = lam("plankW", () => ({ map: tex(planksHD(), 0.3, 1.5) }));
    gb.add(box(0, 0.06, len / 2, 1.2, 0.12, len), wood);
    for (const x of [-0.6, 0.6]) { gb.add(box(x, 1.0, len / 2, 0.06, 0.06, len), col("#e9e5da")); for (let z = 0.5; z < len; z += 1.4) gb.add(box(x, 0.5, z, 0.05, 1.0, 0.05), col("#e9e5da")); }
    gb.build(this.plank); this.plank.position.set(0.05, 0, 1); this.plank.rotation.x = -ang; R.add(this.plank);
  }

  // ---------------- the Iranian road (x = +2000) ----------------
  private buildRoad(b: Batch) {
    const o = RD, p = (x: number, y: number, z: number) => V(o[0] + x, y, o[2] + z);
    const sand = lam("roadSand", () => ({ map: tex(groundHD("road", "#d9b98a", "#b8946a", "#ecd3a8", "#9a8a5a"), 1, 1) }));
    b.add(ground(o[0] - 600, o[0] + 600, -600, 600, 0, 7), sand); macro(b, o[0], o[2], "#8a6a48"); clutter(b, o[0], 0.8, 14, 520, 11, "#a08a6a", "#8a9050", 3.6, [[o[0], -3.9, 2.6]]); sandbags(b, o[0] - 3.2, 2.6, 4, 0.3); sandbags(b, o[0] + 3.6, 3.0, 3, -0.5);
    b.add(ground(o[0] - 600, o[0] + 600, -6.4, -1.3, 0.015, 8), lam("road", () => ({ map: tex(groundHD("roadbed", "#b8946a", "#93714e", "#c9a67a", "#93714e", true), 1, 1.57) })));
    for (let i = 0; i < 6; i++) addTruck(b, mat4(o[0] - 22 + i * 8.6, 0, -3.9, 0), true);
    for (let i = 0; i < 12; i++) { const x = o[0] - 60 + i * 12; b.add(box(x, 3.5, -8.5, 0.16, 7, 0.16), col("#6a4a30")); b.add(box(x, 6.6, -8.5, 0.1, 0.1, 1.4), col("#6a4a30")); }
    for (const dz of [-0.6, 0.6]) b.add(box(o[0], 6.7, -8.5 + dz, 144, 0.02, 0.02), col("#3a3a3a"));
    for (let i = 0; i < 70; i++) { const x = (rnd(i, 5) - 0.5) * 90, z = (rnd(i, 6) - 0.5) * 70; if (z > -7 && z < 3 && Math.abs(x) < 25) continue; if (i % 3) bush(b, o[0] + x, z, 0.3 + rnd(i, 8) * 0.5, ["#8a9050", "#9a9a5a", "#7a7a42"][i % 3]); else b.add(new THREE.DodecahedronGeometry(0.3 + rnd(i, 7) * 0.7).scale(1, 0.6, 1).translate(o[0] + x, 0.15, z), col("#a88a64")); }
    for (const [x, z] of [[-3.5, 1.2], [3.2, 1.6], [-2.8, 1.9]]) bush(b, o[0] + x, z, 0.35, "#8a9050");
    for (const [x, z] of [[-5.2, -0.6], [-4.6, -0.2], [5.4, -0.4]]) b.add(box(o[0] + x, 0.25, z, 0.5, 0.5, 0.4), lam("crateW", () => ({ map: crateHD() })));
    barrel(b, o[0] + 4.6, -1.0); barrel(b, o[0] + 5.2, -0.7);
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI * 0.98 + (i / 21) * Math.PI * 0.96, d = 110 + rnd(i, 1) * 260, hgt = 30 + rnd(i, 2) * (d > 250 ? 110 : 55), rad = 60 + rnd(i, 3) * 90;
      mountain(b, o[0] + Math.cos(a) * d, o[2] + Math.sin(a) * d, rad, hgt, i, d > 250 ? 2 : i % 2, d > 250 ? 0.28 : 0);
    }
  }

  // ---------------- the camp (x = -2000): tents, washing line; tent interior, shower hut, command tent ----------------
  private buildCamp(b: Batch, inner: Batch) {
    const R = this.root, o = CP;
    const sand = lam("campSand", () => ({ map: tex(groundHD("camp", "#e3c896", "#c4a474", "#f2dcb0", "#9a9a5a"), 1, 1) }));
    b.add(ground(o[0] - 600, o[0] + 600, -600, 1200, 0, 7), sand); macro(b, o[0], o[2], "#9a7a50"); macro(b, HU[0], HU[2], "#9a7a50", 120); macro(b, TN[0], TN[2], "#9a7a50", 60);
    clutter(b, o[0], 0, 14, 600, 21, "#a8946e", "#8a9050", 3.6);
    clutter(b, HU[0], HU[2] + 2.5, 10, 420, 31, "#a8946e", "#8a9050", 3.0, [[HU[0], HU[2], 2.2]]);
    sandbags(b, HU[0] + 2.8, HU[2] + 3.2, 3, -0.6); sandbags(b, HU[0] - 3.4, HU[2] + 1.0, 3, 1.3);
    const can = lam("tentCan", () => ({ map: tex(canvasHD(), 2, 1) }));
    const tent = (x: number, z: number, w = 3.2, d = 4, hgt = 2.3, ry = 0) => {
      b.add(tentGeo(w, d, hgt).rotateY(ry).translate(x, 0, z), can);
      const m = mat4(x, 0, z, ry);
      b.add(box(0, 0.7, d / 2 + 0.02, 0.8, 1.4, 0.02), col("#3a3020"), m);
      for (const s2 of [-1, 1]) for (const e of [-1, 1]) b.add(box(s2 * (w / 2 + 0.6), 0.15, e * d * 0.35, 0.05, 0.3, 0.05), col("#5a4030"), m);
    };
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) tent(o[0] - 15 + i * 5.5, -8 - j * 6.5);
    for (let i = 0; i < 3; i++) tent(o[0] + 8 + i * 5.5, 6 + i * 2, 3.2, 4, 2.3, 0.3);
    for (const [x, z, ry] of [[-8.5, -2, 0.2], [7, -2.5, -0.3], [9.5, 1.5, 1.2]] as const) tent(o[0] + x, z, 3.2, 4, 2.3, ry);
    b.add(new THREE.CylinderGeometry(0.05, 0.06, 7, 8).translate(o[0] + 2.5, 3.5, -6.5), col("#d9d4c6"));
    b.add(box(o[0] + 3.25, 6.6, -6.5, 1.4, 0.4, 0.02), col("#f4f1ea")); b.add(box(o[0] + 3.25, 6.2, -6.5, 1.4, 0.4, 0.02), col("#d4213d"));
    sandbags(b, o[0] - 4.5, 2.5, 6, 0.3); sandbags(b, o[0] + 5.5, 3.2, 5, -0.4);
    for (const [x, z] of [[-2.4, -1.6], [-2.0, -1.2], [-2.2, -1.4], [5.8, -1.5]]) b.add(box(o[0] + x, 0.25, z, 0.5, 0.5, 0.4), lam("crateW", () => ({ map: crateHD() })));
    for (const [x, z] of [[4.5, -0.8], [4.9, -1.2], [-3.4, 0.5]]) barrel(b, o[0] + x, z);
    addTruck(b, mat4(o[0] + 9, 0, -5, 0.4), true);
    for (let i = 0; i < 18; i++) { const x = (rnd(i, 9) - 0.5) * 60, z = (rnd(i, 10) - 0.5) * 50; if (Math.abs(x) < 12 && Math.abs(z) < 8) continue; bush(b, o[0] + x, z, 0.3 + rnd(i, 11) * 0.4, "#8a9050"); }
    for (let i = 0; i < 14; i++) { const a = -Math.PI * 0.95 + (i / 13) * Math.PI * 0.9, d = 160 + rnd(i, 12) * 200, hh = 30 + rnd(i, 13) * 60; const mx = Math.cos(a) * d, mz = Math.sin(a) * d, mr = 70 + rnd(i, 14) * 80; if (Math.hypot(mx - (TN[0] - o[0]), mz - TN[2]) < mr * 1.3 + 10) continue; mountain(b, o[0] + mx, o[2] + mz, mr, hh * 1.3, i + 3, d > 260 ? 2 : i % 2, d > 260 ? 0.25 : 0); }
    // washing line of khaki shirts
    for (const x of [-4, 3]) b.add(box(o[0] + x, 1.0, -3.5, 0.08, 2.0, 0.08), col("#5a4030"));
    b.add(box(o[0] - 0.5, 1.85, -3.5, 7, 0.02, 0.02), col("#e9e5da"));
    for (let i = 0; i < 6; i++) b.add(boxGeo(V(o[0] - 3.4 + i * 1.1, 1.2, -3.52), V(o[0] - 2.8 + i * 1.1, 1.85, -3.5)), col(["#b5a06e", "#c7ae80", "#a99566"][i % 3]));
    // ---- TN: tent interior (cots, crates, lantern) ----
    const t = TN, tc = lam("tentIn", () => ({ map: tex(canvasHD("tentIn", "#d9c49a"), 2, 1), side: THREE.DoubleSide }));
    for (const [x0, z0, x1, z1] of [[-3.2, -2.6, 3.2, -2.56], [-3.2, 2.56, 3.2, 2.6], [-3.2, -2.6, -3.16, 2.6], [3.16, -2.6, 3.2, 2.6]])
      inner.add(boxGeo(V(t[0] + x0, 0, t[2] + z0), V(t[0] + x1, 2.0, t[2] + z1)), tc); // open-topped walls (shot 6 looks down)
    const roofG = new THREE.CylinderGeometry(3.7, 3.7, 5.2, 3, 1, true).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.5, 1).translate(t[0], 2.0 + 0.5 * 1.85 * 0.5 - 0.05, t[2]);
    const roof = new THREE.Mesh(roofG, tc); roof.receiveShadow = true; R.add(roof); this.tentRoof = roof;
    for (const x of [-1.8, -0.6, 0.6, 1.8]) {
      inner.add(box(t[0] + x, 0.42, t[2] + 0.05, 0.7, 0.06, 2.0), col("#7d7a4a"));
      for (const dx of [-0.32, 0.32]) for (const dz of [-0.95, 1.0]) inner.add(box(t[0] + x + dx, 0.2, t[2] + dz, 0.05, 0.4, 0.05), col("#5a4030"));
      inner.add(box(t[0] + x, 0.5, t[2] - 0.8, 0.5, 0.1, 0.3), col("#e9e2cf"));
    }
    for (const [x, z] of [[-2.7, 1.9], [2.6, -2.0], [2.7, 1.7]]) inner.add(box(t[0] + x, 0.25, t[2] + z, 0.5, 0.5, 0.5), lam("crateW", () => ({ map: crateHD() })));
    this.lantern(V(t[0] - 2.7, 1.2, t[2] + 1.9));
    inner.add(boxGeo(V(t[0] - 3.1, 0.004, t[2] - 2.5), V(t[0] + 3.1, 0.012, t[2] + 2.5)), lam("gsheet", () => ({ map: tex(canvasHD("gsheet", "#7d7454"), 3, 2) })));
    for (const [x, z, c] of [[-1.2, -1.35, "#6e6a44"], [0.0, 1.45, "#7a6e4a"], [1.2, -1.4, "#6a6440"], [-2.4, 0.2, "#7a6e4a"], [2.4, 0.6, "#6e6a44"]] as const)
      inner.add(new THREE.CapsuleGeometry(0.16, 0.3, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.8, 1).translate(t[0] + x, 0.14, t[2] + z), col(c)); // kit bags
    for (const [x, z] of [[-1.2, 1.3], [0.0, -1.3], [1.2, 1.35], [2.4, -1.2]] as const) for (const dx of [-0.07, 0.07])
      inner.add(box(t[0] + x + dx, 0.05, t[2] + z, 0.1, 0.1, 0.26), col("#3a2a1e")); // boots
    for (const [x, z] of [[-0.6, -1.5], [0.6, 1.5], [1.8, -1.55]] as const) inner.add(new THREE.CylinderGeometry(0.08, 0.07, 0.06, 12).translate(t[0] + x, 0.04, t[2] + z), col("#8e959a")); // mess tins
    // ---- HU: corrugated tin shower hut, door on +z ----
    const hu = HU, tin = lam("tin", () => ({ map: tex(tinHD(), 1, 1), side: THREE.DoubleSide }));
    const W2 = 1.5, D2 = 1.6, H2 = 2.5;
    inner.add(boxGeo(V(hu[0] - W2, 0, hu[2] - D2), V(hu[0] + W2, H2, hu[2] - D2 + 0.04), 1.6), tin);
    inner.add(boxGeo(V(hu[0] - W2, 0, hu[2] - D2), V(hu[0] - W2 + 0.04, H2, hu[2] + D2), 1.6), tin);
    inner.add(boxGeo(V(hu[0] + W2 - 0.04, 0, hu[2] - D2), V(hu[0] + W2, H2, hu[2] + D2), 1.6), tin);
    inner.add(boxGeo(V(hu[0] - W2, 0, hu[2] + D2 - 0.04), V(hu[0] - 0.35, H2, hu[2] + D2), 1.6), tin);
    inner.add(boxGeo(V(hu[0] + 0.55, 0, hu[2] + D2 - 0.04), V(hu[0] + W2, H2, hu[2] + D2), 1.6), tin);
    inner.add(boxGeo(V(hu[0] - 0.35, 2.05, hu[2] + D2 - 0.04), V(hu[0] + 0.55, H2, hu[2] + D2), 1.6), tin);
    inner.add(boxGeo(V(hu[0] - W2 - 0.1, H2 + 0.12, hu[2] - D2 - 0.1), V(hu[0] + W2 + 0.1, H2 + 0.16, hu[2] + D2 + 0.1)), tin); // roof with a steam gap
    inner.add(boxGeo(V(hu[0] - W2, 0.0, hu[2] - D2), V(hu[0] + W2, 0.05, hu[2] + D2)), lam("hutFloor", () => ({ map: tex(planksHD(), 1, 1) })));
    // tub
    inner.add(new THREE.CylinderGeometry(0.72, 0.6, 0.55, 28, 1, true).translate(hu[0] - 0.3, 0.32, hu[2] - 0.35), lam("tub", () => ({ color: "#aeb6bc", side: THREE.DoubleSide })));
    inner.add(new THREE.TorusGeometry(0.72, 0.05, 8, 32).rotateX(Math.PI / 2).translate(hu[0] - 0.3, 0.6, hu[2] - 0.35), col("#c9d0d4"));
    inner.add(new THREE.CircleGeometry(0.7, 28).rotateX(-Math.PI / 2).translate(hu[0] - 0.3, 0.52, hu[2] - 0.35), col("#eaf4fb"));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; inner.add(new THREE.SphereGeometry(0.04 + 0.02 * rnd(i, 3), 10, 8).translate(hu[0] - 0.3 + Math.cos(a) * 0.58, 0.6, hu[2] - 0.35 + Math.sin(a) * 0.58), col("#ffffff")); }
    // bucket shower over the tub (moved with this.bucket) + chain
    const bk = new Batch();
    bk.add(new THREE.CylinderGeometry(0.22, 0.16, 0.3, 16).translate(0, 0, 0), col("#8e959a"));
    bk.add(box(0.2, -0.3, 0, 0.012, 0.35, 0.012), col("#4a4a4a"));
    bk.add(box(0, 0.3, 0, 0.02, 0.4, 0.02), col("#4a4a4a"));
    bk.build(this.bucket); this.bucket.position.set(hu[0] - 0.15, 2.25, hu[2] - 0.75); R.add(this.bucket);
    // door, hinged at x = -0.35
    const db = new Batch(); db.add(boxGeo(V(0, 0, -0.03), V(0.9, 2.05, 0.03)), lam("door", () => ({ map: tex(planksHD(), 0.3, 1) })));
    db.add(box(0.78, 1.0, 0.06, 0.06, 0.06, 0.06), col("#c9a13a"));
    db.build(this.door); this.door.position.set(hu[0] - 0.35, 0, hu[2] + D2); R.add(this.door);
    this.lantern(V(hu[0] + 0.85, 2.0, hu[2] + D2 + 0.25));
    for (let i = 0; i < 4; i++) tent(hu[0] - 8 + i * 5.2, hu[2] - 9, 3.2, 4);
    for (const [x, z] of [[-6, 3], [6.5, 2.5]] as const) tent(hu[0] + x, hu[2] + z, 3.2, 4, 2.3, 1.4);
    barrel(b, hu[0] + 2.0, hu[2] + 1.0, "#6a6e70"); barrel(b, hu[0] + 2.1, hu[2] + 0.3, "#6a6e70");
    b.add(box(hu[0] - 2.2, 0.25, hu[2] + 2.4, 1.4, 0.08, 0.4), col("#7a5a3a")); for (const dx of [-0.6, 0.6]) b.add(box(hu[0] - 2.2 + dx, 0.12, hu[2] + 2.4, 0.08, 0.24, 0.35), col("#5a4030"));
    b.add(box(hu[0] - 2.5, 1.0, hu[2] + 0.4, 0.06, 2.0, 0.06), col("#5a4030")); b.add(box(hu[0] - 2.5, 1.95, hu[2] - 0.6, 0.02, 0.02, 2.0), col("#e9e5da"));
    b.add(box(hu[0] - 2.52, 1.6, hu[2] - 0.3, 0.02, 0.7, 0.5), col("#e9e2cf")); b.add(box(hu[0] - 2.52, 1.65, hu[2] - 1.0, 0.02, 0.6, 0.45), col("#c7ae80"));

    // ---- CM: command tent (map board, table, desk, typewriter) ----
    const m = CM, mc = lam("cmdIn", () => ({ map: tex(canvasHD("cmdIn", "#cdb98e"), 2, 1), side: THREE.DoubleSide }));
    inner.add(boxGeo(V(m[0] - 3.6, 0, m[2] - 3.0), V(m[0] + 3.6, 2.6, m[2] + 3.2)), mc);
    inner.add(boxGeo(V(m[0] - 3.7, 2.6, m[2] - 3.1), V(m[0] + 3.7, 2.68, m[2] + 3.3)), mc);
    inner.add(boxGeo(V(m[0] - 3.5, 0, m[2] - 2.9), V(m[0] + 3.5, 0.03, m[2] + 3.1)), lam("rug", () => ({ map: tex(canvasHD("rug", "#8a6a44"), 2, 2) })));
    inner.add(box(m[0] + 0.3, 1.75, m[2] - 2.92, 2.6, 1.7, 0.06), col("#6a4a30"));
    const map = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), flat("medmap", () => ({ map: medMapTex() })));
    map.position.set(m[0] + 0.3, 1.75, m[2] - 2.88); R.add(map);
    inner.add(box(m[0] + 0.25, 0.82, m[2] - 1.2, 1.6, 0.06, 0.9), lam("table", () => ({ map: tex(planksHD(), 0.5, 0.3) })));
    for (const dx of [-0.72, 0.72]) for (const dz of [-0.38, 0.38]) inner.add(box(m[0] + 0.25 + dx, 0.4, m[2] - 1.2 + dz, 0.06, 0.8, 0.06), col("#5a4030"));
    inner.add(box(m[0] - 1.45, 0.76, m[2] - 0.62, 1.3, 0.05, 0.7), lam("table", () => ({ map: tex(planksHD(), 0.5, 0.3) })));
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.3, 0.3]) inner.add(box(m[0] - 1.45 + dx, 0.38, m[2] - 0.62 + dz, 0.05, 0.76, 0.05), col("#5a4030"));
    // typewriter + ink pad + lamp
    inner.add(box(m[0] - 1.55, 0.86, m[2] - 0.62, 0.42, 0.14, 0.32), col("#26262a"));
    inner.add(box(m[0] - 1.55, 0.95, m[2] - 0.74, 0.46, 0.06, 0.08), col("#3a3a40"));
    for (let i = 0; i < 12; i++) inner.add(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 8).translate(m[0] - 1.71 + (i % 6) * 0.06, 0.935, m[2] - 0.55 + Math.floor(i / 6) * 0.05), col("#e9e5da"));
    inner.add(box(m[0] - 0.85, 0.8, m[2] - 0.5, 0.14, 0.03, 0.1), col("#2a2a6a"));
    inner.add(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8).translate(m[0] - 0.95, 1.0, m[2] - 0.85), col("#3a3a40"));
    this.lantern(V(m[0] - 0.95, 1.25, m[2] - 0.85), 0.07);
    inner.add(box(m[0] - 1.8, 0.24, m[2] - 1.08, 0.46, 0.48, 0.42), lam("crateW", () => ({ map: crateHD() })));
  }
  private lantern(p: THREE.Vector3, r = 0.1) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshBasicMaterial({ color: hdr(2.4, 1.6, 0.7) }));
    m.position.copy(p); m.layers.set(NOINK); this.root.add(m); this.lanterns.push(m);
  }

  // ---------------- Monte Cassino (z = +2000) ----------------
  private buildCass(b: Batch) {
    const o = CS, P = (x: number, y: number, z: number) => V(o[0] + x, o[1] + y, o[2] + z);
    b.add(ground(-600, 600, o[2] - 600, o[2] + 600, 0, 7), lam("cassDirt", () => ({ map: tex(groundHD("cass", "#9c8466", "#7d6650", "#b49c7c", "#7a7a4a"), 1, 1) }))); macro(b, o[0], o[2], "#5e4a38"); clutter(b, o[0], o[2], 16, 650, 41, "#7a6a5a", "#7a7a4a", 3.8, [[o[0] + 4.8, o[2] - 3.2, 4.2], [o[0] + 4.6, o[2] + 0.4, 1.2]]);
    b.add(ground(-30, 30, o[2] - 1.2, o[2] + 1.6, 0.015, 8), lam("cassPath", () => ({ map: tex(groundHD("cassPath", "#8a6e52", "#6e5640", "#a08466", "#6e5640", true), 1, 2.86) })));
    const rock = lam("greyRock", () => ({ map: greyRockHD() }));
    for (let i = 0; i < 90; i++) {
      const a = rnd(i, 1) * Math.PI * 2, d = 6 + rnd(i, 2) * 70, r = 0.4 + rnd(i, 3) * (d > 20 ? 4 : 1.2);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if ((z > -5 && z < 3 && Math.abs(x) < 12) || (Math.abs(x) < 8 && z > 8 && z < 34)) continue;
      b.add(new THREE.DodecahedronGeometry(r).scale(1, 0.7, 1).translate(o[0] + x, r * 0.3, o[2] + z), rock);
    }
    // the mountain (flat-topped) with the long ruined monastery on the summit
    b.add(new THREE.CylinderGeometry(34, 140, 92, 28, 4).translate(o[0] + 10, 46, o[2] - 190), lam("cassMtn", () => ({ map: tex(mountainHD("cass", "#8a7a66", "#5e5244", "#a89880"), 4, 1) })));
    mountain(b, o[0] - 150, o[2] - 230, 160, 75, 1, 3); mountain(b, o[0] + 180, o[2] - 240, 170, 85, 2, 3);
    mountain(b, o[0] + 20, o[2] - 420, 260, 150, 3, 2, 0.3); mountain(b, o[0] - 260, o[2] - 400, 200, 130, 4, 2, 0.3); mountain(b, o[0] + 300, o[2] - 380, 220, 120, 5, 2, 0.28);
    const mon = lam("monastery", () => ({ map: tex(monasteryTex(), 4, 1) })), mon2 = lam("monastery2", () => ({ map: tex(monasteryTex(), 1, 1) }));
    b.add(boxGeo(P(-16, 91, -205), P(36, 103, -180)), mon);
    b.add(boxGeo(P(-12, 103, -200), P(-2, 109, -186)), mon2); b.add(boxGeo(P(14, 103, -202), P(22, 112, -184)), mon2); b.add(boxGeo(P(28, 103, -199), P(33, 106, -188)), mon2);
    b.add(boxGeo(P(-16, 103, -205), P(36, 104, -203)), col("#a8392e"));
    // supply truck (rear toward the path), crates, sandbags, broken trees, gun pits
    addTruck(b, mat4(o[0] + 1.4, 0, o[2] - 3.2, 0));
    const cr = lam("crateW", () => ({ map: crateHD() }));
    for (let i = 0; i < 6; i++) b.add(box(o[0] + 1.9 + (i % 3) * 0.55, 1.4 + Math.floor(i / 3) * 0.4, o[2] - 3.2 + (i % 2 ? 0.3 : -0.3), 0.5, 0.38, 0.4), cr);
    for (let i = 0; i < 5; i++) b.add(box(o[0] - 3 + (i % 3) * 0.52, 0.19 + Math.floor(i / 3) * 0.38, o[2] - 2.6, 0.5, 0.38, 0.4), cr);
    sandbags(b, o[0] - 6.5, o[2] - 2.0, 6, 0.2); sandbags(b, o[0] + 9.5, o[2] - 4, 8, -0.1, 3); sandbags(b, o[0] - 4, o[2] + 4.5, 5, 0.5);
    for (let i = 0; i < 10; i++) { const x = (rnd(i, 21) - 0.5) * 50, z = -6 - rnd(i, 22) * 30, hh = 2 + rnd(i, 23) * 4; b.add(new THREE.CylinderGeometry(0.1, 0.22, hh, 6).rotateZ((rnd(i, 24) - 0.5) * 0.3).translate(o[0] + x, hh / 2, o[2] + z), col("#4a3a2e")); }
    for (const [x, z, w] of [[-9, -8, 5], [11, -10, 4], [-14, 6, 3]] as const) b.add(boxGeo(P(x - w / 2, 0, z - 0.3), P(x + w / 2, 1.2 + rnd(x) * 1.4, z + 0.3)), lam("monastery2", () => ({ map: tex(monasteryTex(), 1, 1) })));
    for (let i = 0; i < 8; i++) b.add(box(o[0] - 12 + i * 3, 0.5, o[2] - 7, 0.06, 1.0, 0.06), col("#3a3a3a"));
    b.add(box(o[0] - 1.5, 0.75, o[2] - 7, 21, 0.02, 0.02), col("#3a3a3a"));
    // the growing stack at the end of the path (shot 28)
    for (let i = 0; i < 12; i++) {
      const mm = new THREE.Mesh(box(0, 0, 0, 0.5, 0.38, 0.4), cr); mm.position.set(o[0] + 4.1 + (i % 3) * 0.52, 0.19 + Math.floor(i / 3) * 0.38, o[2] + 0.4);
      mm.castShadow = mm.receiveShadow = true; this.root.add(mm); this.stack.push(mm);
    }
    for (const x of [8.5, 12.5]) {
      b.add(new THREE.CylinderGeometry(0.12, 0.16, 3.2, 10).rotateZ(-1.2).translate(o[0] + x, 1.3, o[2] - 7.5), col("#4d5236"));
      b.add(box(o[0] + x - 0.6, 0.6, o[2] - 7.5, 1.4, 1.0, 1.2), col("#5f6438"));
      for (const s2 of [-1, 1]) b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 14).rotateX(Math.PI / 2).translate(o[0] + x - 0.6, 0.5, o[2] - 7.5 + s2 * 0.7), col("#26262a"));
    }
  }

  // ---------------- the zoo (z = -2000) ----------------
  private buildZoo(b: Batch) {
    const o = ZO;
    b.add(ground(-600, 600, o[2] - 600, o[2] + 600, 0, 30), lam("zooGrass", () => ({ map: tex(grassHD(), 60, 60), color: "#b8c8a0" })));
    b.add(boxGeo(V(-12, 0, o[2] - 8.5), V(12, 2.6, o[2] - 7.5)), lam("zooWall", () => ({ map: tex(stoneHD("zooStone", ["#a9a8a2", "#9e9c95", "#b3b1aa", "#94928b"], "#7a7872"), 6, 1) })));
    const iron = col("#222226");
    for (let x = -10; x <= 10; x += 0.18) b.add(box(x, 0.75, o[2], 0.03, 1.5, 0.03), iron);
    for (const y of [0.15, 1.35]) b.add(box(0, y, o[2], 20.2, 0.05, 0.05), iron);
    for (let x = -10; x <= 10; x += 0.18) b.add(new THREE.ConeGeometry(0.035, 0.1, 6).translate(x, 1.55, o[2]), iron);
    for (let i = 0; i < 9; i++) b.add(new THREE.DodecahedronGeometry(0.4 + rnd(i, 1) * 0.6).scale(1.3, 0.7, 1).translate((rnd(i, 2) - 0.5) * 14, 0.2, o[2] - 2 - rnd(i, 3) * 5), lam("greyRock", () => ({ map: greyRockHD() })));
    // a bare tree behind the wall + city roofs in the mist
    b.add(new THREE.CylinderGeometry(0.2, 0.35, 6, 8).translate(5, 3, o[2] - 10), col("#4a3a2e"));
    b.add(new THREE.SphereGeometry(2.6, 12, 10).translate(5, 6.8, o[2] - 10), col("#7d8a6a"));
  }

  // ---------------- the park and the statue plinth (2000, 0, 2000) ----------------
  private buildPark(b: Batch) {
    const o = PK;
    b.add(ground(o[0] - 600, o[0] + 600, o[2] - 600, o[2] + 600, 0, 30), lam("parkGrass", () => ({ map: tex(grassHD(), 60, 60) })));
    const st = lam("plinth", () => ({ map: tex(stoneHD("plinthStone", ["#bdb4a6", "#b2a99a", "#c6bdaf", "#a89f91"], "#857c70"), 2, 2) }));
    b.add(box(o[0], 0.15, o[2], 2.4, 0.3, 1.6), st);
    b.add(box(o[0], 0.95, o[2], 2.0, 1.3, 1.2), st);
    b.add(box(o[0], 1.55, o[2], 2.2, 0.1, 1.4), st);
    for (let i = 0; i < 14; i++) { const a = rnd(i) * Math.PI * 2, d = 14 + rnd(i, 2) * 40; b.add(new THREE.CylinderGeometry(0.25, 0.4, 5, 8).translate(o[0] + Math.cos(a) * d, 2.5, o[2] + Math.sin(a) * d), col("#4a3a2e")); b.add(new THREE.SphereGeometry(3 + rnd(i, 3) * 2, 12, 10).translate(o[0] + Math.cos(a) * d, 6.5, o[2] + Math.sin(a) * d), col(["#6f8a4a", "#7d9450", "#5f7a40"][i % 3])); }
    for (let i = 0; i < 12; i++) b.add(boxGeo(V(o[0] - 90 + i * 16, 0, o[2] - 160), V(o[0] - 80 + i * 16, 14 + rnd(i, 4) * 16, o[2] - 150)), col(["#9e8f7c", "#b8a58a", "#8a7d74"][i % 3]));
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
    const inside = s.set === "tent" || s.set === "hut" || s.set === "cmd";
    cam.fov = c.fov; cam.near = inside ? 0.04 : 0.1; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L).clone();
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let lit: [number, number, number] = [...L.lit];
    if (id === 28) { // time-lapse: hazy morning -> orange sunset
      const u = lapse(t);
      sunDir.set(Math.cos(Math.PI * (0.15 + 0.7 * u)) * 0.8, 0.15 + 0.5 * Math.sin(Math.PI * (0.15 + 0.7 * u)) * (1 - 0.6 * u), -0.4).normalize();
      lit = [lit[0] * (1 + 0.1 * u), lit[1] * (1 - 0.2 * u), lit[2] * (1 - 0.4 * u)];
    }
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
    if (id === 28) { const u = lapse(t); ["#f6c98a", "#f2b27b", "#d9a08a", "#a9a0b6", "#8a8aa8"].forEach((h, i) => su["c" + i].value.lerp(untone(h), u)); }
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color);
    const FOG: Partial<Record<string, [number, number]>> = { dock: [80, 700], road: [40, 520], camp: [40, 500], cass: [25, 420], zoo: [10, 90], park: [40, 400] };
    const [fn, ff] = inside ? [200, 2000] : FOG[s.set] ?? [100, 1000];
    this.fog.near = fn; this.fog.far = ff;
    scene.fog = this.fog; scene.background = null;
    const cloudy = !inside && s.set !== "badge" && s.light !== "night" && s.light !== "zoo";
    this.clouds.forEach((m, i) => {
      m.visible = cloudy;
      const a = (i / 12) * Math.PI * 2 + 0.3 + t * 0.002, d = 640 + (i % 3) * 60, w = 140 + (i % 4) * 34;
      m.position.set(cam.position.x + Math.cos(a) * d, 260 + (i % 4) * 42, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
    });
    // painted streak clouds low in the sky, the sun disc by day, moon + stars at night (placed around the view direction)
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const yaw = Math.atan2(fwd.z, fwd.x);
    const skyOn = s.set !== "badge" && s.set !== "tent" && s.set !== "cmd", isNight = s.light === "night", dayish = skyOn && !isNight && s.light !== "zoo" && s.light !== "dream";
    const place = (m: THREE.Object3D, az: number, el: number, d: number) => { m.position.set(cam.position.x + Math.cos(az) * Math.cos(el) * d, cam.position.y + Math.sin(el) * d, cam.position.z + Math.sin(az) * Math.cos(el) * d); m.lookAt(cam.position); };
    this.streaks.forEach((m, i) => {
      m.visible = dayish || (skyOn && s.light === "zoo");
      const az = yaw + (i / 18 - 0.5) * 2.6 + (rnd(i, 51) - 0.5) * 0.15 + t * 0.004, el = THREE.MathUtils.degToRad(7 + rnd(i, 52) * 22), w = 90 + rnd(i, 53) * 110;
      place(m, az, el, 950); m.scale.set(w, w / 4, 1);
      (m.material as THREE.MeshBasicMaterial).color.setScalar(s.light === "zoo" ? 0.8 : s.light === "golden" || s.light === "sunset" ? 1.0 : 1.05);
      if (s.light === "golden" || s.light === "sunset") (m.material as THREE.MeshBasicMaterial).color.setRGB(1.05, 0.88, 0.75);
    });
    this.sunDisc.visible = dayish && s.light !== "morning"; place(this.sunDisc, yaw + 0.38, THREE.MathUtils.degToRad(s.light === "golden" || s.light === "sunset" ? 9 : 19), 1000); this.sunDisc.scale.setScalar(s.light === "golden" ? 150 : 110);
    this.moon.visible = this.stars.visible = skyOn && isNight; place(this.moon, yaw - 0.22, THREE.MathUtils.degToRad(11), 1000); this.moon.scale.setScalar(55);
    this.stars.position.copy(cam.position);
    // ---- set dressing that moves ----
    const [sx, sz] = shipOff(id, t);
    this.ship.position.set(sx, 0, sz);
    this.plank.visible = id !== 16 && id !== 34;
    this.tentRoof.visible = id !== 6;
    this.door.rotation.y = -1.9 * hutDoor(id, t);
    const night = s.light === "night";
    for (const l of this.lanterns) (l.material as THREE.MeshBasicMaterial).color.copy(night ? hdr(3.2, 2.0, 0.8) : hdr(1.6, 1.2, 0.7));
    const nStack = id === 28 ? Math.round(lapse(t) * 12) : id > 28 ? 12 : 3;
    this.stack.forEach((m, i) => { m.visible = i < nStack; });
    this.bucket.rotation.z = id === 12 && t > SHOTS[11].a / FPS ? -0.5 * smooth((t - (SHOTS[11].a / FPS + 0.5)) / 0.3) : 0;
    void clamp01; void at; void RD;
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
