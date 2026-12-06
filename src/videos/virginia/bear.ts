// Wojtek the bear: a flat front / 3-4 cartoon card in the house style (style lock: bean body, round head, black oval
// eyes with a white highlight, thick black brows, chunky limbs, ink ring). Same 600 x 1000 design canvas as the people
// (soles at y = 975). Adult stands ~705 units (place at scale ~1.3 -> ~2 m), cub ~595 units (scale ~0.35).
import { Pen, INK, mul, blobPts, Blob, thickAngle } from "./toon";

type P2 = [number, number];
export const FUR = "#A87A4F", BELLY = "#D8B58A", PAW = "#6B4A2E", NOSE = "#3B2A20";
const WHITE = "#ffffff", MOUTH = "#5a1e28", TONGUE = "#e86e78";
const SH: [number, number, number] = [0.7, 0.68, 0.78];

export type BearPose = "stand" | "walk" | "sit" | "carry" | "bottle" | "salute" | "tub" | "curl" | "beer" | "wrestle" | "wave" | "lean" | "shell";
export type BearExpr = "happy" | "curious" | "sheepish" | "proud" | "bliss" | "surprised" | "sleep" | "effort" | "calm" | "sad" | "drink";
export type BearOpts = {
  pose?: BearPose; expr?: BearExpr; cub?: boolean; phase?: number; blink?: number; look?: number; facing?: number;
  headTilt?: number; light?: number; cap?: boolean; stripes?: boolean; lift?: number; grey?: boolean; bubbles?: boolean; earsDown?: boolean;
  bronze?: boolean; tilt?: number;
};

