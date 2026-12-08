// Painted canvas textures for the desert railroad world: sand, layered red rock, ballast, sleepers, wood siding,
// false-front shop facades, brick, clock faces, the zone map, signs. Same hand-painted rules as paint.ts:
// flat base + jittered patches + seams painted in as dark tints (the ink pass draws only silhouettes/creases).
import * as THREE from "three";
import { ctex, jit } from "./paint";

const U = (r: () => number, a: number, b: number) => a + (b - a) * r();

export const sandHD = () => ctex("sandHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#e6a466"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = jit(r, i % 3 ? "#e8ad70" : "#d8925a", 0.08, 6, 0.1);
    g.globalAlpha = 0.5; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 10, 60), U(r, 4, 18), U(r, -0.3, 0.3), 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 260; i++) { g.fillStyle = jit(r, "#a8603a", 0.2); g.beginPath(); g.arc(U(r, 0, 1024), U(r, 0, 1024), U(r, 2, 6), 0, 7); g.fill(); }
});

/** layered canyon rock: horizontal red/orange/cream strata with darker ledges, vertical cracks */
export const rockHD = (key = "rockHD") => ctex(key, 1024, 1024, (g, r) => {
  const bands = ["#c4472e", "#d9653a", "#b83a2a", "#e08a4e", "#cf5634", "#a9352a", "#e59a5c", "#c54a30"];
  let y = 0, k = 0;
  while (y < 1024) {
    const h = U(r, 50, 150);
    g.fillStyle = jit(r, bands[k++ % bands.length], 0.06, 4, 0.08); g.fillRect(0, y, 1024, h + 2);
    for (let i = 0; i < 30; i++) { g.fillStyle = jit(r, bands[(k + 3) % bands.length], 0.1); g.globalAlpha = 0.35; g.fillRect(U(r, 0, 1024), y + U(r, 0, h), U(r, 40, 220), U(r, 4, 14)); }
    g.globalAlpha = 0.55; g.fillStyle = "#6e2219"; g.fillRect(0, y + h - 6, 1024, 6); g.globalAlpha = 1;
    y += h;
  }
  g.strokeStyle = "rgba(90,25,20,0.45)"; g.lineWidth = 4;
  for (let i = 0; i < 26; i++) { const x = U(r, 0, 1024), y0 = U(r, 0, 1024); g.beginPath(); g.moveTo(x, y0); g.lineTo(x + U(r, -20, 20), y0 + U(r, 60, 220)); g.stroke(); }
});

export const ballastHD = () => ctex("ballastHD", 512, 512, (g, r) => {
  g.fillStyle = "#8a7a72"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = jit(r, ["#a59187", "#7d6b66", "#b5a196", "#6f5f5c", "#9a6a55"][i % 5], 0.12);
    const x = U(r, 0, 512), y = U(r, 0, 512), s = U(r, 5, 12);
    g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y - s * 0.2); g.lineTo(x + s * 0.5, y + s); g.lineTo(x - s * 0.8, y + s * 0.6); g.closePath(); g.fill();
  }
});

export const sleeperHD = () => ctex("sleeperHD", 512, 128, (g, r) => {
  g.fillStyle = "#6e4a34"; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 40; i++) { g.strokeStyle = jit(r, "#4f3324", 0.15); g.lineWidth = U(r, 1, 3); const y = U(r, 8, 120); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + U(r, -6, 6), 340, y + U(r, -6, 6), 512, y); g.stroke(); }
  g.fillStyle = "#3a2419"; g.fillRect(0, 0, 512, 6); g.fillRect(0, 122, 512, 6);
});

/** vertical wood siding boards */
export const sidingHD = (key: string, base: string) => ctex("siding" + key, 512, 512, (g, r) => {
  const n = 8, w = 512 / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = jit(r, base, 0.08, 4, 0.1); g.fillRect(i * w, 0, w, 512);
    for (let k = 0; k < 5; k++) { g.strokeStyle = "rgba(60,35,25,0.25)"; g.lineWidth = 2; const x = i * w + U(r, 6, w - 6); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + U(r, -4, 4), 512); g.stroke(); }
    g.fillStyle = "rgba(40,22,18,0.75)"; g.fillRect(i * w, 0, 4, 512);
  }
});

