// The Pisces III world: one three.js scene holding every set, posed per frame from story.ts (pure function of shot +
// frame). Look machinery from the bridge/noons shorts: tone-map-inverted sky stops, camera-relative key light frozen per
// shot, two-tone materials (shade.ts), lit character cards (cast.ts), fog = horizon / water colour.
import * as THREE from "three";
import { Batch, V, lam, col, flat, box, boxGeo, ground, mat4 } from "./geo";
import { ctex, cloudHD } from "./paint";
import { steelHD, deckHD, seabedHD, seaRockHD, oceanHD, hullHD, cabinHD, gaugeTex, depthTex, screenTex, noteTex, calTex, subName, frostTex, beamTex, poolTex } from "./ptex";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, setLight, shipZ } from "./cast";
import { FPS, SHOTS, ShotDef, V3, W, camAt, kickAt, smooth, clamp01, lerp, SP, SR, FLOOR_Y, wall, DIR, SURF, SHIPS_X, subPose, curvAt, HATCH_TOP, waterLight } from "./story";

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** per-shot key light overrides (camera-relative az/el, degrees) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 160, el: 40 }, 21: { az: 160, el: 40 }, 2: { az: 120, el: 35 }, 9: { az: 170, el: 45 }, 11: { az: 150, el: 60 }, 12: { az: 200, el: 40 },
  17: { az: 10, el: 80 }, 18: { az: 60, el: 70 }, 19: { az: 160, el: 70 }, 20: { az: 160, el: 70 }, 4: { az: 110, el: 45 }, 13: { az: 120, el: 40 },
};
const DEEP_SKY = LOOK.deep.sky.c, SHALLOW_SKY = ["#3a9cc8", "#47acd4", "#5cc0e0", "#78d2ea", "#9be2f2"];
const mixHex = (a: string, b: string, t: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const hdr = (r: number, g: number, b: number) => new THREE.Color(r, g, b);

/** an instrument: housing + face (texture) + optional needle, mounted on the sphere wall facing the centre */
class Instrument {
  g = new THREE.Group(); face: THREE.Mesh; needle?: THREE.Group;
  constructor(parent: THREE.Object3D, dir: V3, r: number, tex: THREE.Texture, needle = false) {
    this.g.position.set(...wall(dir, 0.1)); this.g.lookAt(...SP); parent.add(this.g);
    const hous = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.18, r * 1.25, 0.12, 40).rotateX(Math.PI / 2), col("#2c3236"));
    hous.position.z = -0.02; hous.castShadow = true; hous.receiveShadow = true; this.g.add(hous);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(r * 1.06, r * 0.08, 10, 40), lam("brassb", () => ({ color: "#c9a13a" })));
    bezel.position.z = 0.045; this.g.add(bezel);
    this.face = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshLambertMaterial({ map: tex }));
    twoTone(this.face.material as THREE.MeshLambertMaterial, 0.6);
    this.face.position.z = 0.042; this.face.receiveShadow = true; this.g.add(this.face);
    if (needle) {
      this.needle = new THREE.Group(); this.needle.position.z = 0.06;
      const n = new THREE.Mesh(new THREE.BoxGeometry(r * 0.07, r * 0.8, 0.012).translate(0, r * 0.32, 0), col("#c0272d"));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.1, r * 0.1, 0.02, 16).rotateX(Math.PI / 2), col("#1e2226"));
      this.needle.add(n, cap); this.g.add(this.needle);
    }
  }
  /** v in 0..1 along the 270-degree scale (0 = low end, bottom left) */
  set(v: number) { if (this.needle) this.needle.rotation.z = -(Math.PI * 0.75 + Math.PI * 1.5 * v) - Math.PI / 2; }
}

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
  // sphere interior
  private gauge!: Instrument; private lampBulb!: THREE.Mesh; private screen!: THREE.Mesh; private note!: THREE.Mesh;
  private calBase!: THREE.Mesh; private calPage!: THREE.Group; private frost!: THREE.Mesh; private lid!: THREE.Group; private portGlass!: THREE.Mesh;
  // exterior
  private sub = new THREE.Group(); private aft!: THREE.Group; private ports: THREE.Mesh[] = []; private subLamp!: THREE.Mesh; private beam!: THREE.Mesh; private pool2!: THREE.Mesh;
  private curv = new THREE.Group(); private cable!: THREE.Mesh; private prop!: THREE.Object3D;
  private ships: THREE.Group[] = [];
  private oceanTop!: THREE.Mesh; private oceanBot!: THREE.Mesh;
  private clouds: THREE.Mesh[] = [];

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
    this.buildSphere(b);
    this.buildFloor(b);
    this.buildSurface(b);
    b.build(R);
    this.buildSub(); R.add(this.sub);
    this.buildCurv(); R.add(this.curv);
  }

  // ---------------- inside the personnel sphere ----------------
  private buildSphere(b: Batch) {
    const R = this.root, [cx, cy, cz] = SP;
    const steel = lam("steel", () => ({ map: (() => { const t = steelHD(); t.repeat.set(6, 3); return t; })() }));
    const gshell = new THREE.SphereGeometry(SR, 72, 40, 0, Math.PI * 2, 0.3, Math.PI - 0.3);
    const nrm = gshell.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, -nrm.getX(i), -nrm.getY(i), -nrm.getZ(i));
    const idx = gshell.index!;
    for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); }
    const shell = new THREE.Mesh(gshell, steel); shell.position.set(cx, cy, cz); shell.receiveShadow = true; shell.castShadow = false; R.add(shell);
    // outer skin (for the hatch view from above, and so no light leaks in from outside)
    const deck = lam("deck", () => ({ map: (() => { const t = deckHD(); t.repeat.set(3, 3); return t; })() }));
    const fy = FLOOR_Y, fr = Math.sqrt(SR * SR - (cy - fy) ** 2);
    b.add(new THREE.CircleGeometry(fr - 0.01, 48).rotateX(-Math.PI / 2).translate(cx, fy, cz), deck);
    // pipes: a ring at hip height, a vertical riser, valve wheels, a control box, a cable loom
    const pipe = lam("pipe", () => ({ color: "#b8452f" })), pipe2 = lam("pipe2", () => ({ color: "#d9c23a" }));
    for (const [y, m] of [[0.75, pipe], [-0.55, pipe2]] as const) {
      const rr = Math.sqrt(SR * SR - y * y) - 0.07;
      b.add(new THREE.TorusGeometry(rr, 0.035, 8, 80).rotateX(Math.PI / 2).translate(cx, cy + y, cz), m);
    }
    for (const [d, c] of [[[-0.95, -0.1, 0.3] as V3, "#c0272d"], [[0.85, -0.25, -0.45] as V3, "#2f6fb5"]] as const) {
      const p = wall(d, 0.12), w = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 24), col(c)); w.position.set(...p); w.lookAt(...SP); R.add(w);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8).rotateX(Math.PI / 2), col("#2c3236")); st.position.set(...p); st.lookAt(...SP); R.add(st);
    }
    const panel = new THREE.Group(); panel.position.set(...wall([-0.15, -0.35, -0.92], 0.12)); panel.lookAt(SP[0], SP[1] - 0.35, SP[2]); R.add(panel);
    const pbox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.16), col("#3d4650")); pbox.castShadow = true; pbox.receiveShadow = true; panel.add(pbox);
    for (let k = 0; k < 5; k++) { const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 12).rotateX(Math.PI / 2), col(["#e8b33a", "#c0272d", "#e9e2d0", "#3fa05a", "#e9e2d0"][k])); kn.position.set(-0.2 + k * 0.1, -0.05, 0.09); panel.add(kn); }
    for (let k = 0; k < 3; k++) { const led = new THREE.Mesh(new THREE.CircleGeometry(0.015, 12), flat("led" + k, () => ({ color: [hdr(3, 0.4, 0.2), hdr(0.3, 2.5, 0.5), hdr(2.5, 2, 0.3)][k] }))); led.position.set(-0.15 + k * 0.15, 0.08, 0.081); panel.add(led); }
    // instruments
    this.gauge = new Instrument(R, DIR.gauge, 0.12, gaugeTex("66 HRS"), true);
    new Instrument(R, DIR.dial, 0.14, depthTex());
    // porthole
    const port = new THREE.Group(); port.position.set(...wall(DIR.port, 0.02)); port.lookAt(...SP); R.add(port);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 12, 40), lam("brassr", () => ({ color: "#b8902e" }))); rim.position.z = 0.02; port.add(rim);
    for (let k = 0; k < 8; k++) { const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), col("#5a5048")); bolt.position.set(Math.cos(k * 0.785) * 0.25, Math.sin(k * 0.785) * 0.25, 0.03); port.add(bolt); }
    this.portGlass = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), new THREE.MeshBasicMaterial({ color: "#0b2a4a", fog: false }));
    this.portGlass.position.z = 0.0; port.add(this.portGlass);
    this.frost = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), new THREE.MeshBasicMaterial({ map: frostTex(), transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.frost.position.z = 0.012; this.frost.layers.set(NOINK); port.add(this.frost);
    // warning screen
    const scr = new THREE.Group(); scr.position.set(...wall(DIR.screen, 0.12)); scr.lookAt(...SP); R.add(scr);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.18), col("#2c3236")); sb.castShadow = true; scr.add(sb);
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.27), new THREE.MeshBasicMaterial({ map: screenTex(true), fog: false }));
    this.screen.position.z = 0.091; scr.add(this.screen);
    // the taped card + the calendar
    this.note = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.27), lam("note", () => ({ map: noteTex() })));
    this.note.position.set(...wall(DIR.card, 0.035)); this.note.lookAt(...SP); this.note.receiveShadow = true; R.add(this.note);
    const cal = new THREE.Group(); cal.position.set(...wall(DIR.cal, 0.04)); cal.lookAt(...SP); R.add(cal);
    this.calBase = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.26), lam("cal3", () => ({ map: calTex(3) }))); cal.add(this.calBase);
    this.calPage = new THREE.Group(); this.calPage.position.set(0, 0.13, 0.006); cal.add(this.calPage);
    const page = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.26).translate(0, -0.13, 0), lam("cal2", () => ({ map: calTex(2) })));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.26).translate(0, -0.13, 0).rotateY(Math.PI), col("#efe6d2"));
    this.calPage.add(page, back);
    // emergency lamp (caged bulb) above the camera side
    const lamp = new THREE.Group(); lamp.position.set(...wall(DIR.lamp, 0.12)); lamp.lookAt(...SP); R.add(lamp);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 20).rotateX(Math.PI / 2), col("#2c3236")); base.position.z = -0.03; lamp.add(base);
    this.lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 12), new THREE.MeshBasicMaterial({ color: hdr(5, 0.5, 0.35), fog: false }));
    this.lampBulb.position.z = 0.06; this.lampBulb.layers.set(NOINK); lamp.add(this.lampBulb);
    for (let k = 0; k < 4; k++) { const bar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.008, 6, 16, Math.PI), col("#1e2226")); bar.rotation.set(0, (k * Math.PI) / 4, Math.PI / 2); bar.position.z = 0.06; lamp.add(bar); }
    // hatch ring + lid (top)
    const hy = cy + SR * Math.cos(0.3), hr = SR * Math.sin(0.3);
    b.add(new THREE.TorusGeometry(hr + 0.03, 0.05, 10, 40).rotateX(Math.PI / 2).translate(cx, hy - 0.03, cz), col("#5d6b64"));
    this.lid = new THREE.Group(); this.lid.position.set(cx - hr - 0.04, hy + 0.04, cz); R.add(this.lid);
    const lidM = new THREE.Mesh(new THREE.CylinderGeometry(hr + 0.06, hr + 0.06, 0.08, 40).translate(hr + 0.04, 0, 0), lam("lid", () => ({ color: "#8a9a92" })));
    lidM.castShadow = true; lidM.receiveShadow = true; this.lid.add(lidM);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 24).rotateX(Math.PI / 2).translate(hr + 0.04, -0.07, 0), col("#c0272d")); this.lid.add(wheel);
  }

  // ---------------- the sea bed (origin) ----------------
  private buildFloor(b: Batch) {
    const bed = lam("seabed", () => ({ map: seabedHD() })), rock = lam("searock", () => ({ map: seaRockHD() }));
    b.add(ground(-160, 160, -160, 160, 0, 9), bed);
    for (let i = 0; i < 90; i++) {
      const a = rnd(i, 1) * Math.PI * 2, r = 6 + rnd(i, 2) * 60, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.3 + rnd(i, 3) * (r > 25 ? 2.6 : 1.0);
      b.add(new THREE.DodecahedronGeometry(s, 0), rock, mat4(x, s * 0.35, z, rnd(i, 4) * 6, rnd(i, 5), 0, 1));
      if (rnd(i, 6) > 0.55) { // a sponge / sea pen next to it
        const h = 0.4 + rnd(i, 7) * 1.2, c = ["#d9774a", "#c95a8a", "#e8b33a", "#6aa86a"][i % 4];
        b.add(new THREE.CylinderGeometry(0.08, 0.16, h, 8).translate(0, h / 2, 0), col(c), mat4(x + s + 0.3, 0, z + 0.2));
      }
    }
    // a few rocky ridges in the fog
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = 45 + rnd(i, 9) * 30;
      b.add(new THREE.DodecahedronGeometry(6 + rnd(i, 10) * 7, 1), rock, mat4(Math.cos(a) * r, 1, Math.sin(a) * r, rnd(i, 11) * 3, 0, 0, 1));
    }
  }

  // ---------------- the surface (x = -600 / ships at -800) ----------------
  private ship(hull: string, key: string) {
    const g = new THREE.Group(), b = new Batch();
    const h = lam("hull" + key, () => ({ map: hullHD(key, hull) })), white = lam("cabin", () => ({ map: cabinHD() })), deckC = col("#b9b3a5");
    b.add(boxGeo(V(-6, -3, -28), V(6, 3.5, 26)), h);
    const bow = new THREE.Shape([new THREE.Vector2(-6, 0), new THREE.Vector2(6, 0), new THREE.Vector2(0, 9)].map((p) => p));
    b.add(new THREE.ExtrudeGeometry(bow, { depth: 6.5, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -3, 26), h);
    b.add(boxGeo(V(-5.9, 3.5, -27.9), V(5.9, 3.6, 30)), deckC);
    b.add(boxGeo(V(-5, 3.6, 4), V(5, 8.5, 16)), white);
    b.add(boxGeo(V(-4, 8.5, 8), V(4, 11, 15)), white);
    b.add(boxGeo(V(-1.2, 8.5, -2), V(1.2, 13, 1.5)), col(hull === "#8a2a24" ? "#f1efe6" : "#e8b33a"));
    b.add(boxGeo(V(-1.25, 12, -2.05), V(1.25, 13, 1.55)), col("#1e2226"));
    b.add(boxGeo(V(-0.15, 11, 11), V(0.15, 17, 11.3)), col("#e9e5da"));         // mast
    for (const s of [-1, 1]) b.add(boxGeo(V(s * 4.6 - 0.35, 3.6, -27), V(s * 4.6 + 0.35, 12, -26.3)), col("#f08a2c")); // A-frame
    b.add(boxGeo(V(-5, 11.6, -27), V(5, 12.4, -26.3)), col("#f08a2c"));
    b.build(g);
    return g;
  }
  private buildSurface(b: Batch) {
    const ocean = lam("ocean", () => ({ map: (() => { const t = oceanHD(); t.repeat.set(60, 60); return t; })() }));
    this.oceanTop = new THREE.Mesh(ground(-1400, -300, -700, 700, 0, 1), ocean); this.oceanTop.receiveShadow = true; this.root.add(this.oceanTop);
    this.oceanBot = new THREE.Mesh(ground(-1400, -300, -700, 700, -0.05, 1), new THREE.MeshBasicMaterial({ color: untone("#9fe0f0"), side: THREE.BackSide }));
    this.root.add(this.oceanBot);
    const support = this.ship("#24407a", "support"); support.position.set(SURF[0] - 15, 0, -8); support.rotation.y = Math.PI; this.root.add(support); this.ships.push(support);
    ["#1f3a6b", "#5d6b7a", "#8a2a24"].forEach((c, k) => { const s = this.ship(c, "r" + k); this.root.add(s); this.ships.push(s); });
    void b;
  }

  // ---------------- PISCES III (front = +z) ----------------
  private buildSub() {
    const S = this.sub, b = new Batch();
    const yel = lam("subyel", () => ({ color: "#f3c11f" })), ora = col("#e8742a"), dark = col("#2c3236"), grey = col("#8d949c");
    b.add(new THREE.SphereGeometry(1.05, 40, 24).translate(0, 1.35, 1.9), yel);
    b.add(boxGeo(V(-1.0, 0.45, -2.6), V(1.0, 2.25, 1.2)), yel);
    b.add(boxGeo(V(-0.7, 2.25, -2.2), V(0.7, 2.55, 0.9)), yel);
    b.add(new THREE.CylinderGeometry(0.32, 0.34, 0.4, 24).translate(HATCH_TOP[0], 2.42, HATCH_TOP[2]), ora);
    b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 24).translate(HATCH_TOP[0], 2.62, HATCH_TOP[2]), dark);
    b.add(new THREE.TorusGeometry(0.36, 0.07, 10, 28).translate(0, 0.85, -2.85), ora);                         // thruster shroud
    for (let k = 0; k < 3; k++) b.add(new THREE.BoxGeometry(0.1, 0.32, 0.04).translate(0, 0.16, 0).rotateZ((k * Math.PI * 2) / 3).translate(0, 0.85, -2.85), dark);
    b.add(boxGeo(V(-0.1, 0.77, -2.85), V(0.1, 0.93, -2.6)), dark);
    for (const s of [-0.78, 0.78]) {
      b.add(boxGeo(V(s - 0.08, 0, -2.5), V(s + 0.08, 0.14, 2.4)), dark);
      for (const z of [-1.8, 0, 1.6]) b.add(boxGeo(V(s - 0.05, 0.14, z - 0.05), V(s + 0.05, 0.6, z + 0.05)), grey);
    }
    b.add(boxGeo(V(-0.95, 0.42, -2.62), V(0.95, 0.5, 1.22)), col("#1e2226"));  // black stripe
    // manipulator arm (front, low)
    b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 10).rotateX(Math.PI / 2.6).translate(-0.6, 0.55, 2.6), grey);
    b.add(boxGeo(V(-0.7, 0.3, 2.95), V(-0.5, 0.45, 3.15)), dark);
    b.build(S);
    // side lettering (unlit)
    for (const s of [-1, 1]) {
      const n = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.4), flat("subname", () => ({ map: subName(), color: new THREE.Color(0.9, 0.9, 0.9) })));
      n.position.set(s * 1.011, 1.75, -0.8); n.rotation.y = s * Math.PI / 2; S.add(n);
    }
    // aft hatch (hinged at its top edge)
    this.aft = new THREE.Group(); this.aft.position.set(0, 2.2, -2.63); S.add(this.aft);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.95, 0.06).translate(0, -0.475, 0), ora); door.castShadow = true; this.aft.add(door);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.85), flat("aftHole", () => ({ color: "#0c1418" }))); hole.position.set(0, 1.72, -2.61); hole.rotation.y = Math.PI; S.add(hole);
    // portholes on the sphere (glow red when the emergency lamp is on inside)
    for (const [x, y, z] of [[0, 0, 1], [-0.55, -0.15, 0.82], [0.55, -0.15, 0.82]] as V3[]) {
      const n = new THREE.Vector3(x, y, z).normalize(), p = n.clone().multiplyScalar(1.06).add(V(0, 1.35, 1.9));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 8, 24), dark); ring.position.copy(p); ring.lookAt(p.clone().add(n)); S.add(ring);
      const gl = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), new THREE.MeshBasicMaterial({ color: "#10161c", fog: true })); gl.position.copy(p); gl.lookAt(p.clone().add(n)); gl.layers.set(NOINK);
      this.ports.push(gl); S.add(gl);
    }
    // lamp + beam
    const lh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 16).rotateX(Math.PI / 2), dark); lh.position.set(0.62, 2.15, 2.35); S.add(lh);
    this.subLamp = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), new THREE.MeshBasicMaterial({ color: hdr(6, 6.5, 6), fog: false })); this.subLamp.position.set(0.62, 2.15, 2.51); this.subLamp.layers.set(NOINK); S.add(this.subLamp);
    this.beam = new THREE.Mesh(new THREE.ConeGeometry(2.4, 11, 32, 1, true).translate(0, -5.5, 0).rotateX(-Math.PI / 2 + 0.32),
      new THREE.MeshBasicMaterial({ map: beamTex(), color: hdr(0.16, 0.22, 0.24), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.beam.position.set(0.62, 2.15, 2.55); this.beam.layers.set(NOINK); S.add(this.beam);
    this.pool2 = new THREE.Mesh(new THREE.PlaneGeometry(6, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex(), color: hdr(0.22, 0.3, 0.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }));
    this.pool2.position.set(0.6, 0.03, 7.0); this.pool2.layers.set(NOINK); this.root.add(this.pool2);
    S.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.layers.isEnabled(NOINK)) { o.castShadow = true; o.receiveShadow = true; } });
  }

  // ---------------- the robot sub (CURV-like: open frame, float on top, lamps, claw) ----------------
  private buildCurv() {
    const C = this.curv, b = new Batch(), wh = col("#e9e5da"), ora = col("#f08a2c"), dark = col("#2c3236");
    const bar = (a: THREE.Vector3, c: THREE.Vector3) => b.add(boxGeo(V(Math.min(a.x, c.x) - 0.05, Math.min(a.y, c.y) - 0.05, Math.min(a.z, c.z) - 0.05), V(Math.max(a.x, c.x) + 0.05, Math.max(a.y, c.y) + 0.05, Math.max(a.z, c.z) + 0.05)), wh);
    for (const x of [-0.8, 0.8]) for (const z of [-1, 1]) bar(V(x, -0.6, z), V(x, 0.4, z));
    for (const y of [-0.6, 0.4]) { for (const x of [-0.8, 0.8]) bar(V(x, y, -1), V(x, y, 1)); for (const z of [-1, 1]) bar(V(-0.8, y, z), V(0.8, y, z)); }
    b.add(boxGeo(V(-0.85, 0.45, -1.05), V(0.85, 0.95, 1.05)), ora);
    b.add(boxGeo(V(-0.5, -0.45, -0.6), V(0.5, 0.15, 0.6)), dark);                          // electronics pod
    for (const s of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 16).rotateX(Math.PI / 2).translate(s * 1.05, 0, -0.6), dark);   // thrusters
      b.add(new THREE.CylinderGeometry(0.13, 0.16, 0.25, 14).rotateX(Math.PI / 2).translate(s * 0.55, 0.25, 0.95), dark); // lamp housings
    }
    b.add(boxGeo(V(-0.06, -1.0, 0.5), V(0.06, -0.55, 0.62)), col("#8d949c"));               // claw arm
    for (const s of [-1, 1]) b.add(boxGeo(V(s * 0.12 - 0.03, -1.05, 0.62), V(s * 0.12 + 0.03, -0.85, 0.98)), col("#8d949c"));
    b.build(C);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), new THREE.MeshBasicMaterial({ color: hdr(6, 6.5, 6), fog: false })); l.position.set(s * 0.55, 0.25, 1.08); l.layers.set(NOINK); C.add(l); }
    C.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.layers.isEnabled(NOINK)) o.castShadow = true; });
    this.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 8).translate(0, 0.5, 0), col("#2a2630")); this.root.add(this.cable);
    this.prop = new THREE.Group();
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
    const c = camAt(id, f), k = kickAt(t);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll + k * 4);
    cam.position.y += k * (s.set === "sphere" ? 0.3 : 2);
    cam.fov = c.fov; cam.near = s.set === "sphere" ? 0.05 : 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L).clone();
    if (s.light === "red") sunDir.applyAxisAngle(V(0, 1, 0), 0.45 * Math.sin(t * 2.3)); // the emergency lamp swings
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = s.set === "sphere" ? 3 : THREE.MathUtils.clamp(dist * 1.15 + 9, 14, 110);
    this.sun.position.copy(s.set === "sphere" ? V(...SP) : focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(s.set === "sphere" ? V(...SP) : focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 560; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    const flick = s.light === "red" ? 0.92 + 0.08 * Math.sin(t * 37) * Math.sin(t * 11) : 1;
    TONE.uLitCol.value.set(L.lit[0] * flick, L.lit[1] * flick, L.lit[2] * flick); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky / water colour, fog ----
    const su = this.skyMat.uniforms;
    const wl = waterLight(id, t);
    const skyC = s.light === "deep" ? DEEP_SKY.map((h, i) => mixHex(h, SHALLOW_SKY[i], wl)) : K.sky.c;
    skyC.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    if (s.light === "deep") { untone(skyC[0], this.fog.color); this.fog.near = 2 + wl * 6; this.fog.far = 48 + wl * 40; }
    else if (s.set === "surface") { untone(L.fog, this.fog.color); this.fog.near = 160; this.fog.far = 1100; }
    else { untone(L.fog, this.fog.color); this.fog.near = 100; this.fog.far = 1000; }
    scene.fog = this.fog; scene.background = null;
    this.clouds.forEach((m, i) => {
      m.visible = s.light === "day";
      const a = (i / 12) * Math.PI * 2 + 0.3 + t * 0.002, d = 640 + (i % 3) * 60, w = 140 + (i % 4) * 34;
      if (id === 17) { // clouds drifting over the open hatch, seen from below
        m.position.set(cam.position.x + Math.cos(a * 3) * (40 + (i % 5) * 40) + t * 3, 260, cam.position.z + Math.sin(a * 3) * (40 + (i % 5) * 40));
        m.scale.set(w * 0.9, w * 0.45, 1); m.rotation.set(Math.PI / 2, 0, 0);
      } else {
        m.position.set(cam.position.x + Math.cos(a) * d, 70 + (i % 4) * 42, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
        m.lookAt(cam.position.x, m.position.y, cam.position.z);
      }
    });
    this.oceanTop.visible = this.oceanBot.visible = s.set === "surface";
    // ---- sphere interior props ----
    const red = s.light === "red";
    (this.lampBulb.material as THREE.MeshBasicMaterial).color.copy(red ? hdr(5 * flick, 0.5, 0.35) : s.light === "cabin" ? hdr(3, 2.9, 2.6) : hdr(0.5, 0.45, 0.4));
    let gv = 66 / 72 + 0.012 * Math.sin(t * 41) + 0.008 * Math.sin(t * 17);
    if (id >= 17 && id <= 20) gv = 0.175 + 0.004 * Math.sin(t * 30);
    this.gauge.set(gv);
    const gm = this.gauge.face.material as THREE.MeshLambertMaterial, gt = id >= 17 && id <= 20 ? gaugeTex("0:12") : gaugeTex("66 HRS");
    if (gm.map !== gt) { gm.map = gt; gm.needsUpdate = true; }
    (this.screen.material as THREE.MeshBasicMaterial).map = id === 5 ? screenTex(Math.floor(t * 4) % 2 === 0) : screenTex(false);
    (this.screen.material as THREE.MeshBasicMaterial).color.setScalar(id === 5 ? 1.6 : 0.8);
    this.note.visible = id >= 10 && id < 21;
    this.calPage.rotation.x = id === 14 ? -2.7 * smooth((t - W(84) + 0.25) / 0.35) : id > 14 && id < 21 ? -2.7 : 0;
    this.calPage.visible = id <= 14 || id === 21;
    (this.frost.material as THREE.MeshBasicMaterial).opacity = id === 12 ? lerp(0.15, 0.95, smooth((t - s.a / FPS) / ((s.b - s.a) / FPS))) : id === 11 || id === 14 ? 0.6 : 0;
    const open = id === 17 ? smooth((t - W(101) - 0.05) / 0.45) : id > 17 && id < 21 ? 1 : 0;
    this.lid.rotation.z = 1.9 * open;
    // ---- the sub, the robot, the cable ----
    const sp = subPose(id, t);
    this.sub.visible = !!sp;
    if (sp) {
      this.sub.position.set(...sp.pos); this.sub.rotation.set(sp.pitch, 0, sp.roll);
      this.aft.rotation.x = sp.aft;
      for (const p of this.ports) (p.material as THREE.MeshBasicMaterial).color.copy(sp.portRed ? hdr(2.2, 0.2, 0.15) : new THREE.Color("#10161c"));
      this.subLamp.visible = this.beam.visible = sp.lamp;
      this.pool2.visible = sp.lamp && sp.pos[1] < 3 && s.set === "floor";
      this.pool2.position.set(sp.pos[0] + 0.6, 0.03, sp.pos[2] + 7);
    } else this.pool2.visible = false;
    const cv = curvAt(id, t);
    this.curv.visible = !!cv;
    if (cv) { this.curv.position.set(...cv); this.curv.rotation.set(0, 0, 0.04 * Math.sin(t * 2)); }
    // cable: from the robot's top up (approach), or from the hatch up (locked / winching)
    const locked = (id === 15 && t >= W(96) - 0.12) || id === 16;
    this.cable.visible = !!cv || locked;
    if (this.cable.visible) {
      const base = locked && sp ? V(sp.pos[0] + HATCH_TOP[0], sp.pos[1] + HATCH_TOP[1], sp.pos[2] + HATCH_TOP[2]) : V(cv![0], cv![1] + 0.95, cv![2]);
      this.cable.position.copy(base); this.cable.scale.set(1, 200, 1);
    }
    // ships
    const sup = this.ships[0]; sup.visible = id === 4; sup.rotation.x = 0.01 * Math.sin(t * 1.3);
    for (let k2 = 1; k2 < 4; k2++) {
      const shp = this.ships[k2]; shp.visible = id === 13;
      shp.position.set(SHIPS_X + [-6, 4, -16][k2 - 1], 0.2 * Math.sin(t * 2 + k2), shipZ(k2 - 1, t)); shp.rotation.set(-0.025 + 0.015 * Math.sin(t * 2.2 + k2), 0, 0.02 * Math.sin(t * 1.7 + k2));
    }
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
    void ctex; void box; void clamp01; void SR; void this.prop;
    return focus;
  }
}