const rad = (d: number) => (d * Math.PI) / 180;
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); }
  return out;
};
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2], [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

/** the 25-pounder ammunition crate (front face), centred on (x, y), w x h */
export const crate = (p: Pen, x: number, y: number, w: number, h: number, ol = 6) => {
  const dpt = 0.22 * h; // the lid seen from slightly above, so it reads as a box
  p.poly([[x - w / 2, y - h / 2], [x - w / 2 + dpt * 0.6, y - h / 2 - dpt], [x + w / 2 + dpt * 0.6, y - h / 2 - dpt], [x + w / 2, y - h / 2]], "#b38b58", ol);
  p.poly([[x + w / 2, y - h / 2], [x + w / 2 + dpt * 0.6, y - h / 2 - dpt], [x + w / 2 + dpt * 0.6, y + h / 2 - dpt], [x + w / 2, y + h / 2]], "#7d5b33", ol);
  p.poly([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], "#9a7444", ol);
  for (const k of [-0.25, 0.25]) p.stroke([[x - w / 2, y + k * h], [x + w / 2, y + k * h]], ol * 0.5, "#6e512c");
  p.poly([[x - w / 2, y - h / 2], [x - w / 2 + 0.1 * w, y - h / 2], [x - w / 2 + 0.1 * w, y + h / 2], [x - w / 2, y + h / 2]], "#7d5b33", ol * 0.6);
  p.poly([[x + w / 2 - 0.1 * w, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x + w / 2 - 0.1 * w, y + h / 2]], "#7d5b33", ol * 0.6);
  if (!p.rot) {
    const g = p.g; g.save(); g.fillStyle = "#1c1612"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `900 ${Math.round(h * 0.26)}px "WojCap", "Inter", sans-serif`; g.fillText("25 PDR", x, y - h * 0.06);
    g.font = `800 ${Math.round(h * 0.11)}px "WojCap", "Inter", sans-serif`; g.fillText("HANDLE WITH CARE", x, y + h * 0.22); g.restore();
  }
};
/** brown beer bottle from (x, y) (base) pointing along angle a (deg, 0 = up), length L */
const beerBottle = (p: Pen, x: number, y: number, a: number, L: number, ol: number, glass = "#6b3a1a", label = "#e9dcbc") => {
  const r = rad(a), ux = Math.sin(r), uy = -Math.cos(r), nx = -uy, ny = ux, w = 0.17 * L, nw = 0.07 * L;
  const P = (s: number, d: number): P2 => [x + ux * s * L + nx * d, y + uy * s * L + ny * d];
  p.poly([P(0, -w), P(0.6, -w), P(0.75, -nw), P(1, -nw), P(1, nw), P(0.75, nw), P(0.6, w), P(0, w)], glass, ol);
  p.poly([P(0.12, -w * 0.98), P(0.42, -w * 0.98), P(0.42, w * 0.98), P(0.12, w * 0.98)], label, ol * 0.5);
  p.stroke([P(0.08, -w * 0.5), P(0.55, -w * 0.5)], ol * 0.6, "rgba(255,255,255,0.35)");
};
/** clear vodka bottle with a rag teat (milk inside) */
export const vodkaBottle = (p: Pen, x: number, y: number, a: number, L: number, ol: number) => {
  const r = rad(a), ux = Math.sin(r), uy = -Math.cos(r), nx = -uy, ny = ux, w = 0.2 * L, nw = 0.08 * L;
  const P = (s: number, d: number): P2 => [x + ux * s * L + nx * d, y + uy * s * L + ny * d];
  p.poly([P(0, -w), P(0.62, -w), P(0.78, -nw), P(0.92, -nw), P(0.92, nw), P(0.78, nw), P(0.62, w), P(0, w)], "#dfeef0", ol);
  p.poly([P(0.03, -w * 0.9), P(0.5, -w * 0.9), P(0.5, w * 0.9), P(0.03, w * 0.9)], "#fbf8ef", 0);  // milk
  p.poly([P(0.15, -w), P(0.4, -w), P(0.4, w), P(0.15, w)], "#efe2bf", ol * 0.5);                    // faded label
  p.ell(...P(0.98, 0), nw * 1.6, nw * 1.3, "#e8dcc4", ol * 0.7, 0, 360, a);                           // rag teat
  if (!p.rot) {
    const g = p.g, [cx, cy] = P(0.275, 0); g.save(); g.translate(cx, cy); g.rotate(r - Math.PI / 2); g.fillStyle = "#7a2b24"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `900 ${Math.round(L * 0.11)}px "WojCap", "Inter", sans-serif`; g.fillText("WÓDKA", 0, 0); g.restore();
  }
};

export const bearFront = (p: Pen, o: BearOpts) => {
  const { pose = "stand", expr = "happy", cub = false, phase = 0, blink = 0, look = 0, facing = 0, headTilt = 0, light = rad(-120), lift = 0, tilt = 0 } = o;
  const fur = o.bronze ? "#8a5a2a" : FUR, belly = o.bronze ? "#a8743a" : BELLY, paw = o.bronze ? "#5a3a1c" : PAW, nose = o.bronze ? "#3a2412" : NOSE;
  const muzzleCol = o.grey ? "#d9cfc0" : belly;
  const R = cub ? 150 : 120, BA = cub ? 140 : 160, BB = cub ? 150 : 205, LEG = cub ? 60 : 95, ow = cub ? 13 : 12, sole = 975;
  const thick = thickAngle(light), two = Math.PI * 2;
  const walking = pose === "walk" || (pose === "carry" && phase !== 0);
  const bob = walking ? 9 * Math.cos(2 * two * phase) : 0;
  const seated = pose === "sit" || pose === "bottle" || pose === "tub" || pose === "beer" || pose === "lean";
  const old = p.ol; p.ol = ow * 0.55;
  if (pose === "curl") { curl(p, o, fur, belly, paw, nose, ow, thick, light); p.ol = old; return; }
  const hipY = seated ? sole - 55 : sole - LEG - 10 + bob;
  const bBot = seated ? sole - 20 : hipY + 30, bcx = 300, bcy = bBot - BB, bTop = bcy - BB;
  const hc: P2 = [300 + 6 * facing, bTop - R * 0.5];
  const S = (s: number): P2 => [bcx + s * BA * 0.8, bTop + 0.3 * BB];
  const armW = cub ? 46 : 50;
  // ---- legs + feet ----
  p.rot = null;
  if (seated) {
    for (const s of [-1, 1]) {
      const h: P2 = [300 + s * BA * 0.45, bBot - 30], f: P2 = [300 + s * BA * 0.8, sole - 35];
      if (pose !== "tub") {
        p.line([h, f], fur, armW + 6);
        p.ell(f[0], f[1], 46, 40, paw, ow); // foot sole toward the camera with pads
        p.ell(f[0], f[1] + 6, 22, 18, mul(paw, [1.35, 1.3, 1.25]), 0);
        for (const k of [-1, 0, 1]) p.ell(f[0] + k * 16, f[1] - 24, 8, 7, mul(paw, [1.35, 1.3, 1.25]), 0);
      }
    }
  } else {
    for (const [s, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = walking ? Math.max(0, Math.sin(two * (phase + ph))) * 34 : 0;
      const h: P2 = [300 + s * BA * 0.42, hipY], f: P2 = [300 + s * BA * 0.5, sole - 22 - up];
      p.line([h, f], fur, armW + 10);
      p.ell(f[0] + s * 6, f[1] + 4, 52, 26, paw, ow);
    }
  }
  // ---- arms behind the body ----
  p.rot = tilt ? [rad(tilt), 300, hipY] : null;
  type Arm = { a: P2; k: P2; b: P2; front: boolean };
  const arms: Arm[] = [];
  const hang = (s: number, sw = 0): Arm => { const a = S(s); return { a, k: [a[0] + s * 34, a[1] + 85], b: [a[0] + s * 30 + sw * 22, a[1] + 175 - Math.abs(sw) * 8], front: false }; };
  const sw = walking ? Math.sin(two * phase) : 0;
  let cratePos: P2 | null = null;
  if (pose === "carry") {
    const k = lift, cy0 = bcy + 30, cy = cy0 - k * (cy0 - (hc[1] - R * 1.75)), cw = cub ? 170 : 270;
    cratePos = [300, cy];
    for (const s of [-1, 1]) { const a = S(s), b: P2 = [300 + s * (cw * 0.5 + 6), cy + 4]; arms.push({ a, k: [a[0] + s * (70 - 25 * k), (a[1] + b[1]) / 2 + 10], b, front: k < 0.5 }); }
  } else if (pose === "shell") {
    for (const s of [-1, 1]) { const a = S(s), b: P2 = s < 0 ? [252, bcy - 72] : [346, bcy + 72]; arms.push({ a, k: [a[0] + s * 55, (a[1] + b[1]) / 2 + 25], b, front: true }); } // paws on the shell body (its axis runs up-left)
  } else if (pose === "bottle") {
    for (const s of [-1, 1]) { const a = S(s), b: P2 = s < 0 ? [hc[0] + R * 0.38, hc[1] + R * 0.22] : [hc[0] + R * 0.68, hc[1] + R * 0.02]; arms.push({ a, k: [a[0] + s * 40, a[1] + 40], b, front: true }); }
  } else if (pose === "beer") {
    arms.push(hang(-1));
    const a = S(1), b: P2 = [hc[0] + 92, hc[1] + R * 0.9]; arms.push({ a, k: [a[0] + 60, a[1] + 60], b, front: true });
  } else if (pose === "salute") {
    arms.push(hang(1));
    const a = S(-1), b: P2 = [hc[0] - R * 0.72, hc[1] - R * 0.38]; arms.push({ a, k: [a[0] - 95, a[1] - 30], b, front: true });
  } else if (pose === "wrestle") {
    for (const s of [-1, 1]) { const a = S(s); arms.push({ a, k: [a[0] + s * 80, a[1] - 20], b: [a[0] + s * 110, a[1] - 110], front: false }); }
  } else if (pose === "wave") {
    arms.push(hang(1));
    const a = S(-1); arms.push({ a, k: [a[0] - 60, a[1] + 10], b: [a[0] - 85, a[1] - 60], front: false });
  } else if (pose === "tub") {
    for (const s of [-1, 1]) { const a = S(s); arms.push({ a, k: [a[0] + s * 60, a[1] + 30], b: [a[0] + s * 120, a[1] + 60], front: false }); }
  } else if (pose === "lean") {
    for (const s of [-1, 1]) { const a = S(s); arms.push({ a, k: [a[0] + s * 20, a[1] + 80], b: [300 + s * 60, bcy + 40], front: true }); }
  } else if (seated) {
    for (const s of [-1, 1]) { const a = S(s); arms.push({ a, k: [a[0] + s * 30, a[1] + 80], b: [a[0] + s * 18, a[1] + 150], front: false }); }
  } else { arms.push(hang(-1, -sw)); arms.push(hang(1, sw)); }
  const drawArm = (m: Arm) => {
    p.line(curve(m.a, m.k, m.b), fur, armW);
    p.ell(m.b[0], m.b[1], armW * 0.62, armW * 0.56, paw, ow * 0.8);
  };
  for (const m of arms) if (!m.front) drawArm(m);
  // ---- body ----
  const B: Blob = { a: BA, b: BB, nTop: 2.1, nBot: 2.5, egg: 0.16, asym: 0.03 * facing, rot: 0, noise: 0.004, seed: 5 };
  const bp = blobPts(bcx, bcy, B);
  p.shadedFill(bp, fur, mul(fur, SH), light, BA * 1.1, 0.4);
  p.clip(bp, () => p.ell(bcx + 8 * facing, bcy + BB * 0.18, BA * 0.62, BB * 0.66, belly, 0));
  p.inkRing(bp, ow, thick);
  if (o.stripes) { // corporal's armband on the screen-right upper arm
    const a = S(1), q: P2 = [a[0] + 26, a[1] + 40];
    p.poly([[q[0] - 34, q[1] - 22], [q[0] + 30, q[1] - 30], [q[0] + 34, q[1] + 22], [q[0] - 30, q[1] + 30]], "#c2a878", ow * 0.6);
    for (const k of [-10, 8]) p.stroke([[q[0] - 20, q[1] + k - 6], [q[0], q[1] + k + 6], [q[0] + 20, q[1] + k - 6]], 7, "#f4f1ea");
  }
  if (cratePos && lift < 0.5) { crate(p, cratePos[0], cratePos[1], cub ? 170 : 270, cub ? 125 : 190, ow * 0.6); for (const m of arms) if (m.front) drawArm(m); }
  // ---- head ----
  const neck: P2 = [300, bTop + 20];
  p.rot = headTilt || tilt ? [rad(headTilt + tilt), neck[0], neck[1]] : null;
  const earDrop = o.earsDown ? 0.22 : 0;
  for (const s of [-1, 1]) {
    const ex = hc[0] + s * R * (0.72 + earDrop * 0.4) - facing * 6, ey = hc[1] - R * (0.68 - earDrop);
    p.ell(ex, ey, R * 0.3, R * 0.28, paw, ow);
    p.ell(ex + s * 2, ey + 4, R * 0.15, R * 0.14, mul(paw, [1.35, 1.25, 1.2]), 0);
  }
  const H: Blob = { a: R * 1.02, b: R * 0.94, nTop: 2.05, nBot: 2.3, egg: -0.05, asym: 0.03 * facing, rot: 0, noise: 0.003, seed: 3 };
  const hp = blobPts(hc[0], hc[1], H);
  p.shadedFill(hp, fur, mul(fur, SH), light, R, 0.42);
  p.inkRing(hp, ow, thick);
  if (o.cap) { // sand-coloured side cap, slightly too small, perched between the ears
    const px = hc[0] + 10, py = hc[1] - R * 0.86, a0 = rad(-10);
    const rp = (x: number, y: number): P2 => [px + (x - px) * Math.cos(a0) - (y - py) * Math.sin(a0), py + (x - px) * Math.sin(a0) + (y - py) * Math.cos(a0)];
    p.poly([rp(px - 62, py + 8), rp(px + 64, py + 8), rp(px + 54, py - 24), rp(px + 8, py - 36), rp(px - 50, py - 22)], "#B89B66", ow * 0.8);
    p.stroke([rp(px - 56, py - 4), rp(px + 58, py - 4)], 3, "#8e7748");
    p.ell(...rp(px - 30, py - 12), 6, 6, "#e8c45a", 2);
  }
  face(p, hc, R, expr, facing, look, blink, muzzleCol, nose, ow);
  p.rot = null;
  // ---- arms in front ----
  if (pose === "bottle") vodkaBottle(p, hc[0] + R, hc[1] - R * 0.25, -122, R * 1.15, ow * 0.55);
  if (pose === "beer") beerBottle(p, hc[0] + 118, hc[1] + R * 1.02, -56, R * 1.05, ow * 0.55);
  if (pose === "shell") { // a big brass artillery shell held across the chest
    const g = p.g; g.save(); g.translate(300, bcy); g.rotate(-0.55);
    p.poly([[-42, -150], [42, -150], [42, 150], [-42, 150]], "#d6ad42", ow * 0.7);
    p.poly([[-42, -150], [-30, -205], [-12, -240], [12, -240], [30, -205], [42, -150]], "#b8892c", ow * 0.7);
    p.poly([[-46, 150], [46, 150], [46, 172], [-46, 172]], "#c99a34", ow * 0.7);
    p.band([[-42, 112], [42, 112]], "#8a6a2a", 18, 3); p.band([[-42, -120], [42, -120]], "#a07a2a", 10, 3); p.stroke([[-22, -130], [-22, 100]], 10, "rgba(255,245,200,0.6)"); g.restore();
  }
  for (const m of arms) if (m.front && !(cratePos && lift < 0.5)) drawArm(m);
  if (cratePos && lift >= 0.5) crate(p, cratePos[0], cratePos[1], cub ? 170 : 270, cub ? 125 : 190, ow * 0.6);
  if (o.bubbles) for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI - Math.PI, r = 16 + (i % 3) * 9;
    p.ell(hc[0] + Math.cos(a) * R * 0.9, hc[1] - R * 0.75 + Math.sin(a) * R * 0.25, r, r * 0.9, "#f4faff", 3);
  }
  p.ol = old;
};

const face = (p: Pen, hc: P2, R: number, expr: BearExpr, facing: number, look: number, blink: number, muzzle: string, nose: string, ow: number) => {
  const u = R / 100, fx = hc[0] + 14 * u * facing, ey = hc[1] - 14 * u, ex = 36 * u;
  const lid = blink >= 1 ? 2 : blink > 0 ? 1 : 0;
  const closed = expr === "proud" || expr === "bliss" || expr === "sleep" || expr === "drink";
  for (const s of [-1, 1]) {
    const x = fx + s * ex, lx = x + look * 5 * u;
    if (closed) {
      if (expr === "sleep") p.arc(x, ey - 2 * u, 10 * u, 6 * u, 20, 160, 4.5 * u);
      else p.arc(x, ey + 4 * u, 10 * u, 8 * u, 200, 340, 4.8 * u);
    } else if (expr === "effort") p.stroke([[x + s * 9 * u, ey - 7 * u], [x - s * 7 * u, ey], [x + s * 9 * u, ey + 7 * u]], 4.8 * u);
    else if (expr === "surprised" && lid === 0) {
      p.ell(x, ey, 15 * u, 16 * u, WHITE, 3.2 * u); p.ell(lx, ey + 2 * u, 6 * u, 7.5 * u, INK, 0); p.ell(lx - 2 * u, ey - u, 2 * u, 2.2 * u, WHITE, 0);
    } else if (lid === 2) p.stroke([[x - 10 * u, ey], [x + 10 * u, ey]], 4.5 * u);
    else {
      const rx = 8 * u, ry = (lid ? 6 : 12) * u;
      p.ell(lx, ey + (lid ? 3 * u : 0), rx, ry, INK, 0, lid ? 0 : 0, lid ? 180 : 360);
      if (!lid) p.ell(lx - 2.4 * u, ey - 4.4 * u, 2.6 * u, 3 * u, WHITE, 0);
    }
    // thick black brows
    const by = ey - 24 * u;
    const [dI, dO] = expr === "sheepish" || expr === "sad" ? [-7, 5] : expr === "curious" ? (s < 0 ? [-9, -10] : [2, 0]) : expr === "surprised" ? [-11, -10]
      : expr === "effort" ? [6, -3] : expr === "proud" ? [-5, -6] : expr === "calm" ? [-1, 1] : [-3, -4];
    taper(p, [x - s * 11 * u, by + dI * u], [x + s * 11 * u, by + dO * u], 9 * u, 5 * u);
  }
  // muzzle, nose, mouth
  const mx = hc[0] + 18 * u * facing, my = hc[1] + 30 * u;
  p.ell(mx, my, 44 * u, 33 * u, muzzle, ow * 0.85);
  p.ell(mx, my - 14 * u, 15 * u, 10 * u, nose, ow * 0.5);
  p.ell(mx - 5 * u, my - 17 * u, 5 * u, 3 * u, "rgba(255,255,255,0.55)", 0);
  p.stroke([[mx, my - 4 * u], [mx, my + 4 * u]], 3.5 * u);
  const w = 3.8 * u;
  switch (expr) {
    case "happy": case "bliss": case "proud": {
      const rx = (expr === "happy" ? 17 : 14) * u, ry = (expr === "happy" ? 13 : 9) * u, y = my + 5 * u;
      p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
      if (expr === "happy") p.ell(mx + 2 * u, y + 0.6 * ry, 0.45 * rx, 0.3 * ry, TONGUE, 0);
      p.ell(mx, y, rx, ry, null, 3.2 * u, 0, 180);
      break;
    }
    case "surprised": p.ell(mx, my + 13 * u, 8 * u, 10 * u, MOUTH, 3.2 * u); break;
    case "curious": p.ell(mx + 3 * u, my + 11 * u, 4.5 * u, 5 * u, MOUTH, 2.8 * u); break;
    case "sheepish": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 12 * u + i * 2 * u, my + 9 * u + 2 * u * Math.sin(i * 1.3)]); p.stroke(s, 3.2 * u); break; }
    case "sad": p.arc(mx, my + 14 * u, 10 * u, 5 * u, 200, 340, w); break;
    case "effort": p.poly([[mx - 14 * u, my + 4 * u], [mx + 14 * u, my + 4 * u], [mx + 12 * u, my + 14 * u], [mx - 12 * u, my + 14 * u]], WHITE, 3 * u); break;
    case "sleep": case "calm": p.arc(mx, my + 2 * u, 9 * u, 6 * u, 20, 160, 3.2 * u); break;
    case "drink": p.ell(mx, my + 9 * u, 6 * u, 6 * u, MOUTH, 3 * u); break;
  }
  if (expr === "sheepish") p.poly([[hc[0] + 70 * u, hc[1] - 70 * u], [hc[0] + 80 * u, hc[1] - 48 * u], [hc[0] + 70 * u, hc[1] - 40 * u], [hc[0] + 60 * u, hc[1] - 48 * u]], "#9fd4ff", 2.5 * u);
};

