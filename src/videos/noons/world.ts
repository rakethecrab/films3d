// The Noons world: one three.js scene holding every set, posed per frame from story.ts (pure function of shot + frame).
// Look machinery from the bridge short: tone-map-inverted sky stops, camera-relative sun frozen per shot, two-tone
// materials (shade.ts), lit character cards (cast.ts), fog = horizon colour.
import * as THREE from "three";
import { Batch, V, lam, col, flat, box, boxGeo, ground, mat4 } from "./geo";
import { ctex, cloudHD, planksHD, beam } from "./paint";
import { sandHD, rockHD, ballastHD, sleeperHD, sidingHD, facadeWest, brickHD, floorHD, dialTex, signTex, mapTex, zoneTex } from "./tex";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, setLight } from "./cast";
import {
  FPS, SHOTS, ShotDef, V3, W, camAt, kickAt, trainZ, smooth, clamp01, lerp, STATION, TOWN, STANDS, PLAT, TRACK_X, CLOCK_WALL_Z, SIX_X, SIX_Y, SIX_MIN,
  SIX_LABEL, BIGCLOCK, MAP_X, TOWER, T1, T2,
} from "./story";

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
/** per-set sun (camera-relative az/el in degrees) */
const SUN_SET: Record<string, { az?: number; el?: number }> = { station: { az: 150, el: 60 }, town: { az: 120, el: 52 }, stands: { az: 150, el: 55 } };
const SUN_SHOT: Record<number, { az?: number; el?: number }> = { 3: { az: 170, el: 70 }, 6: { az: 120, el: 40 }, 14: { az: 70, el: 16 }, 19: { az: 125, el: 22 } };