/** western false-front facade: siding, door, two windows, a painted sign board */
export const facadeWest = (key: string, base: string, trim: string, sign: string, signCol: string) => ctex("facade" + key, 1024, 1024, (g, r) => {
  const n = 12, w = 1024 / n;
  for (let i = 0; i < n; i++) { g.fillStyle = jit(r, base, 0.07, 3, 0.08); g.fillRect(i * w, 0, w, 1024); g.fillStyle = "rgba(40,22,18,0.6)"; g.fillRect(i * w, 0, 5, 1024); }
  // sign board
  g.fillStyle = signCol; g.fillRect(90, 90, 844, 170); g.lineWidth = 16; g.strokeStyle = trim; g.strokeRect(90, 90, 844, 170);
  g.font = "bold 120px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fbf1d8"; g.fillText(sign, 512, 180);
  // windows + door
  const win = (x: number, y: number, ww: number, hh: number) => {
    g.fillStyle = trim; g.fillRect(x - 14, y - 14, ww + 28, hh + 28);
    g.fillStyle = "#2b3550"; g.fillRect(x, y, ww, hh);
    g.fillStyle = "#4b5f86"; g.beginPath(); g.moveTo(x, y + hh * 0.7); g.lineTo(x + ww * 0.55, y); g.lineTo(x + ww * 0.8, y); g.lineTo(x, y + hh); g.fill();
    g.fillStyle = trim; g.fillRect(x + ww / 2 - 6, y, 12, hh); g.fillRect(x, y + hh / 2 - 6, ww, 12);
  };
  win(110, 420, 220, 300); win(694, 420, 220, 300);
  g.fillStyle = trim; g.fillRect(400, 430, 224, 594);
  g.fillStyle = "#5a3424"; g.fillRect(420, 450, 184, 574);
  g.fillStyle = "#3d2218"; g.fillRect(440, 480, 144, 200); g.fillRect(440, 720, 144, 260);
  g.fillStyle = "#e8c45a"; g.beginPath(); g.arc(578, 760, 10, 0, 7); g.fill();
});

export const brickHD = (key = "brickHD", base = "#b4513a") => ctex(key, 1024, 1024, (g, r) => {
  g.fillStyle = "#7a5446"; g.fillRect(0, 0, 1024, 1024);
  const bh = 32, bw = 96;
  for (let row = 0; row < 1024 / bh; row++) for (let i = -1; i < 1024 / bw + 1; i++) {
    const x = i * bw + (row % 2 ? bw / 2 : 0);
    g.fillStyle = jit(r, base, 0.1, 5, 0.12); g.fillRect(x + 3, row * bh + 3, bw - 6, bh - 6);
  }
});

export const floorHD = () => ctex("floorHD", 1024, 1024, (g, r) => {
  const n = 8, h = 1024 / n;
  for (let i = 0; i < n; i++) {
    let x = -U(r, 0, 300);
    while (x < 1024) { const L = U(r, 280, 520); g.fillStyle = jit(r, "#b77a48", 0.09, 4, 0.1); g.fillRect(x, i * h, L, h); g.fillStyle = "rgba(50,25,15,0.7)"; g.fillRect(x, i * h, 4, h); x += L; }
    g.fillStyle = "rgba(50,25,15,0.75)"; g.fillRect(0, i * h, 1024, 5);
  }
});

