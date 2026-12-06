// The "Betty Lou Oliver" world: one three.js scene holding every set, posed per frame from story.ts (pure function of
// shot + frame). Look machinery from the bridge/noons/pisces shorts: tone-map-inverted sky stops, camera-relative key
// light frozen per shot, two-tone materials (shade.ts), lit character cards (cast.ts), fog = horizon colour.
import * as THREE from "three";
import { Batch, V, lam, col, flat, boxGeo, ground, mat4 } from "./geo";
import { cloudHD } from "./paint";
import { brassHD, checkerHD, shaftHD, marbleHD, doorHD, esbHD, blockHD, dialTex, numTex, signTex, plaqueTex, bigNumTex, buttonTex } from "./ptex";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, setLight } from "./cast";
import { FPS, SHOTS, ShotDef, V3, W, camAt, kickAt, rattleAt, smooth, clamp01, FH, IMPACT, SH, SHW, CAR, SH_TOP, CO, DOOR_A, DOOR_B, DECK, carY, coilAt, planeAt, IMPACT_T, dialAt, stretcherAt, doorsAt } from "./story";

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** per-shot key light overrides (camera-relative az/el, degrees) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 170, el: 55 }, 23: { az: 170, el: 55 }, 5: { az: 160, el: 50 }, 13: { az: 200, el: 60 }, 18: { az: 120, el: 70 }, 3: { az: 150, el: 60 },
  2: { az: 180, el: 30 }, 20: { az: 180, el: 30 }, 11: { az: 140, el: 45 }, 21: { az: 120, el: 45 }, 6: { az: 60, el: 35 }, 7: { az: 60, el: 35 },
};
const hdr = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const TIERS: [number, number, number, number][] = [ // half-x, half-z, from floor, to floor
  [62, 28, 0, 5], [47, 23, 5, 30], [38, 19, 30, 72], [28, 14, 72, 81], [20, 11, 81, 86],
];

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
  // city
  private plane = new THREE.Group(); private props: THREE.Mesh[] = []; private fire!: THREE.Mesh; private sign79!: THREE.Mesh;
  // shaft
  private car = new THREE.Group(); private carLight!: THREE.Mesh; private needle!: THREE.Group; private roofGlow: THREE.Mesh[] = [];
  private carCables!: THREE.Group; private shaftWalls: Record<string, THREE.Mesh> = {}; private numbers = new THREE.Group();
  private coil!: THREE.Mesh; private coilCount = 0; private fallCable!: THREE.Mesh; private topCable!: THREE.Group; private stub!: THREE.Group;
  private carDoors: THREE.Mesh[] = []; private landings = new THREE.Group();
  // corridor
  private leaves: THREE.Mesh[][] = []; private rubble = new THREE.Group(); private stretcher = new THREE.Group(); private lobbyWin!: THREE.Mesh;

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
    const b = new Batch();
    this.buildCity(b);
    this.buildShaft(b);
    this.buildCorridor(b);
    b.build(R);
    this.buildCar(); R.add(this.car);
    this.buildPlane(); R.add(this.plane);
  }

  // ---------------- New York (origin) ----------------
  private buildCity(b: Batch) {
    const R = this.root;
    const asphalt = lam("asphalt", () => ({ color: "#5d6068" }));
    // city ground, with holes where the shaft (x = +600) and the corridor (x = -600) sets sit, so their floors never z-fight it
    for (const [x0, x1, z0, z1] of [[-1500, 1500, -1500, -150], [-1500, 1500, 150, 1500], [-450, 450, -150, 150], [-1500, -750, -150, 150], [750, 1500, -150, 150]])
      b.add(ground(x0, x1, z0, z1, 0, 50), asphalt);
    const esb = lam("esb", () => ({ map: (() => { const t = esbHD(); t.repeat.set(1, 1); return t; })() }));
    for (const [hx, hz, f0, f1] of TIERS) b.add(boxGeo(V(-hx, f0 * FH, -hz), V(hx, f1 * FH, hz), 15), esb);
    // the mooring mast + spire above the 86th floor
    const top = 86 * FH;
    b.add(new THREE.CylinderGeometry(7, 8.5, 16 * FH * 0.55, 8).translate(0, top + 16 * FH * 0.275, 0), esb);
    b.add(new THREE.CylinderGeometry(4, 6, 20, 8).translate(0, top + 16 * FH * 0.55 + 10, 0), col("#c9c3b5"));
    b.add(new THREE.CylinderGeometry(0.4, 1.4, 50, 8).translate(0, top + 16 * FH * 0.55 + 45, 0), col("#d9d4c6"));
    // observation deck parapet on the 86th floor roof
    const par = col("#d6cfc2"), [hx, hz] = [20, 11];
    for (const [x0, z0, x1, z1] of [[-hx, -hz, hx, -hz + 0.4], [-hx, hz - 0.4, hx, hz], [-hx, -hz, -hx + 0.4, hz], [hx - 0.4, -hz, hx, hz]])
      b.add(boxGeo(V(x0, top, z0), V(x1, top + 1.2, z1)), par);
    for (let x = -hx; x <= hx; x += 1.2) b.add(boxGeo(V(x - 0.03, top + 1.2, hz - 0.25), V(x + 0.03, top + 2.6, hz - 0.15)), col("#3a3d44"));
    b.add(boxGeo(V(-hx, top + 2.55, hz - 0.28), V(hx, top + 2.65, hz - 0.12)), col("#3a3d44"));
    // midtown blocks
    const walls = ["#b38a6e", "#9d8f80", "#c2b6a2", "#8a7d74", "#a8a29a", "#c79f7e"];
    const mats = walls.map((w, i) => lam("blk" + i, () => ({ map: (() => { const t = blockHD(String(i), w); return t; })() })));
    for (let i = 0; i < 260; i++) {
      const gx = Math.round((rnd(i, 1) - 0.5) * 30), gz = Math.round((rnd(i, 2) - 0.5) * 30);
      const x = gx * 42, z = gz * 60;
      if (Math.abs(x) < 90 && Math.abs(z) < 70) continue;
      const far = Math.hypot(x, z), h = 20 + rnd(i, 3) * (far < 300 ? 140 : 90) + (rnd(i, 4) > 0.93 ? 110 : 0);
      const w = 14 + rnd(i, 5) * 14, d = 18 + rnd(i, 6) * 22;
      b.add(boxGeo(V(x - w, 0, z - d), V(x + w, h, z + d), 16), mats[i % mats.length]);
      if (rnd(i, 7) > 0.6) b.add(boxGeo(V(x - w * 0.6, h, z - d * 0.6), V(x + w * 0.6, h + 12 + rnd(i, 8) * 20, z + d * 0.6), 16), mats[(i + 2) % mats.length]);
    }
    // fire glow through the broken 79th floor windows + the big floor number
    this.fire = new THREE.Mesh(new THREE.PlaneGeometry(18, 5), new THREE.MeshBasicMaterial({ color: hdr(4, 1.6, 0.4), fog: true }));
    this.fire.position.set(IMPACT[0], IMPACT[1], IMPACT[2] - 0.1); this.fire.rotation.y = Math.PI; this.fire.layers.set(NOINK); this.fire.visible = false; R.add(this.fire);
    this.sign79 = new THREE.Mesh(new THREE.PlaneGeometry(9, 6.75), flat("big79", () => ({ map: bigNumTex(79), fog: false })));
    this.sign79.position.set(IMPACT[0] + 19, IMPACT[1] + 1, IMPACT[2] - 0.15); this.sign79.rotation.y = Math.PI; R.add(this.sign79);
  }

  // ---------------- the B-25 (nose = +z) ----------------
  private buildPlane() {
    const P = this.plane, b = new Batch(), olive = lam("olive", () => ({ color: "#6b6a3e" })), dark = col("#2c2e30"), glass = col("#9ec6d8");
    b.add(new THREE.CylinderGeometry(0.9, 0.55, 15, 14).rotateX(Math.PI / 2), olive);
    b.add(new THREE.SphereGeometry(0.9, 14, 10).scale(1, 1, 1.4).translate(0, 0, 7.6), glass);
    b.add(boxGeo(V(-10.3, -0.1, 0.4), V(10.3, 0.12, 2.6)), olive);                 // wing
    for (const s of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.62, 0.55, 4.2, 12).rotateX(Math.PI / 2).translate(s * 3.2, -0.1, 2.6), olive); // engines
      b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12).rotateX(Math.PI / 2).translate(s * 3.2, -0.1, 4.8), dark);
      b.add(boxGeo(V(s * 3.0 - 0.06, -1.7, 4.95), V(s * 3.0 + 0.06, 1.6, 5.05)), dark);                              // prop blade
      b.add(boxGeo(V(s * 3.65 - 0.05, -0.3, -7.5), V(s * 3.65 + 0.05, 1.9, -6.2)), olive);                          // twin fins
    }
    b.add(boxGeo(V(-4.0, 0.2, -7.6), V(4.0, 0.32, -6.2)), olive);                    // tailplane
    b.add(boxGeo(V(-0.12, 0.85, -0.5), V(0.12, 1.0, 1.0)), dark);
    b.build(P);
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), new THREE.MeshBasicMaterial({ color: "#f1efe6" })); st.position.set(s * 6.5, 0.13, 1.4); st.rotation.x = -Math.PI / 2; P.add(st); }
  }

  // ---------------- the elevator shaft (x = 600) ----------------
  private buildShaft(b: Batch) {
    // eslint-disable-next-line no-param-reassign
    const R = this.root, [sx, , sz] = SH, h = SH_TOP - 0.3;
    const brick = lam("shaftBrick", () => ({ map: (() => { const t = shaftHD(); t.repeat.set(2, 1); return t; })() }));
    const wall = (key: string, min: THREE.Vector3, max: THREE.Vector3) => {
      const m = new THREE.Mesh(boxGeo(min, max, 3, true), brick); m.receiveShadow = true; m.castShadow = false; R.add(m); this.shaftWalls[key] = m;
    };
    wall("xn", V(sx - SHW - 0.3, 0, sz - SHW - 0.3), V(sx - SHW, h, sz + SHW + 0.3));
    wall("xp", V(sx + SHW, 0, sz - SHW - 0.3), V(sx + SHW + 0.3, h, sz + SHW + 0.3));
    wall("zn", V(sx - SHW, 0, sz - SHW - 0.3), V(sx + SHW, h, sz - SHW));
    wall("zp", V(sx - SHW, 0, sz + SHW), V(sx + SHW, h, sz + SHW + 0.3));
    // landing doors on the +z wall (inner face), one per floor; a lit gap under each
    const steel = col("#4a4e56"), gap = flat("gap", () => ({ color: hdr(1.4, 1.2, 0.8) }));
    const outer = b; b = new Batch();
    for (let k = 1; k < 80; k++) {
      const y = k * FH;
      b.add(boxGeo(V(sx - 0.55, y, sz + SHW - 0.04), V(sx + 0.55, y + 2.1, sz + SHW)), steel);
      b.add(boxGeo(V(sx - 0.02, y, sz + SHW - 0.05), V(sx + 0.02, y + 2.1, sz + SHW - 0.04)), col("#1e2024"));
      b.add(boxGeo(V(sx - 0.55, y - 0.03, sz + SHW - 0.045), V(sx + 0.55, y, sz + SHW - 0.04)), gap);
      b.add(boxGeo(V(sx - SHW, y - 0.12, sz + SHW - 0.25), V(sx + SHW, y - 0.04, sz + SHW)), col("#2c2a2e")); // sill
    }
    b.build(this.landings); R.add(this.landings); b = outer;
    // guide rails on the x walls
    for (const s of [-1, 1]) b.add(boxGeo(V(sx + s * (SHW - 0.12) - 0.04, 0, sz - 0.05), V(sx + s * (SHW - 0.12) + 0.04, h, sz + 0.05)), col("#6d7078"));
    // the big floor numbers for the locked-off fall shot (x+ wall, inner face)
    [75, 70, 65, 60, 55, 50, 45, 40, 35, 30, 25].forEach((n, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.875), flat("num" + n, () => ({ map: numTex(n) })));
      m.position.set(sx, 141 - k * 5, sz - SHW + 0.02); this.numbers.add(m);
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.2), flat("lampW", () => ({ color: hdr(3, 2.6, 1.8) })));
      lamp.position.set(sx, 141 - k * 5 + 0.75, sz - SHW + 0.03); lamp.layers.set(NOINK); this.numbers.add(lamp);
    });
    R.add(this.numbers);
    // pit: concrete floor, two buffer springs
    b.add(boxGeo(V(sx - SHW, -0.2, sz - SHW), V(sx + SHW, 0, sz + SHW)), col("#6c6a66"));
    for (const s of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.16, 0.18, 0.12, 12).translate(sx + s * 0.55, 0.06, sz - 0.6), col("#2c2e30"));
      for (let k = 0; k < 5; k++) b.add(new THREE.TorusGeometry(0.12, 0.025, 6, 16).rotateX(Math.PI / 2).translate(sx + s * 0.55, 0.16 + k * 0.08, sz - 0.6), col("#c0353a"));
    }
    // the coil of broken cable (a tube along a messy helix; grows with drawRange)
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 900; i++) {
      const a = i * 0.21, r = 0.42 + 0.22 * Math.sin(i * 0.037) + 0.08 * Math.sin(i * 0.31), y = 0.05 + (i / 900) * 0.95 + 0.04 * Math.sin(i * 0.5);
      pts.push(V(sx + 0.05 + Math.cos(a) * r, y, sz + 0.05 + Math.sin(a) * r * 0.9));
    }
    const cg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 2400, 0.028, 6, false);
    this.coil = new THREE.Mesh(cg, col("#2e2c30")); this.coil.castShadow = true; this.coilCount = cg.index!.count; R.add(this.coil);
    this.fallCable = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 6).translate(0, 0.5, 0), col("#2e2c30")); R.add(this.fallCable);
    // machine room at the top: floor, the sheave, the motor, the cables over the sheave
    b.add(boxGeo(V(sx - 4, SH_TOP - 0.3, sz - 4), V(sx + 4, SH_TOP, sz - 0.2)), col("#55524e"));
    b.add(boxGeo(V(sx - 4, SH_TOP - 0.3, sz + 1.5), V(sx + 4, SH_TOP, sz + 4)), col("#55524e"));
    b.add(boxGeo(V(sx - 4, SH_TOP + 4, sz - 4), V(sx + 4, SH_TOP + 4.2, sz + 4)), col("#3a3634"));
    b.add(new THREE.CylinderGeometry(0.95, 0.95, 0.5, 32).rotateZ(Math.PI / 2).translate(sx, SH_TOP + 0.6, sz), col("#7a2a26"));
    b.add(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 16).rotateZ(Math.PI / 2).translate(sx - 0.6, SH_TOP + 0.6, sz), col("#2c2e30"));
    b.add(boxGeo(V(sx - 2.6, SH_TOP, sz - 0.8), V(sx - 1.2, SH_TOP + 1.4, sz + 0.8)), col("#3f5a4a"));
    this.topCable = new THREE.Group(); R.add(this.topCable);
    for (let k = 0; k < 4; k++) {
      const z = -0.12 + k * 0.08;
      const down = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 40, 6).translate(0, -20, 0), col("#2a2830"));
      down.position.set(sx - 0.15 + k * 0.1, SH_TOP + 0.6, sz + 0.95 + z * 0); this.topCable.add(down);
      const over = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.022, 6, 32, Math.PI).rotateY(Math.PI / 2).translate(sx - 0.15 + k * 0.1, SH_TOP + 0.6, sz), col("#2a2830"));
      this.topCable.add(over);
    }
    // the stub that whips up when the cable snaps
    this.stub = new THREE.Group(); this.stub.position.set(sx - 0.05, SH_TOP - 0.6, sz + 0.95);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6).translate(0, 0.6, 0), col("#2a2830")); this.stub.add(st);
    for (let k = 0; k < 6; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 4).translate(0, 0.125, 0), col("#8d8a84")); w.rotation.set((k - 2.5) * 0.25, 0, (k % 3 - 1) * 0.4); this.stub.add(w); }
    R.add(this.stub);
  }

  // ---------------- the car (door on +z), built around its floor centre ----------------
  private buildCar() {
    const G = this.car, b = new Batch(), { hx, hz, h } = CAR;
    const brass = lam("carBrass", () => ({ map: (() => { const t = brassHD(); t.repeat.set(1, 1); return t; })() }));
    const floor = lam("checker", () => ({ map: (() => { const t = checkerHD(); t.repeat.set(1.6, 1.6); return t; })() }));
    const th = 0.04;
    b.add(boxGeo(V(-hx, -0.12, -hz), V(hx, 0, hz)), floor);
    b.add(boxGeo(V(-hx - th, 0, -hz - th), V(hx + th, h, -hz), 0), brass);
    b.add(boxGeo(V(-hx - th, 0, -hz), V(-hx, h, hz), 0), brass);
    b.add(boxGeo(V(hx, 0, -hz), V(hx + th, h, hz), 0), brass);
    b.add(boxGeo(V(-hx, h - 0.42, hz), V(hx, h, hz + th)), brass);            // transom above the door
    b.add(boxGeo(V(-hx - th, h, -hz - th), V(hx + th, h + 0.06, hz + th)), col("#5a3d14")); // ceiling
    b.add(boxGeo(V(-hx - 0.1, h + 0.06, -0.12), V(hx + 0.1, h + 0.32, 0.12)), col("#2c2e30")); // crosshead
    // rail on three walls
    const rail = col("#e2b546");
    b.add(boxGeo(V(-hx + 0.04, 0.88, -hz + 0.04), V(hx - 0.04, 0.93, -hz + 0.09)), rail);
    for (const s of [-1, 1]) b.add(boxGeo(V(s * (hx - 0.065) - 0.025, 0.88, -hz + 0.04), V(s * (hx - 0.065) + 0.025, 0.93, hz - 0.15)), rail);
    // the operator's button panel by the door (+x wall)
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.32), lam("btnplate", () => ({ map: buttonTex() })));
    plate.position.set(hx - 0.005, 1.15, hz - 0.25); plate.rotation.y = -Math.PI / 2; G.add(plate);
    for (let k = 0; k < 6; k++) b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 14).rotateZ(Math.PI / 2).translate(hx - 0.012, 1.24 - (k % 3) * 0.07, hz - 0.29 + Math.floor(k / 3) * 0.08), col(k === 1 ? "#f6e3a0" : "#5a3d14"));
    b.build(G);
    G.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    // door leaves (closed) on the +z wall
    const dm = lam("door", () => ({ map: doorHD() }));
    for (const s of [-1, 1]) { const d = new THREE.Mesh(boxGeo(V(-hx / 2 - 0.01, 0, -0.015), V(hx / 2 + 0.01, h - 0.42, 0.015)), dm); d.position.set(s * hx / 2, 0, hz + 0.02); d.receiveShadow = true; G.add(d); this.carDoors.push(d); }
    // the floor dial above the door, needle
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.34), flat("dialF", () => ({ map: dialTex(), color: new THREE.Color(0.95, 0.92, 0.86) })));
    dial.position.set(0, h - 0.24, hz - 0.012); dial.rotation.y = Math.PI; G.add(dial);
    this.needle = new THREE.Group(); this.needle.position.set(0, h - 0.24 - 0.17 + 0.012, hz - 0.02); this.needle.rotation.y = Math.PI; G.add(this.needle);
    const nd = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.26, 0.006).translate(0, 0.13, 0), col("#1a1a1e")); this.needle.add(nd);
    // ceiling light panel
    this.carLight = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.6), new THREE.MeshBasicMaterial({ color: hdr(2.2, 1.9, 1.3), fog: false }));
    this.carLight.position.set(0, h - 0.005, 0); this.carLight.rotation.x = Math.PI / 2; this.carLight.layers.set(NOINK); G.add(this.carLight);
    // light leaking out of the gaps around the roof (the "lit box" from above)
    for (const [x, z, w, d] of [[0, -hz, 2 * hx, 0.05], [0, hz, 2 * hx, 0.05], [-hx, 0, 0.05, 2 * hz], [hx, 0, 0.05, 2 * hz]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hdr(3.5, 2.8, 1.6), fog: false }));
      m.position.set(x, h + 0.07, z); m.layers.set(NOINK); G.add(m); this.roofGlow.push(m);
    }
    const lampTop = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: hdr(5, 4.2, 2.6), fog: false }));
    lampTop.position.set(0.5, h + 0.12, 0.4); lampTop.layers.set(NOINK); G.add(lampTop); this.roofGlow.push(lampTop);
    // the hoist cables from the crosshead
    this.carCables = new THREE.Group(); G.add(this.carCables);
    for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 300, 6).translate(0, 150, 0), col("#2a2830")); c.position.set(-0.15 + k * 0.1, h + 0.32, 0); this.carCables.add(c); }
  }

  // ---------------- the 80th-floor corridor / lobby (x = -600) ----------------
  private buildCorridor(b: Batch) {
    const R = this.root, [cx, , cz] = CO;
    const mf = lam("marbleF", () => ({ map: (() => { const t = marbleHD("marbleF", "#d9d2c4", "#8d8478"); t.repeat.set(4, 2); return t; })() }));
    const mw = lam("marbleW", () => ({ map: (() => { const t = marbleHD("marbleW", "#c9b99c", "#8a7458"); t.repeat.set(3, 1); return t; })() }));
    b.add(boxGeo(V(cx - 8, -0.2, cz - 2), V(cx + 8, 0, cz + 5)), mf);
    { const xs = [-8, DOOR_A - 0.7, DOOR_A + 0.7, DOOR_B - 0.7, DOOR_B + 0.7, 8];
      for (let k = 0; k < xs.length; k += 2) b.add(boxGeo(V(cx + xs[k], 0, cz - 2.3), V(cx + xs[k + 1], 3.4, cz - 2)), mw);
      for (const d of [DOOR_A, DOOR_B]) b.add(boxGeo(V(cx + d - 0.7, 2.3, cz - 2.3), V(cx + d + 0.7, 3.4, cz - 2)), mw); }
    b.add(boxGeo(V(cx - 8, 0, cz + 5), V(cx + 8, 3.4, cz + 5.3)), mw);
    b.add(boxGeo(V(cx - 8.3, 0, cz - 2.3), V(cx - 8, 3.4, cz + 5.3)), mw);
    b.add(boxGeo(V(cx + 8, 0, cz - 2.3), V(cx + 8.3, 3.4, cz + 5.3)), mw);
    b.add(boxGeo(V(cx - 8.3, 3.4, cz - 2.3), V(cx + 8.3, 3.6, cz + 5.3)), col("#3a2e26"));
    b.add(boxGeo(V(cx - 8, 0, cz - 1.99), V(cx + 8, 0.18, cz - 1.95)), col("#3a2e26"));          // skirting
    b.add(boxGeo(V(cx - 8, 2.95, cz - 1.99), V(cx + 8, 3.05, cz - 1.93)), col("#b8902e"));       // brass cornice band
    // ceiling lamps
    for (const x of [-5, -1.5, 2, 5.5]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.25, 0.12, 16), new THREE.MeshBasicMaterial({ color: hdr(2.4, 2.1, 1.6), fog: false }));
      l.position.set(cx + x, 3.33, cz + 1.4); l.layers.set(NOINK); R.add(l);
    }
    // the two elevators: frame, car interior box behind, two sliding leaves each
    const dm = lam("door", () => ({ map: doorHD() })), frame = col("#8a6420"), brass = lam("carBrass", () => ({ map: brassHD() }));
    for (const [k, dx] of [[0, DOOR_A], [1, DOOR_B]] as const) {
      const x = cx + dx;
      b.add(boxGeo(V(x - 0.85, 0, cz - 2.05), V(x - 0.7, 2.45, cz - 1.92)), frame);
      b.add(boxGeo(V(x + 0.7, 0, cz - 2.05), V(x + 0.85, 2.45, cz - 1.92)), frame);
      b.add(boxGeo(V(x - 0.85, 2.3, cz - 2.05), V(x + 0.85, 2.5, cz - 1.92)), frame);
      b.add(boxGeo(V(x - 0.72, 0, cz - 3.9), V(x + 0.72, 0.02, cz - 2.3)), lam("checker", () => ({ map: checkerHD() })));
      b.add(boxGeo(V(x - 0.75, 0, cz - 3.95), V(x + 0.75, 2.4, cz - 3.9)), brass);
      for (const s of [-1, 1]) b.add(boxGeo(V(x + s * 0.72 - 0.03, 0, cz - 3.95), V(x + s * 0.72 + 0.03, 2.4, cz - 2.3)), brass);
      const lit = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.4), new THREE.MeshBasicMaterial({ color: hdr(2.2, 1.9, 1.3), fog: false }));
      lit.position.set(x, 2.39, cz - 3.1); lit.rotation.x = Math.PI / 2; lit.layers.set(NOINK); R.add(lit);
      const pair: THREE.Mesh[] = [];
      for (const s of [-1, 1]) {
        const d = new THREE.Mesh(boxGeo(V(-0.36, 0, -0.02), V(0.36, 2.3, 0.02)), dm); d.position.set(x + s * 0.35, 0, cz - 2.08); d.receiveShadow = true; d.castShadow = true; R.add(d); pair.push(d);
      }
      this.leaves.push(pair);
      if (k === 1) {
        const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.28), flat("car6", () => ({ map: signTex("CAR 6") })));
        sg.position.set(x, 2.72, cz - 1.9); R.add(sg);
      }
    }
    // the plaque between the doors
    const pq = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), lam("plaque", () => ({ map: plaqueTex() })));
    pq.position.set(cx, 1.45, cz - 1.985); R.add(pq);
    // lobby window (the sunny day), at the corridor's -x end
    this.lobbyWin = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.6), new THREE.MeshBasicMaterial({ color: hdr(2.6, 2.6, 2.4), fog: false }));
    this.lobbyWin.position.set(cx - 7.98, 1.7, cz + 1.5); this.lobbyWin.rotation.y = Math.PI / 2; this.lobbyWin.layers.set(NOINK); R.add(this.lobbyWin);
    // rubble after the blast
    const rb = new Batch();
    for (let i = 0; i < 40; i++) {
      const x = cx - 4 + rnd(i, 1) * 9, z = cz - 1.85 + rnd(i, 2) * 0.9, s = 0.04 + rnd(i, 3) * 0.1;
      rb.add(new THREE.DodecahedronGeometry(s, 0), col(["#c9b99c", "#8d8478", "#5a5450"][i % 3]), mat4(x, s * 0.5, z, rnd(i, 4) * 6, rnd(i, 5), 0));
    }
    rb.add(boxGeo(V(cx - 6, 0, cz + 1), V(cx - 4.6, 0.08, cz + 1.4)), col("#6a5040"));
    rb.build(this.rubble); R.add(this.rubble);
    // the wheeled stretcher (local origin at floor centre, long axis x)
    const sb = new Batch();
    sb.add(boxGeo(V(-1.0, 0.72, -0.3), V(1.0, 0.8, 0.3)), col("#efe9dc"));
    sb.add(boxGeo(V(-1.05, 0.66, -0.32), V(1.05, 0.72, 0.32)), col("#3a3d44"));
    for (const x of [-0.9, 0.9]) for (const z of [-0.26, 0.26]) {
      sb.add(boxGeo(V(x - 0.02, 0.12, z - 0.02), V(x + 0.02, 0.66, z + 0.02)), col("#8d949c"));
      sb.add(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12).rotateX(Math.PI / 2).translate(x, 0.06, z), col("#1e2024"));
    }
    sb.build(this.stretcher); R.add(this.stretcher);
    void ground;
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
    const c = camAt(id, f), k = kickAt(t) + rattleAt(id, t);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll + k * 4);
    const inside = s.set === "car" || s.set === "corr";
    cam.position.y += k * (inside ? 0.25 : s.set === "shaft" ? 0.4 : 3);
    cam.fov = c.fov; cam.near = inside || s.set === "shaft" ? 0.04 : 0.5; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L).clone();
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const cy = carY(id, t), carC = V(SH[0], cy + 1.2, SH[2]);
    const centre = s.set === "car" ? carC : focus;
    const Rr = s.set === "car" ? 2.5 : s.set === "corr" ? 9 : THREE.MathUtils.clamp(dist * 1.15 + 6, 6, 260);
    this.sun.position.copy(centre).addScaledVector(sunDir, 260); this.sun.target.position.copy(centre);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 560; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    let flick = 1;
    if (id === 13) flick = 1 - 0.15 * smooth((t - SHOTS[12].a / FPS - 0.3) / 0.5); // a steady dim, no strobe
    TONE.uLitCol.value.set(L.lit[0] * flick, L.lit[1] * flick, L.lit[2] * flick); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(L.charTint[0] * flick, L.charTint[1] * flick, L.charTint[2] * flick); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color);
    if (s.light === "fog") { this.fog.near = 40; this.fog.far = id === 6 ? 330 : 420; }
    else if (s.light === "shaft" || s.light === "dim") { this.fog.near = id === 4 ? 4 : 6; this.fog.far = id === 4 ? 28 : 60; }
    else if (s.light === "dust") { this.fog.near = 3; this.fog.far = 40; }
    else if (s.set === "city") { untone("#b8d0ec", this.fog.color); this.fog.near = 700; this.fog.far = 2800; }
    else { this.fog.near = 100; this.fog.far = 1000; }
    scene.fog = this.fog; scene.background = null;
    this.clouds.forEach((m, i) => {
      m.visible = s.set === "city" && s.light === "day";
      const a = (i / 12) * Math.PI * 2 + 0.3 + t * 0.002, d = 640 + (i % 3) * 60, w = 140 + (i % 4) * 34;
      m.position.set(cam.position.x + Math.cos(a) * d, 360 + (i % 4) * 42, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
    });
    // ---- city: plane, fire, sign ----
    const pp = planeAt(id, t);
    this.plane.visible = !!pp;
    if (pp) { this.plane.position.set(...pp); this.plane.rotation.set(0.04, -0.05, 0.08 * Math.sin(t * 2)); }
    const hit = id === 7 && t >= IMPACT_T();
    this.fire.visible = hit;
    this.sign79.visible = id === 7;
    // ---- the car ----
    this.car.position.set(SH[0], cy, SH[2]);
    this.car.rotation.set(0, 0, 0);
    this.car.visible = s.set === "car" || s.set === "shaft";
    this.needle.rotation.z = Math.PI / 2 - (Math.PI * (dialAt(id, t) - 1)) / 101;
    const lightOn = id !== 18 && !(id === 17 && t > W(92) + 0.2);
    (this.carLight.material as THREE.MeshBasicMaterial).color.copy(lightOn ? hdr(2.2 * flick, 1.9 * flick, 1.3 * flick) : hdr(0.1, 0.09, 0.08));
    for (const m of this.roofGlow) m.visible = lightOn && (s.set === "shaft");
    // cables: attached on the way down from the top, gone once they snap
    this.carCables.visible = id === 4 || id === 12 || (id <= 3) || id === 5 || id === 23;
    for (const d of this.carDoors) d.visible = s.set === "car" || id === 4 || id === 14 || id >= 16;
    // shaft cutaways + numbers
    this.shaftWalls.xp.visible = !(id === 16 || id === 17);
    this.shaftWalls.zp.visible = this.landings.visible = !(id === 16 || id === 17 || id === 15 || id === 14);
    this.numbers.visible = id === 14;
    const cu = coilAt(id, t);
    this.coil.visible = cu > 0; this.coil.geometry.setDrawRange(0, Math.floor((this.coilCount * cu) / 3) * 3);
    this.fallCable.visible = id === 15;
    if (id === 15) { this.fallCable.position.set(SH[0] + 0.05 + 0.5 * Math.cos(t * 9), 0.2 + cu, SH[2] + 0.05 + 0.45 * Math.sin(t * 9)); this.fallCable.scale.set(1, 40, 1); }
    // machine room: the cable snaps
    const snapped = id === 12 && t >= W(54) - 0.06;
    this.topCable.visible = id === 12;
    this.topCable.children.forEach((m, i) => { if (i % 2 === 0) m.position.y = SH_TOP + 0.6 - (snapped && i === 2 ? (t - W(54)) * 30 : 0); });
    this.stub.visible = id === 12 && snapped;
    if (snapped) { const u = clamp01((t - W(54) + 0.06) / 0.25); this.stub.rotation.set(-2.2 * u + 0.4 * Math.sin(t * 40) * (1 - u), 0, 0.3 * u); }
    // ---- corridor ----
    const dA = doorsAt(id, t);
    this.leaves.forEach((pair, k) => pair.forEach((d, j) => { const o = dA[k]; d.position.x = CO[0] + (k ? DOOR_B : DOOR_A) + (j ? 1 : -1) * (0.35 + 0.68 * o); }));
    this.rubble.visible = s.light === "dust";
    const sp = stretcherAt(id, t);
    this.stretcher.visible = !!sp;
    if (sp) { this.stretcher.position.set(...sp); this.stretcher.rotation.y = id === 10 ? -Math.PI / 2 * smooth((t - SHOTS[9].a / FPS - 0.4) / 1.0) : 0; }
    this.lobbyWin.visible = s.light === "day";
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
    void smooth; void DECK; void this.props;
    return focus;
  }
}