/** a clock: dial disc + hour/minute hands on a pivot; set(minutes since midnight) */
class Clock {
  g = new THREE.Group(); h: THREE.Object3D; m: THREE.Object3D;
  constructor(parent: THREE.Object3D, at: V3, r: number, label: string, ry = 0, rim = "#2a2630", twoSided = false) {
    this.g.position.set(...at); this.g.rotation.y = ry; parent.add(this.g);
    const dial = flat("dial" + label + rim, () => ({ map: dialTex(label, rim), color: new THREE.Color(0.92, 0.9, 0.86) }));
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.22, 48), col(rim));
    body.rotation.x = Math.PI / 2; body.castShadow = true; body.receiveShadow = true; this.g.add(body);
    const sides = twoSided ? [1, -1] : [1];
    const hands: THREE.Object3D[][] = [[], []];
    for (const s of sides) {
      const face = new THREE.Mesh(new THREE.CircleGeometry(r, 48), dial);
      face.position.z = s * 0.115; if (s < 0) face.rotation.y = Math.PI; this.g.add(face);
      for (const [k, len, w] of [[0, 0.55, 0.075], [1, 0.82, 0.05]] as const) {
        const piv = new THREE.Group(); piv.position.z = s * 0.14; if (s < 0) piv.rotation.y = Math.PI;
        const hand = new THREE.Mesh(new THREE.BoxGeometry(w * r * 2, len * r, 0.03), col("#1e1a22"));
        hand.position.y = (len * r) / 2 - 0.08 * r; piv.add(hand); this.g.add(piv); hands[k].push(piv);
      }
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * r, 0.07 * r, 0.06, 16), col("#c99a3c")); cap.rotation.x = Math.PI / 2; cap.position.z = s * 0.16; this.g.add(cap);
    }
    this.h = new THREE.Group(); this.m = new THREE.Group();
    (this.h as THREE.Group & { list?: THREE.Object3D[] }).userData.list = hands[0]; (this.m as THREE.Group).userData.list = hands[1];
  }
  set(min: number) {
    for (const p of this.h.userData.list as THREE.Object3D[]) p.rotation.z = -((min / 720) * Math.PI * 2);
    for (const p of this.m.userData.list as THREE.Object3D[]) p.rotation.z = -((min / 60) * Math.PI * 2);
  }
}

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private train = new THREE.Group();
  private wheels: THREE.Object3D[] = [];
  private six: Clock[] = []; private big!: Clock; private tower!: Clock; private t1: Clock; private t2: Clock;
  private zones: THREE.Mesh[] = [];
  private boards = new THREE.Group();
  private rig = new THREE.Group();
  private louis!: THREE.Mesh;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor() {
    const R = this.root;
    // ---- sky + light ----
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
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.layers.set(NOINK); m.userData.k = i; this.clouds.push(m); R.add(m);
    }

    const b = new Batch();
    const sand = lam("sand", () => ({ map: sandHD() })), rock = lam("rock", () => ({ map: rockHD() }));
    b.add(ground(-1400, 1400, -1400, 1400, 0, 14), sand);
    this.buildTrack(b, 0, -900, 500);
    this.buildCanyon(b, rock);
    this.buildDesertProps(b);
    this.buildTownlet(b, T1, "SALOON", "#c0453a"); this.buildTownlet(b, T2, "HOTEL", "#3f6fb5");
    this.t1 = new Clock(R, [T1[0] + 2 + 1.55, 7.3, T1[2]], 1.0, "", Math.PI / 2, "#5a3424");
    this.t2 = new Clock(R, [T2[0] + 2 + 1.55, 7.3, T2[2]], 1.0, "", Math.PI / 2, "#5a3424");
    this.buildStands(b);
    this.buildStation(b);
    this.buildTown(b);
    b.build(R);
    this.buildTrain();
    R.add(this.train);
  }

  // ---------------- desert ----------------
  private buildTrack(b: Batch, x: number, z0: number, z1: number) {
    const bal = lam("ballast", () => ({ map: ballastHD() }));
    b.add(boxGeo(V(x - 1.7, 0, z0), V(x + 1.7, 0.2, z1), 3), bal);
    const n = Math.floor((z1 - z0) / 0.68);
    const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.14, 0.24), lam("sleeper", () => ({ map: sleeperHD() })), n);
    for (let i = 0; i < n; i++) sl.setMatrixAt(i, mat4(x, 0.27, z0 + i * 0.68 + 0.3, (rnd(i, 3) - 0.5) * 0.04));
    sl.castShadow = true; sl.receiveShadow = true; this.root.add(sl);
    const rail = twoTone(new THREE.MeshPhongMaterial({ color: "#5a5660", specular: "#c8c0b8", shininess: 50 }), 0.2);
    for (const s of [-0.72, 0.72]) b.add(boxGeo(V(x + s - 0.04, 0.34, z0), V(x + s + 0.04, 0.48, z1)), rail);
  }
  private buildCanyon(b: Batch, rock: THREE.Material) {
    for (const side of [-1, 1]) for (let z = -950, i = 0; z < 520; i++) {
      const d = 32 + rnd(i, side) * 30, h = 18 + rnd(i, 5 + side) * 34, x0 = side * (58 + rnd(i, 9) * 22), w = 26 + rnd(i, 2) * 18;
      const xa = side < 0 ? x0 - w : x0, xb = side < 0 ? x0 : x0 + w;
      b.add(boxGeo(V(xa, 0, z), V(xb, h, z + d), 12), rock);
      if (rnd(i, 4) > 0.35) { const k = 4 + rnd(i, 6) * 6; b.add(boxGeo(V(xa + side * k, h, z + 3), V(xb + side * 2, h + 6 + rnd(i, 8) * 10, z + d - 4), 12), rock); }
      if (rnd(i, 7) > 0.5) b.add(boxGeo(V(side < 0 ? xb : xa - 0.01 - 6, 0, z + 6), V(side < 0 ? xb + 6 : xa, 4 + rnd(i, 11) * 5, z + d * 0.6), 12), rock);
      z += d - 2;
    }
    // far mesas
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, r = 520 + rnd(i, 13) * 260, w = 60 + rnd(i, 14) * 80, h = 40 + rnd(i, 15) * 60;
      const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
      b.add(box(cx, h / 2, cz, w, h, w * 0.7, 20), rock);
      b.add(box(cx + 8, h + 8, cz, w * 0.55, 16, w * 0.4, 20), rock);
    }
  }
  private cactus(b: Batch, x: number, z: number, h: number, k: number) {
    const g = lam("cactus", () => ({ color: "#4f9a4a" }));
    const c = (x0: number, y0: number, z0: number, r: number, l: number, rz = 0) => b.add(new THREE.CylinderGeometry(r, r, l, 10).translate(0, l / 2, 0), g, mat4(x0, y0, z0, 0, 0, rz));
    c(x, 0, z, 0.32 * h / 4, h); b.add(new THREE.SphereGeometry(0.32 * h / 4, 10, 6), g, mat4(x, h, z));
    for (const s of [-1, 1]) if (rnd(k, s + 3) > 0.3) {
      const y = h * (0.35 + rnd(k, s) * 0.25), r = 0.22 * h / 4;
      b.add(new THREE.CylinderGeometry(r, r, 0.9 * h / 4, 8).translate(0, 0.45 * h / 4, 0), g, mat4(x + s * 0.05, y, z, 0, 0, -s * Math.PI / 2));
      c(x + s * 0.9 * h / 4, y - r, z, r, h * 0.35); b.add(new THREE.SphereGeometry(r, 8, 6), g, mat4(x + s * 0.9 * h / 4, y - r + h * 0.35, z));
    }
  }
  private buildDesertProps(b: Batch) {
    const wood = lam("beam", () => ({ map: beam() })), stone = lam("stone", () => ({ color: "#c47a52" }));
    for (let z = -880, i = 0; z < 480; z += 36, i++) {
      b.add(box(5, 3.6, z, 0.22, 7.2, 0.22), wood); b.add(box(5, 6.9, z, 1.9, 0.18, 0.18), wood);
      for (const dx of [-0.8, 0.8]) b.add(box(5 + dx, 7.05, z, 0.08, 0.14, 0.08), col("#e9e2d2"));
    }
    for (let i = 0; i < 150; i++) {
      const s = rnd(i, 1) > 0.5 ? 1 : -1, x = s * (8 + rnd(i, 2) * 46), z = -900 + rnd(i, 3) * 1400;
      if (Math.abs(z - T1[2]) < 22 && x < 0) continue; if (Math.abs(z - T2[2]) < 22 && x < 0) continue; if (Math.abs(x - 5) < 2) continue;
      if (rnd(i, 4) > 0.45) this.cactus(b, x, z, 2.4 + rnd(i, 5) * 3, i);
      else b.add(new THREE.DodecahedronGeometry(0.5 + rnd(i, 6) * 1.4, 0), stone, mat4(x, 0.3, z, rnd(i, 7) * 6, rnd(i, 8), 0));
    }
    // farmer's fence + hay (shot 5)
    for (let k = 0; k < 6; k++) b.add(box(7.0 + k * 1.6, 0.6, 18.6, 0.14, 1.2, 0.14), wood);
    for (const y of [0.45, 0.95]) b.add(box(11, y, 18.6, 9.6, 0.12, 0.06), wood);
    b.add(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 16).rotateZ(Math.PI / 2).translate(13.6, 0.75, 18), lam("hay", () => ({ color: "#e8c05a" })));
  }
  private falseFront(b: Batch, x: number, z: number, faceDir: 1 | -1, w: number, h: number, key: string, sign: string, base: string, signCol: string, axis: "x" | "z" = "x") {
    // body: depth 7 behind the facade; facade = a plane with the painted texture, slightly taller than the body
    const sid = lam("siding" + key, () => ({ map: sidingHD(key, base) }));
    const fac = lam("facade" + key, () => ({ map: facadeWest(key, base, "#f1e3c2", sign, signCol) }));
    if (axis === "x") { // facade faces +-x, spans z
      const xb = x - faceDir * 7;
      b.add(boxGeo(V(Math.min(x, xb), 0, z - w / 2), V(Math.max(x, xb), h * 0.8, z + w / 2), 3), sid);
      const xf = x + faceDir * 0.02, g = faceDir > 0
        ? new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2) : new THREE.PlaneGeometry(w, h).rotateY(-Math.PI / 2);
      b.add(g.translate(xf, h / 2, z), fac);
      b.add(box(x + faceDir * 0.05, h + 0.15, z, 0.3, 0.3, w + 0.3), col("#f1e3c2"));
    } else { // faces +z
      b.add(boxGeo(V(x - w / 2, 0, z - 7), V(x + w / 2, h * 0.8, z), 3), sid);
      b.add(new THREE.PlaneGeometry(w, h).translate(x, h / 2, z + 0.02), fac);
      b.add(box(x, h + 0.15, z + 0.05, w + 0.3, 0.3, 0.3), col("#f1e3c2"));
    }
  }
  private buildTownlet(b: Batch, T: V3, sign: string, signCol: string) {
    const [x, , z] = T;
    this.falseFront(b, x - 8, z - 9, 1, 7, 6.5, sign + "a", sign, "#c98a52", signCol);
    this.falseFront(b, x - 8, z + 9, 1, 7, 5.6, sign + "b", "STORE", "#8fb0c8", "#5a3424");
    // clock tower (dial faces +x toward the track)
    b.add(boxGeo(V(x + 0.5, 0, z - 1.5), V(x + 3.5, 8.6, z + 1.5), 3), lam("sidingtower" + sign, () => ({ map: sidingHD("tower" + sign, "#e9dcc0") })));
    b.add(new THREE.ConeGeometry(2.4, 2.4, 4).rotateY(Math.PI / 4).translate(x + 2, 9.8, z), col("#8a3a2a"));
    // wooden platform by the track
    b.add(boxGeo(V(-9, 0, z - 16), V(-2.2, 0.3, z + 12), 2), lam("planks", () => ({ map: planksHD() })));
    b.add(box(-5.6, 2.5, z + 6, 2.6, 0.7, 0.08), flat("signT" + sign, () => ({ map: signTex(sign === "SALOON" ? "DRY GULCH" : "RED MESA", "#f1e3c2", "#5a2a1a") })));
  }
  private buildStands(b: Batch) {
    const [X] = STANDS, wood = lam("planks", () => ({ map: planksHD() }));
    b.add(boxGeo(V(X - 18, 0, 0.4), V(X + 18, 0.85, 1.8), 2), wood);
    b.add(boxGeo(V(X - 18, 0, 1.8), V(X + 18, 1.55, 3.2), 2), wood);
    b.add(boxGeo(V(X - 18, 0, 3.2), V(X + 18, 2.1, 3.7), 2), wood);
    const names = ["EASTERN", "CENTRAL", "MOUNTAIN", "PACIFIC"], cols = ["#d9534a", "#e8b33a", "#5aa84a", "#4a86d0"];
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.0), flat("zb" + k, () => ({ map: signTex(names[k], cols[k], "#ffffff", 1024, 240, 140) })));
      m.position.set(X + 13.5 - k * 9, 3.4, 3.75); m.rotation.y = Math.PI; this.boards.add(m);
    }
    for (let k = 0; k < 5; k++) b.add(box(X + 18 - k * 9, 2.4, 3.8, 0.2, 4.8, 0.2), col("#7a4f33"));
    this.root.add(this.boards);
  }

  // ---------------- Pittsburgh station ----------------
  private buildStation(b: Batch) {
    const brick = lam("brick", () => ({ map: brickHD() })), floor = lam("floor", () => ({ map: floorHD() })), iron = col("#3d414c");
    const zb = CLOCK_WALL_Z;
    b.add(boxGeo(V(991.6, 0, zb), V(1016, PLAT, 30), 4), floor);
    b.add(box(991.7, PLAT / 2, 5, 0.25, PLAT, 50), col("#e8c45a")); // yellow platform edge
    this.buildTrack(b, TRACK_X, zb, 260);
    b.add(boxGeo(V(976, 0, zb - 1), V(1018, 15, zb), 4), brick);                 // back wall
    b.add(boxGeo(V(1016, 0, zb), V(1018, 15, 30), 4), brick);                    // right wall
    b.add(boxGeo(V(975, 0, zb), V(977, 15, 30), 4), brick);                      // left wall
    for (let z = -14; z <= 26; z += 8) { // arched windows on the right wall (dark glass + cream frame), pillars
      b.add(box(1015.95, 9.5, z, 0.1, 4.2, 3.0), flat("glass", () => ({ color: new THREE.Color("#2c3d63") })));
      b.add(box(1015.9, 7.3, z, 0.14, 0.2, 3.4), col("#f1e3c2"));
      b.add(box(1015.9, 9.5, z, 0.14, 4.4, 0.18), col("#f1e3c2"));
    }
    for (let z = -12; z <= 28; z += 8) b.add(box(993.5, 7, z, 0.5, 14, 0.5), iron);
    for (let z = -16; z <= 28; z += 4) b.add(box(996.5, 14.2, z, 41, 0.35, 0.3), iron);   // roof trusses
    b.add(box(996.5, 14.6, 5, 41, 0.3, 0.3), iron);
    // six clocks + labels + PITTSBURGH sign + timetable board
    SIX_X.forEach((x, k) => {
      this.six.push(new Clock(this.root, [x, SIX_Y, zb + 0.15], 1.35, SIX_LABEL[k]));
      b.add(box(x, SIX_Y - 1.95, zb + 0.06, 2.6, 0.5, 0.1), flat("lab" + k, () => ({ map: signTex(SIX_LABEL[k], "#2a2630", "#f1e3c2", 1024, 200, 120) })));
    });
    b.add(box(1002.5, 10.6, zb + 0.08, 15, 1.7, 0.12), flat("pgh", () => ({ map: signTex("PITTSBURGH", "#7a1f1f", "#f6e7c4", 2048, 240, 170) })));
    b.add(box(1002.5, 3.4, zb + 0.08, 13, 2.6, 0.12), flat("tt", () => ({ map: ctex("timetable", 1024, 256, (g) => {
      g.fillStyle = "#1f2a26"; g.fillRect(0, 0, 1024, 256); g.strokeStyle = "#e9e2d2"; g.lineWidth = 4;
      for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) { g.beginPath(); g.moveTo(30 + c * 200, 40 + r * 36); g.lineTo(30 + c * 200 + 60 + ((r * 7 + c * 3) % 9) * 12, 40 + r * 36); g.stroke(); }
    }) })));
    // benches
    for (const z of [-8, 6, 16]) { b.add(box(1013.2, PLAT + 0.45, z, 0.6, 0.1, 3.2), col("#8a5a3c")); b.add(box(1013.5, PLAT + 0.85, z, 0.1, 0.7, 3.2), col("#8a5a3c")); }
    // the hanging platform clock + its beam and the stationmaster's ladder
    const rb = new Batch();
    rb.add(box(1001.5, 6.55, -3, 10, 0.3, 0.3), iron);
    rb.add(box(1001.5, 5.8, -3, 0.08, 1.4, 0.08), iron);
    this.big = new Clock(this.rig, BIGCLOCK, 0.85, "", 0, "#2a2630", true);
    const lad = col("#a8724a");
    for (const dx of [-0.3, 0.3]) rb.add(boxGeo(V(-0.05, 0, -0.05), V(0.05, 4.2, 0.05)), lad, mat4(1003.1 + dx, PLAT, -2.0, 0, -0.2));
    for (let k = 1; k < 8; k++) rb.add(box(0, 0, 0, 0.6, 0.06, 0.06), lad, mat4(1003.1, PLAT + k * 0.5 * Math.cos(0.2), -2.0 - k * 0.5 * Math.sin(0.2)));
    rb.build(this.rig); this.root.add(this.rig);
    // the map wall + zone overlays
    const map = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 8), flat("map", () => ({ map: mapTex(), color: new THREE.Color(0.95, 0.93, 0.9) })));
    map.rotation.y = -Math.PI / 2; map.position.set(MAP_X, 6.0, -2.2); this.root.add(map);
    b.add(box(MAP_X + 0.1, 6.0, -2.2, 0.1, 8.5, 13.3), col("#5a3424"));
    const bands: [number, number, string][] = [[1420, 1930, "#d9534a"], [1000, 1420, "#e8b33a"], [560, 1000, "#5aa84a"], [90, 560, "#4a86d0"]];
    bands.forEach(([a, c, cc], k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 8), new THREE.MeshBasicMaterial({ map: zoneTex(k, a, c, cc), transparent: true, depthWrite: false, color: new THREE.Color(0.95, 0.93, 0.9) }));
      m.rotation.y = -Math.PI / 2; m.position.set(MAP_X - 0.02 - k * 0.005, 6.0, -2.2); m.visible = false; this.zones.push(m); this.root.add(m);
    });
  }

  // ---------------- main street ----------------
  private buildTown(b: Batch) {
    const [X] = TOWN, plank = lam("planks", () => ({ map: planksHD() }));
    const signs = [["BANK", "#3a5a3a"], ["SALOON", "#8a2a24"], ["GENERAL STORE", "#3a4a7a"], ["BARBER", "#7a3a6a"], ["GOVT OFFICE", "#2a3a5a"], ["HOTEL", "#6a4a2a"], ["SHERIFF", "#5a3a1a"], ["BAKERY", "#8a5a2a"]];
    const bases = ["#c98a52", "#8fb0c8", "#d9b46a", "#a86a7a", "#9aa8a0", "#d0805a", "#b89a6a", "#e0b08a"];
    let k = 0;
    for (const side of [-1, 1] as const) for (let z = 12; z > -58; z -= 9, k++) {
      const x = X + side * 8, s = signs[(k + (side > 0 ? 3 : 0)) % 8];
      const gov = side < 0 && Math.abs(z - -42) < 4.6;
      this.falseFront(b, x, z, side < 0 ? 1 : -1, 8.6, 6 + rnd(k, 1) * 2.2, "t" + k, gov ? "GOVT OFFICE" : s[0], bases[k % 8], gov ? "#2a3a5a" : s[1]);
      // boardwalk + porch roof + posts
      b.add(boxGeo(V(Math.min(x, x - side * 3), 0, z - 4.5), V(Math.max(x, x - side * 3), 0.25, z + 4.5), 2), plank);
      b.add(box(x - side * 1.4, 3.3, z, 3.0, 0.15, 8.8), col("#8a5a3c"));
      for (const dz of [-4, 4]) b.add(box(x - side * 2.8, 1.65, z + dz, 0.18, 3.3, 0.18), col("#6e4a34"));
    }
    // town hall + clock tower at the end of the street
    this.falseFront(b, X, -64, 1, 14, 7.2, "hall", "TOWN HALL", "#e9dcc0", "#7a1f1f", "z");
    b.add(boxGeo(V(X - 2, 7.2, -67.7), V(X + 2, 12.2, -63.8), 3), lam("sidinghallt", () => ({ map: sidingHD("hallt", "#e9dcc0") })));
    b.add(new THREE.ConeGeometry(3.1, 3.2, 4).rotateY(Math.PI / 4).translate(X, 13.8, -65.75), col("#8a3a2a"));
    this.tower = new Clock(this.root, TOWER, 1.45, "", 0, "#5a3424");
    this.louis = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.1), flat("louis", () => ({ map: signTex("LOUISVILLE", "#f1e3c2", "#7a1f1f", 1024, 180, 130) })));
    this.louis.position.set(X, 4.9, -63.9); this.root.add(this.louis);
    // the clockmaker's ladder against the hall
    const lad = col("#a8724a"), lx = X + 1.35, ang = Math.atan2(3.0, 7.0);
    for (const dx of [-0.3, 0.3]) b.add(boxGeo(V(-0.05, 0, -0.05), V(0.05, 7.6, 0.05)), lad, mat4(lx + dx, 0, -60.8, 0, -ang));
    for (let k2 = 1; k2 < 14; k2++) b.add(box(0, 0, 0, 0.6, 0.06, 0.06), lad, mat4(lx, k2 * 0.5 * Math.cos(ang), -60.8 - k2 * 0.5 * Math.sin(ang)));
    // lunch table + plates, bench for the official, barrels, water tower
    b.add(box(X - 0.3, 0.75, -10.3, 2.8, 0.1, 1.0), col("#a8724a"));
    for (const [dx, dz] of [[-0.95, -11.2], [0.9, -11.7]]) { b.add(box(X + dx, 0.4, dz, 0.6, 0.08, 0.6), col("#7a4f33")); b.add(box(X + dx, 0.2, dz, 0.5, 0.4, 0.5), col("#6e4a34")); }
    for (const dx of [-1.2, 1.2]) b.add(box(X - 0.3 + dx, 0.37, -10.3, 0.12, 0.74, 0.8), col("#7a4f33"));
    for (const dx of [-0.95, 0.85]) b.add(new THREE.CylinderGeometry(0.24, 0.2, 0.04, 20).translate(X - 0.3 + dx, 0.82, -10.15), col("#f4f1ea"));
    b.add(box(X - 5.85, 0.45, -44.8, 0.7, 0.1, 2.6), col("#8a5a3c")); b.add(box(X - 6.25, 0.95, -44.8, 0.08, 0.9, 2.6), col("#8a5a3c"));
    for (const dz of [-1.1, 1.1]) b.add(box(X - 5.85, 0.22, -44.8 + dz, 0.6, 0.44, 0.08), col("#6e4a34"));
    for (let i = 0; i < 6; i++) b.add(new THREE.CylinderGeometry(0.4, 0.4, 1.0, 14).translate(X + (i % 2 ? 4.6 : -4.6), 0.75, -20 - i * 6.5), col("#8a5a3c"));
    for (const dx of [-1.5, 1.5]) for (const dz of [-1.5, 1.5]) b.add(box(X + 20 + dx, 5, -30 + dz, 0.3, 10, 0.3), col("#6e4a34"));
    b.add(new THREE.CylinderGeometry(2.6, 2.6, 4, 20).translate(X + 20, 12, -30), lam("tank", () => ({ map: sidingHD("tank", "#9a6a4a") })));
    b.add(new THREE.ConeGeometry(3, 1.4, 20).translate(X + 20, 14.7, -30), col("#6e4a34"));
    for (let i = 0; i < 20; i++) this.cactus(b, X + (rnd(i, 21) > 0.5 ? 1 : -1) * (22 + rnd(i, 22) * 30), -80 + rnd(i, 23) * 110, 2.5 + rnd(i, 24) * 3, i + 300);
  }

  // ---------------- the train ----------------
  private buildTrain() {
    const T = this.train, b = new Batch();
    const black = twoTone(new THREE.MeshPhongMaterial({ color: "#2b2b36", specular: "#9a9aa8", shininess: 40 }), 0.2);
    const brass = twoTone(new THREE.MeshPhongMaterial({ color: "#d9a93a", specular: "#fff0c0", shininess: 60 }), 0.2);
    const red = col("#b8332a"), green = lam("car", () => ({ map: sidingHD("car", "#2f7a52") })), roof = col("#3a2a2a");
    b.add(new THREE.CylinderGeometry(0.95, 0.95, 5.2, 28).rotateX(Math.PI / 2).translate(0, 2.35, 3.0), black);
    for (const z of [1.2, 2.6, 4.0]) b.add(new THREE.CylinderGeometry(0.98, 0.98, 0.14, 28).rotateX(Math.PI / 2).translate(0, 2.35, z), brass);
    b.add(new THREE.CylinderGeometry(1.05, 1.05, 0.9, 28).rotateX(Math.PI / 2).translate(0, 2.35, 0.75), black);
    b.add(new THREE.CylinderGeometry(0.75, 0.3, 1.5, 20).translate(0, 4.1, 1.0), black); // funnel stack
    b.add(new THREE.CylinderGeometry(0.85, 0.85, 0.2, 20).translate(0, 4.9, 1.0), black);
    b.add(new THREE.SphereGeometry(0.45, 16, 10).translate(0, 3.3, 3.2), brass);
    b.add(box(0, 3.0, 1.0 - 0.6, 0.6, 0.55, 0.5), brass);                       // headlamp
    b.add(boxGeo(V(-1.3, 1.25, 5.4), V(1.3, 4.1, 7.9)), red);                  // cab
    b.add(boxGeo(V(-1.5, 4.1, 5.2), V(1.5, 4.35, 8.2)), roof);
    b.add(boxGeo(V(-1.1, 0.9, 0.2), V(1.1, 1.4, 8.0)), red);                   // frame
    b.add(new THREE.ConeGeometry(1.25, 1.1, 4).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4).translate(0, 0.95, -0.2), red); // cowcatcher
    b.add(boxGeo(V(-1.3, 0.9, 8.3), V(1.3, 3.0, 11.5)), black);                 // tender
    b.add(boxGeo(V(-1.45, 0.9, 12.0), V(1.45, 3.6, 24)), green);               // passenger car
    b.add(boxGeo(V(-1.65, 3.6, 11.8), V(1.65, 3.9, 24.2)), roof);
    for (let z = 13; z < 23.5; z += 1.6) for (const s of [-1, 1]) b.add(box(s * 1.47, 2.6, z, 0.04, 0.8, 0.9), flat("win", () => ({ color: new THREE.Color("#f3d98a") })));
    b.build(T);
    const wheel = new THREE.CylinderGeometry(0.75, 0.75, 0.2, 24).rotateZ(Math.PI / 2), small = new THREE.CylinderGeometry(0.42, 0.42, 0.2, 18).rotateZ(Math.PI / 2);
    const wm = col("#b8332a");
    for (const [z, g] of [[3.0, wheel], [4.7, wheel], [6.4, wheel], [1.0, small], [9.0, small], [10.8, small], [13.2, small], [14.6, small], [21.4, small], [22.8, small]] as const)
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(g, wm); const r = g === wheel ? 0.75 : 0.42;
        m.position.set(s * 1.05, r + 0.35, z); m.castShadow = true; this.wheels.push(m); T.add(m);
      }
    T.traverse((o) => { o.castShadow = true; });
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const o = { ...(SUN_SET[s.set] ?? {}), ...(SUN_SHOT[id] ?? {}) };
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
    const c = camAt(id, f), k = kickAt(t);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll + k * 4);
    cam.position.y += k * 2;
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 14, 110);
    if (s.light === "golden") Rr = Math.max(Rr, 45);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 560; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = s.set === "desert" || s.set === "stands" ? 140 : 80; this.fog.far = 1000;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.9)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    // clouds ring the camera's set (drift slowly)
    this.clouds.forEach((m, i) => {
      const a = (i / 12) * Math.PI * 2 + 0.3 + t * 0.002, d = 640 + (i % 3) * 60, w = 140 + (i % 4) * 34;
      m.position.set(cam.position.x + Math.cos(a) * d, 110 + (i % 4) * 42, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4];
    });
    // ---- clocks ----
    const noon = 720;
    this.six.forEach((ck, i) => ck.set(660 + SIX_MIN[i] + t / 60));
    if (id <= 3) this.tower.set(id === 3 ? (t < W(32) - 0.1 ? noon - 2 + (t - W(25)) * 0.6 : noon) : noon - 9);
    else if (id === 17) this.tower.set(noon + 40 + 18 * smooth((t - W(188)) / 1.2));
    else this.tower.set(noon + 15);
    const t2 = noon - 7 + 7 * smooth((t - W(40)) / (W(45) - W(40)));
    this.t1.set(id === 19 ? noon + 330 : id === 4 ? noon + 7 * smooth((t - W(40)) / (W(45) - W(40))) : noon + 3); this.t2.set(id === 19 ? noon + 330 : t2);
    // big platform clock: ticking toward noon, stopped at noon, then set back and struck again
    let bm = noon - 0.6 + (t - W(104)) * 0.25;
    if (id === 11) bm = t < W(111) ? Math.min(noon, bm) : noon;
    if (id === 12) { const u = smooth((t - W(118)) / (W(122) - W(118) - 0.15)); bm = u < 1 ? noon - 52 * Math.sin(Math.PI * Math.min(u, 0.5)) * (1 - u) * 2 : noon; bm = u >= 0.999 ? noon : noon - 14 * (1 - u); }
    this.big.set(bm);
    // ---- map zones (paint in one by one) ----
    this.zones.forEach((m, i) => { m.visible = id === 10 && t >= W(100 + i) - 0.07; });
    this.boards.visible = id === 16;
    this.rig.visible = id >= 10 && id <= 12;
    this.louis.visible = id === 17;
    // ---- train ----
    const tz = trainZ(id, t);
    this.train.visible = tz !== null || id === 8 || id === 9;
    if (tz !== null) {
      this.train.position.set(s.set === "station" ? TRACK_X : 0, 0, tz);
      for (const w of this.wheels) w.rotation.x = -tz / 0.75;
    } else if (id === 8 || id === 9) this.train.position.set(TRACK_X, 0, -6);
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
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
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