/** clock dial (no hands) with a city label under the numerals */
export const dialTex = (label: string, rim = "#2a2630") => ctex("dial" + label + rim, 512, 512, (g) => {
  g.fillStyle = rim; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
  g.fillStyle = "#c99a3c"; g.beginPath(); g.arc(256, 256, 238, 0, 7); g.fill();
  g.fillStyle = "#fbf3e0"; g.beginPath(); g.arc(256, 256, 222, 0, 7); g.fill();
  g.fillStyle = "#2a2630"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 54px Georgia, serif";
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; g.fillText(String(i), 256 + Math.cos(a) * 178, 256 + Math.sin(a) * 178); }
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; g.fillRect(256 + Math.cos(a) * 208 - 2, 256 + Math.sin(a) * 208 - 2, i % 5 ? 4 : 8, i % 5 ? 4 : 8); }
  if (label) { g.font = "bold 34px Georgia, serif"; g.fillStyle = "#8a2a24"; g.fillText(label, 256, 330); }
});

/** flat sign: text on a board */
export const signTex = (text: string, bg: string, fg: string, w = 1024, h = 256, font = 150) => ctex(`sign${text}${bg}${w}`, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.lineWidth = 18; g.strokeStyle = "#2a1a14"; g.strokeRect(9, 9, w - 18, h - 18);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${font}px Georgia, serif`; g.fillText(text, w / 2, h / 2 + 6);
});

// rough outline of the contiguous US in a 2048 x 1280 map space (x = west->east, y = north->south)
const US: [number, number][] = [[120, 180], [300, 150], [520, 170], [800, 190], [1100, 200], [1280, 230], [1420, 300], [1560, 250], [1700, 200], [1820, 160],
  [1900, 230], [1840, 330], [1760, 420], [1720, 520], [1660, 640], [1600, 760], [1620, 900], [1700, 1080], [1640, 1120], [1540, 960], [1420, 900],
  [1260, 960], [1120, 980], [1000, 1080], [960, 1180], [880, 1080], [760, 960], [620, 940], [480, 860], [300, 760], [180, 640], [120, 480], [100, 320]];
/** the railway map: parchment, US shape, rail lines, four zone bands drawn by zones() as separate overlays */
export const mapTex = () => ctex("usmap", 2048, 1280, (g, r) => {
  g.fillStyle = "#e9d6a8"; g.fillRect(0, 0, 2048, 1280);
  for (let i = 0; i < 300; i++) { g.fillStyle = jit(r, "#dcc493", 0.06); g.globalAlpha = 0.4; g.beginPath(); g.arc(U(r, 0, 2048), U(r, 0, 1280), U(r, 20, 90), 0, 7); g.fill(); }
  g.globalAlpha = 1; g.lineWidth = 50; g.strokeStyle = "#5a3424"; g.strokeRect(0, 0, 2048, 1280);
  g.beginPath(); US.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = "#c9b27a"; g.fill(); g.lineWidth = 12; g.strokeStyle = "#3a2419"; g.stroke();
  g.strokeStyle = "#2a1a14"; g.lineWidth = 7; g.setLineDash([26, 14]);
  for (const line of [[[180, 420], [600, 470], [1000, 520], [1400, 450], [1800, 300]], [[260, 700], [700, 760], [1100, 700], [1500, 640]], [[1000, 520], [1100, 700], [1150, 940]]]) {
    g.beginPath(); line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  }
  g.setLineDash([]);
  for (const [x, y] of [[180, 420], [600, 470], [1000, 520], [1400, 450], [1800, 300], [700, 760], [1100, 700], [1500, 640], [1150, 940]]) {
    g.fillStyle = "#c0353a"; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = "#2a1a14"; g.stroke();
  }
});
/** one zone band clipped to the US outline: x0..x1 in map space */
export const zoneTex = (i: number, x0: number, x1: number, color: string) => ctex(`zone${i}`, 2048, 1280, (g) => {
  g.save(); g.beginPath(); US.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
  g.fillStyle = color; g.globalAlpha = 0.78; g.fillRect(x0, 0, x1 - x0, 1280); g.restore();
  g.globalAlpha = 1; g.lineWidth = 10; g.strokeStyle = "#2a1a14"; g.beginPath(); g.moveTo(x1, 120); g.lineTo(x1, 1200); g.stroke();
});
export const mapUV = (t: THREE.Texture) => t;
