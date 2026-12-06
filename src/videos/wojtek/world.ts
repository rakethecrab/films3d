// The "Wojtek" world: one three.js scene holding every set, posed per frame from story.ts (pure function of
// shot + frame). Look machinery from the house template: tone-map-inverted sky stops, camera-relative key light frozen
// per shot, two-tone materials (shade.ts), lit character cards (cast.ts), fog = horizon colour.
import * as THREE from "three";
import { Batch, V, lam, col, flat, boxGeo, ground, box } from "./geo";
import { cloudHD, planksHD, grassHD, stoneHD, water } from "./paint";
import { sandHD } from "./tex";
import { hullHD, deckHouseHD, noAnimalsTex, noticeTex, truckDoorTex, oliveTex, canvasHD, tinHD, medMapTex, crateHD, dirtHD, greyRockHD, monasteryTex } from "./ptex";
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
  private clouds: THREE.Mesh[] = [];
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
    const sand = lam("roadSand", () => ({ map: tex(sandHD(), 60, 60), color: "#f0d8b0" }));
    b.add(ground(o[0] - 600, o[0] + 600, -600, 600, 0, 20), sand);
    b.add(ground(o[0] - 600, o[0] + 600, -6.2, -1.4, 0.015, 8), lam("road", () => ({ map: tex(dirtHD("roadDirt", "#b08a5e"), 80, 1) })));
    const olive = lam("oliveT", () => ({ map: oliveTex() })), door = lam("door22", () => ({ map: truckDoorTex() })), tilt = lam("tilt", () => ({ map: tex(canvasHD("tilt", "#7d7a4a"), 1, 1) }));
    for (let i = 0; i < 6; i++) {
      const x = -16 + i * 8.5, z = -3.8;
      b.add(boxGeo(p(x - 1.0, 0.6, z - 1.1), p(x + 1.0, 2.5, z + 1.1)), olive);                                  // cab
      b.add(boxGeo(p(x - 0.6, 1.0, z + 1.1), p(x + 0.6, 2.0, z + 1.11)), door);                                  // door with 22 (faces +z)
      b.add(boxGeo(p(x + 1.0, 0.6, z - 1.2), p(x + 5.6, 1.4, z + 1.2)), olive);                                  // bed
      b.add(new THREE.CylinderGeometry(1.2, 1.2, 4.6, 16, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).translate(o[0] + x + 3.3, 1.4, o[2] + z), tilt);
      b.add(boxGeo(p(x + 1.0, 1.4, z - 1.2), p(x + 5.6, 2.6, z + 1.2)).scale(1, 1, 1), tilt);
      for (const wx of [x - 0.3, x + 2.4, x + 4.6]) for (const wz of [z - 1.15, z + 1.15]) b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14).rotateX(Math.PI / 2).translate(o[0] + wx, 0.5, o[2] + wz), col("#26262a"));
    }
    // tan hills
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI * 0.95 + (i / 15) * Math.PI * 0.9, d = 140 + rnd(i, 1) * 200, hgt = 30 + rnd(i, 2) * 60, rad = 60 + rnd(i, 3) * 90;
      b.add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(rad, hgt, rad * 0.7).translate(o[0] + Math.cos(a) * d, 0, o[2] + Math.sin(a) * d), col(["#c9a77a", "#b8936a", "#d4b48a"][i % 3]));
    }
    for (let i = 0; i < 20; i++) { const x = (rnd(i, 5) - 0.5) * 60, z = -8 - rnd(i, 6) * 30; b.add(new THREE.DodecahedronGeometry(0.3 + rnd(i, 7) * 0.6).translate(o[0] + x, 0.2, z), col("#a88a64")); }
  }

  // ---------------- the camp (x = -2000): tents, washing line; tent interior, shower hut, command tent ----------------
  private buildCamp(b: Batch, inner: Batch) {
    const R = this.root, o = CP;
    const sand = lam("campSand", () => ({ map: tex(sandHD(), 60, 60), color: "#f2e2c0" }));
    b.add(ground(o[0] - 600, o[0] + 600, -600, 1200, 0, 20), sand);
    const can = lam("tentCan", () => ({ map: tex(canvasHD(), 2, 1) }));
    const tent = (x: number, z: number, w = 3, d = 4, hgt = 2.2, ry = 0) => {
      const g = new THREE.CylinderGeometry(w / 2 * 1.15, w / 2 * 1.15, d, 3, 1, false).rotateX(Math.PI / 2).rotateZ(Math.PI / 6 + Math.PI / 2 * 0);
      g.rotateZ(-Math.PI / 6); g.scale(1, hgt / (w / 2 * 1.15 * 1.5), 1); g.translate(0, hgt * 0.33, 0);
      g.rotateY(ry); g.translate(x, 0, z); b.add(g, can);
    };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if (i === 1 && j === 1) continue; tent(o[0] - 9 + i * 6, -9 - j * 7); }
    for (let i = 0; i < 3; i++) tent(o[0] + 8 + i * 5.5, 6 + i * 2, 3, 4, 2.2, 0.3);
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
    this.lantern(V(t[0] + 0.0, 1.85, t[2] + 0.2));
    // ---- HU: corrugated tin shower hut, door on +z ----
    const hu = HU, tin = lam("tin", () => ({ map: tex(tinHD(), 2, 1), side: THREE.DoubleSide }));
    const W2 = 1.5, D2 = 1.6, H2 = 2.5;
    inner.add(boxGeo(V(hu[0] - W2, 0, hu[2] - D2), V(hu[0] + W2, H2, hu[2] - D2 + 0.04)), tin);
    inner.add(boxGeo(V(hu[0] - W2, 0, hu[2] - D2), V(hu[0] - W2 + 0.04, H2, hu[2] + D2)), tin);
    inner.add(boxGeo(V(hu[0] + W2 - 0.04, 0, hu[2] - D2), V(hu[0] + W2, H2, hu[2] + D2)), tin);
    inner.add(boxGeo(V(hu[0] - W2, 0, hu[2] + D2 - 0.04), V(hu[0] - 0.35, H2, hu[2] + D2)), tin);
    inner.add(boxGeo(V(hu[0] + 0.55, 0, hu[2] + D2 - 0.04), V(hu[0] + W2, H2, hu[2] + D2)), tin);
    inner.add(boxGeo(V(hu[0] - 0.35, 2.05, hu[2] + D2 - 0.04), V(hu[0] + 0.55, H2, hu[2] + D2)), tin);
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
    b.add(box(hu[0] + 1.7, 0.4, hu[2] + 5.9, 0.8, 0.8, 0.8), lam("crateW", () => ({ map: crateHD() })));
    for (let i = 0; i < 4; i++) tent(hu[0] - 8 + i * 5.2, hu[2] - 9, 3, 4);
    // ---- CM: command tent (map board, table, desk, typewriter) ----
    const m = CM, mc = lam("cmdIn", () => ({ map: tex(canvasHD("cmdIn", "#cdb98e"), 2, 1), side: THREE.DoubleSide }));
    inner.add(boxGeo(V(m[0] - 3.6, 0, m[2] - 3.0), V(m[0] + 3.6, 2.6, m[2] + 3.2)), mc);
    inner.add(boxGeo(V(m[0] - 3.7, 2.6, m[2] - 3.1), V(m[0] + 3.7, 2.68, m[2] + 3.3)), mc);
    inner.add(boxGeo(V(m[0] - 3.5, 0, m[2] - 2.9), V(m[0] + 3.5, 0.03, m[2] + 3.1)), lam("rug", () => ({ map: tex(canvasHD("rug", "#8a6a44"), 2, 2) })));
    inner.add(box(m[0] + 0.3, 1.75, m[2] - 2.92, 2.6, 1.7, 0.06), col("#6a4a30"));
    const map = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), flat("medmap", () => ({ map: medMapTex() })));
    map.position.set(m[0] + 0.3, 1.75, m[2] - 2.88); R.add(map);
    inner.add(box(m[0] + 0.05, 0.82, m[2] - 1.2, 2.0, 0.06, 0.9), lam("table", () => ({ map: tex(planksHD(), 0.5, 0.3) })));
    for (const dx of [-0.9, 0.9]) for (const dz of [-0.38, 0.38]) inner.add(box(m[0] + 0.05 + dx, 0.4, m[2] - 1.2 + dz, 0.06, 0.8, 0.06), col("#5a4030"));
    inner.add(box(m[0] - 1.45, 0.76, m[2] - 0.62, 1.3, 0.05, 0.7), lam("table", () => ({ map: tex(planksHD(), 0.5, 0.3) })));
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.3, 0.3]) inner.add(box(m[0] - 1.45 + dx, 0.38, m[2] - 0.62 + dz, 0.05, 0.76, 0.05), col("#5a4030"));
    // typewriter + ink pad + lamp
    inner.add(box(m[0] - 1.55, 0.86, m[2] - 0.62, 0.42, 0.14, 0.32), col("#26262a"));
    inner.add(box(m[0] - 1.55, 0.95, m[2] - 0.74, 0.46, 0.06, 0.08), col("#3a3a40"));
    for (let i = 0; i < 12; i++) inner.add(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 8).translate(m[0] - 1.71 + (i % 6) * 0.06, 0.935, m[2] - 0.55 + Math.floor(i / 6) * 0.05), col("#e9e5da"));
    inner.add(box(m[0] - 0.85, 0.8, m[2] - 0.5, 0.14, 0.03, 0.1), col("#2a2a6a"));
    inner.add(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8).translate(m[0] - 2.0, 1.0, m[2] - 0.8), col("#3a3a40"));
    this.lantern(V(m[0] - 1.95, 1.25, m[2] - 0.78), 0.07);
    inner.add(box(m[0] - 1.8, 0.24, m[2] - 1.08, 0.46, 0.48, 0.42), lam("crateW", () => ({ map: crateHD() })));
  }
  private lantern(p: THREE.Vector3, r = 0.1) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshBasicMaterial({ color: hdr(2.4, 1.6, 0.7) }));
    m.position.copy(p); m.layers.set(NOINK); this.root.add(m); this.lanterns.push(m);
  }

  // ---------------- Monte Cassino (z = +2000) ----------------
  private buildCass(b: Batch) {
    const o = CS, P = (x: number, y: number, z: number) => V(o[0] + x, o[1] + y, o[2] + z);
    b.add(ground(-600, 600, o[2] - 600, o[2] + 600, 0, 30), lam("cassDirt", () => ({ map: tex(dirtHD(), 40, 40) })));
    const rock = lam("greyRock", () => ({ map: greyRockHD() }));
    for (let i = 0; i < 60; i++) {
      const a = rnd(i, 1) * Math.PI * 2, d = 6 + rnd(i, 2) * 60, r = 0.4 + rnd(i, 3) * (d > 20 ? 4 : 1.2);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(z + 0.5) < 3.5 && Math.abs(x) < 9) continue;
      b.add(new THREE.DodecahedronGeometry(r).scale(1, 0.7, 1).translate(o[0] + x, r * 0.3, o[2] + z), rock);
    }
    // the mountain with the ruined monastery on top
    b.add(new THREE.ConeGeometry(160, 70, 24).translate(o[0] + 20, 0, o[2] - 300), col("#8a7a66"));
    b.add(new THREE.ConeGeometry(220, 40, 24).translate(o[0] - 140, 0, o[2] - 380), col("#7d705e"));
    b.add(new THREE.ConeGeometry(200, 50, 24).translate(o[0] + 220, 0, o[2] - 360), col("#857563"));
    const mon = lam("monastery", () => ({ map: tex(monasteryTex(), 2, 1) }));
    for (const [x, w, hh] of [[-10, 22, 9], [10, 18, 12], [0, 8, 16], [24, 10, 7]] as const) b.add(boxGeo(P(18 + x - w / 2, 33, -306), P(18 + x + w / 2, 33 + hh, -296)), mon);
    // supply truck, crate stacks, a gun position
    const olive = lam("oliveT", () => ({ map: oliveTex() }));
    b.add(boxGeo(P(1.6, 0.6, -3.0), P(3.6, 2.5, -1.0)), olive);
    b.add(boxGeo(P(3.6, 0.6, -3.1), P(8.4, 1.4, -0.9)), olive);
    for (const [x, z] of [[2.0, -3.05], [2.0, -0.95], [6, -3.15], [6, -0.85], [7.8, -3.15], [7.8, -0.85]]) b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14).rotateX(Math.PI / 2).translate(o[0] + x, 0.5, o[2] + z), col("#26262a"));
    const cr = lam("crateW", () => ({ map: crateHD() }));
    for (let i = 0; i < 6; i++) b.add(box(o[0] + 4 + (i % 3) * 0.55, 1.6 + Math.floor(i / 3) * 0.4, o[2] - 2.0 + (i % 2) * 0.3, 0.5, 0.38, 0.4), cr);
    for (let i = 0; i < 5; i++) b.add(box(o[0] - 3 + (i % 3) * 0.52, 0.19 + Math.floor(i / 3) * 0.38, o[2] - 2.6, 0.5, 0.38, 0.4), cr);
    // the growing stack by the guns (shot 28)
    for (let i = 0; i < 12; i++) {
      const mm = new THREE.Mesh(box(0, 0, 0, 0.5, 0.38, 0.4), cr); mm.position.set(o[0] + 4.4 + (i % 3) * 0.52, 0.19 + Math.floor(i / 3) * 0.38, o[2] - 2.4);
      mm.castShadow = mm.receiveShadow = true; this.root.add(mm); this.stack.push(mm);
    }
    // the guns
    for (const x of [6.5, 10.5]) {
      b.add(new THREE.CylinderGeometry(0.12, 0.16, 3.2, 10).rotateZ(-1.2).translate(o[0] + x, 1.3, o[2] - 5), col("#4d5236"));
      b.add(box(o[0] + x - 0.6, 0.6, o[2] - 5, 1.4, 1.0, 1.2), col("#5f6438"));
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
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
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