/** sleeping cub, curled on its side */
const curl = (p: Pen, o: BearOpts, fur: string, belly: string, paw: string, nose: string, ow: number, thick: number, light: number) => {
  const cy = 860 + (o.phase ? 6 * Math.sin(o.phase * Math.PI * 2) : 0);
  const B: Blob = { a: 200, b: 105, nTop: 2.2, nBot: 2.6, egg: 0, asym: 0, rot: 0, noise: 0.004, seed: 4 };
  const bp = blobPts(330, cy, B);
  p.shadedFill(bp, fur, mul(fur, SH), light, 200, 0.4);
  p.inkRing(bp, ow, thick);
  p.ell(470, cy + 70, 40, 26, paw, ow);
  const hc: P2 = [175, cy + 5], R = 100;
  for (const s of [-1, 1]) p.ell(hc[0] + s * 66, hc[1] - 70, 28, 26, paw, ow);
  const hp = blobPts(hc[0], hc[1], { a: R, b: R * 0.92, nTop: 2.05, nBot: 2.3, egg: -0.05, asym: 0, rot: 0, noise: 0.003, seed: 3 });
  p.shadedFill(hp, fur, mul(fur, SH), light, R, 0.42);
  p.inkRing(hp, ow, thick);
  face(p, hc, R, "sleep", 0, 0, 0, belly, nose, ow);
  p.ell(260, cy + 80, 46, 26, paw, ow);
};
