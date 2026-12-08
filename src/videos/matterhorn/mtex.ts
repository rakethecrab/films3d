// Painted canvas textures for "The Rope" (Matterhorn, 1865): the icy north-east face slab, the horn's rock, dark larch
// chalet logs with geranium windows, stone-slab roofs, the two ropes (thick honey manila / thin fuzzy grey), the painted
// "1865" rock, signs, the Swiss flag, the notebook page (written word by word), museum walls and velvet.
import * as THREE from "three";
import { ctex, jit } from "./paint";

const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
const PF = '"WojCap", "Inter", sans-serif';
const INK = "#1c1612";

/** the face: grey rock slabs glazed with blue-white ice, snow in the cracks (1024 x 1024) */
export const slabHD = () => ctex("mslab", 1024, 1024, (g, r) => {
  g.fillStyle = "#4a4c52"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = jit(r, "#55575e", 0.22, 4, 0.08); g.globalAlpha = 0.75; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 20, 110), U(r, 8, 40), U(r, -0.6, 0.6), 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // ice glaze sheets
  for (let i = 0; i < 26; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), w = U(r, 80, 260), h = U(r, 40, 140);
    for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) { g.fillStyle = "#CFE6F5"; g.globalAlpha = 0.55; g.beginPath(); g.ellipse(x + dx, y + dy, w, h, U(r, -0.3, 0.3), 0, 7); g.fill();
      g.globalAlpha = 0.5; g.strokeStyle = "#ffffff"; g.lineWidth = 5; g.beginPath(); g.moveTo(x + dx - w * 0.5, y + dy - h * 0.3); g.lineTo(x + dx + w * 0.1, y + dy - h * 0.5); g.stroke(); } }
  g.globalAlpha = 1;
  // cracks with snow lips
  g.lineCap = "round";
  for (let i = 0; i < 30; i++) { let x = U(r, 0, 1024), y = U(r, 0, 1024); const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 5; k++) { x += U(r, 20, 70); y += U(r, -30, 30); pts.push([x, y]); }
    g.strokeStyle = "#f4f8fc"; g.lineWidth = 12; g.beginPath(); pts.forEach(([a, b], j) => (j ? g.lineTo(a, b + 7) : g.moveTo(a, b + 7))); g.stroke();
    g.strokeStyle = "#24252a"; g.lineWidth = 5; g.beginPath(); pts.forEach(([a, b], j) => (j ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); }
  // hobnail scratches
  g.strokeStyle = "rgba(220,230,240,0.6)"; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024); g.beginPath(); g.moveTo(x, y); g.lineTo(x + U(r, 8, 22), y + U(r, 4, 14)); g.stroke(); }
});

/** the great horn's rock: dark grey-brown with snow ledges and streaks running down (1024 x 1024) */
export const hornHD = (key = "a", rock = "#57534e", dark = "#36373c") => ctex("mhorn" + key, 1024, 1024, (g, r) => {
  const grd = g.createLinearGradient(0, 0, 0, 1024); grd.addColorStop(0, "#6e6a64"); grd.addColorStop(1, dark); g.fillStyle = grd; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 200; i++) { g.fillStyle = jit(r, rock, 0.25, 6, 0.1); g.globalAlpha = 0.6; g.fillRect(U(r, 0, 1024), U(r, 0, 1024), U(r, 30, 160), U(r, 6, 20)); }
  g.globalAlpha = 1;
  // snow ledges: white strata with ink undersides
  for (let i = 0; i < 70; i++) { const x = U(r, -100, 1024), y = U(r, 0, 1024), w = U(r, 60, 260);
    g.fillStyle = "#eef3f8"; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - U(r, 6, 20), x + w, y + U(r, -10, 10)); g.lineTo(x + w * 0.85, y + 12); g.lineTo(x + w * 0.1, y + 10); g.closePath(); g.fill();
    g.strokeStyle = "#2a2a2e"; g.lineWidth = 3; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(x + w * 0.1, y + 10); g.lineTo(x + w * 0.85, y + 12); g.stroke(); g.globalAlpha = 1; }
  // couloirs of snow running down
  for (let k = 0; k < 9; k++) { let x = U(r, 0, 1024), y = 0; g.strokeStyle = "#dfe8f2"; g.globalAlpha = 0.55; g.lineWidth = U(r, 8, 18); g.beginPath(); g.moveTo(x, y);
    while (y < 1024) { y += U(r, 40, 90); x += U(r, -25, 25); g.lineTo(x, y); } g.stroke(); }
  g.globalAlpha = 1;
});

/** dark larch logs, horizontal, with a white-framed window and a red geranium box (1024 x 1024 = one 4 m wall bay) */
export const chaletHD = (key: string, wood = "#5B3A22", win = true) => ctex("chalet" + key, 1024, 1024, (g, r) => {
  for (let y = 0; y < 1024; y += 46) { g.fillStyle = jit(r, wood, 0.12, 4, 0.1); g.fillRect(0, y, 1024, 46);
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, y + 40, 1024, 6); g.fillStyle = "rgba(255,220,170,0.12)"; g.fillRect(0, y + 2, 1024, 5);
    for (let k = 0; k < 6; k++) { g.strokeStyle = "rgba(30,15,8,0.4)"; g.lineWidth = 2; const x = U(r, 0, 1024); g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x + U(r, 40, 120), y + 14 + U(r, -4, 4)); g.stroke(); } }
  if (!win) return;
  for (const wx of [250, 774]) { // two windows per bay
    g.fillStyle = "#2a3448"; g.fillRect(wx - 90, 330, 180, 220);
    g.fillStyle = "#ffcf7a"; g.globalAlpha = 0.85; g.fillRect(wx - 80, 340, 160, 200); g.globalAlpha = 1;
    g.strokeStyle = "#f2ead8"; g.lineWidth = 16; g.strokeRect(wx - 90, 330, 180, 220); g.beginPath(); g.moveTo(wx, 330); g.lineTo(wx, 550); g.moveTo(wx - 90, 440); g.lineTo(wx + 90, 440); g.stroke();
    for (const s of [-1, 1]) { g.fillStyle = "#2E6B4A"; g.fillRect(wx + s * 100 - (s < 0 ? 70 : 0), 320, 70, 240); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(wx + s * 100 - (s < 0 ? 70 : 0), 320, 70, 240); }
    g.fillStyle = "#6a4024"; g.fillRect(wx - 110, 560, 220, 50);
    for (let f = 0; f < 11; f++) { g.fillStyle = f % 3 ? "#D64545" : "#e86a6a"; g.beginPath(); g.arc(wx - 100 + f * 20, 552 + (f % 2) * 8, 13, 0, 7); g.fill(); }
    for (let f = 0; f < 8; f++) { g.fillStyle = "#3a7a3a"; g.beginPath(); g.ellipse(wx - 95 + f * 27, 575, 12, 7, 0.5, 0, 7); g.fill(); }
  }
});

/** stone-slab roof: overlapping grey gneiss plates (1024 x 1024) */
export const slabRoofHD = () => ctex("slabroof", 1024, 1024, (g, r) => {
  g.fillStyle = "#7c7c7a"; g.fillRect(0, 0, 1024, 1024);
  for (let row = 0; row < 12; row++) for (let i = 0; i < 9; i++) { const x = i * 120 + (row % 2) * 60 + U(r, -12, 12), y = row * 88, w = U(r, 100, 140), h = U(r, 90, 110);
    g.fillStyle = jit(r, "#8C8C8C", 0.15, 4, 0.05); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + U(r, -6, 6)); g.lineTo(x + w - 8, y + h); g.lineTo(x + 6, y + h + U(r, -6, 6)); g.closePath(); g.fill();
    g.strokeStyle = "#3e3c3a"; g.lineWidth = 4; g.stroke(); }
});

/** rope textures: thick honey manila (twisted strands) or thin old grey (fuzzy fibres); u along the rope, v around */
export const ropeHD = (thin: boolean) => ctex("rope" + thin, 256, 256, (g, r) => {
  const base = thin ? "#A9A9A0" : "#D8B56A", dark = thin ? "#7a7a72" : "#a8823e";
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.lineWidth = thin ? 8 : 18;
  for (let k = -4; k < 8; k++) { g.strokeStyle = dark; g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + 256, 256); g.stroke(); }
  if (thin) for (let i = 0; i < 160; i++) { const x = U(r, 0, 256), y = U(r, 0, 256); g.strokeStyle = r() < 0.5 ? "#d8d8d0" : "#6a6a62"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + U(r, -10, 10), y + U(r, -10, 10)); g.stroke(); }
  else for (let k = -4; k < 8; k++) { g.strokeStyle = "rgba(255,240,200,0.5)"; g.lineWidth = 4; g.beginPath(); g.moveTo(k * 64 + 22, 0); g.lineTo(k * 64 + 278, 256); g.stroke(); }
});

/** painted rock "1865" (white letters on dark stone, half iced) (1024 x 512) */
export const rock1865Tex = () => ctex("rock1865", 1024, 512, (g, r) => {
  g.fillStyle = "#3D3F45"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 220; i++) { g.fillStyle = jit(r, "#4a4c52", 0.2, 4, 0.08); g.globalAlpha = 0.6; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 512), U(r, 8, 60), U(r, 4, 20), U(r, -1, 1), 0, 7); g.fill(); }
  g.globalAlpha = 1; g.font = `900 250px ${PF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#f2f0ea"; g.fillText("1865", 512, 270);
  g.fillStyle = "#f2f0ea"; for (let i = 0; i < 6; i++) g.fillRect(260 + i * 100, 370, 8, U(r, 14, 40));
  g.fillStyle = "rgba(207,230,245,0.75)"; g.beginPath(); g.moveTo(640, 0); g.lineTo(1024, 0); g.lineTo(1024, 512); g.quadraticCurveTo(820, 380, 700, 512); g.closePath(); g.fill();
});

/** a weathered wooden sign / paper notice / tag with centred text */
export const signHD = (text: string, o: { w?: number; h?: number; px?: number; bg?: string; fg?: string; wood?: boolean; sub?: string } = {}) => ctex("msign" + text + (o.sub ?? "") + (o.bg ?? ""), o.w ?? 1024, o.h ?? 320, (g, r) => {
  const w = o.w ?? 1024, h = o.h ?? 320, bg = o.bg ?? "#9a6a3e";
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (o.wood) for (let y = 0; y < h; y += 26) { g.strokeStyle = "rgba(40,20,10,0.35)"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y + U(r, 0, 8)); g.lineTo(w, y + U(r, 0, 8)); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
  g.font = `900 ${o.px ?? 150}px ${PF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = o.fg ?? "#f6ecd2";
  g.fillText(text, w / 2, o.sub ? h * 0.4 : h / 2 + 6);
  if (o.sub) { g.font = `800 ${Math.round((o.px ?? 150) * 0.42)}px ${PF}`; g.fillText(o.sub, w / 2, h * 0.76); }
});

export const swissFlagTex = () => ctex("swiss", 512, 512, (g) => {
  g.fillStyle = "#D52B1E"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#ffffff"; g.fillRect(208, 96, 96, 320); g.fillRect(96, 208, 320, 96);
});
/** the Matterhorn under the moon, painted for the hotel window (512 x 640) */
export const nightWindowTex = () => ctex("nightwin", 512, 640, (g, r) => {
  const grd = g.createLinearGradient(0, 0, 0, 640); grd.addColorStop(0, "#0f1838"); grd.addColorStop(1, "#34447a"); g.fillStyle = grd; g.fillRect(0, 0, 512, 640);
  for (let i = 0; i < 60; i++) { g.fillStyle = "#fff6dc"; g.fillRect(U(r, 0, 512), U(r, 0, 300), 3, 3); }
  g.fillStyle = "#f6f0d8"; g.beginPath(); g.arc(380, 120, 40, 0, 7); g.fill();
  g.fillStyle = "#2a3150"; g.beginPath(); g.moveTo(40, 640); g.lineTo(200, 300); g.lineTo(230, 230); g.lineTo(265, 220); g.lineTo(300, 300); g.lineTo(470, 640); g.closePath(); g.fill();
  g.fillStyle = "#dfe6f4"; g.beginPath(); g.moveTo(200, 300); g.lineTo(230, 230); g.lineTo(265, 220); g.lineTo(300, 300); g.lineTo(270, 330); g.lineTo(240, 300); g.lineTo(215, 330); g.closePath(); g.fill();
  g.strokeStyle = "#f2ead8"; g.lineWidth = 18; g.strokeRect(9, 9, 494, 622); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 640); g.moveTo(0, 320); g.lineTo(512, 320); g.stroke();
});
/** dark museum wall with a faint panel line (1024 x 1024) */
export const museumWallHD = () => ctex("muwall", 1024, 1024, (g, r) => {
  g.fillStyle = "#1C1F24"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 80; i++) { g.fillStyle = jit(r, "#23272e", 0.15, 4, 0.05); g.globalAlpha = 0.6; g.fillRect(U(r, 0, 1024), U(r, 0, 1024), U(r, 40, 200), U(r, 40, 200)); }
  g.globalAlpha = 1; g.strokeStyle = "#2e333b"; g.lineWidth = 6; g.strokeRect(60, 120, 904, 760);
});
export const velvetHD = () => ctex("velvet", 512, 512, (g, r) => {
  g.fillStyle = "#8B1E2D"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 400; i++) { g.fillStyle = r() < 0.5 ? "#9c2a3a" : "#741624"; g.globalAlpha = 0.5; g.fillRect(U(r, 0, 512), U(r, 0, 512), U(r, 2, 10), U(r, 2, 10)); }
  g.globalAlpha = 1;
});

/** the notebook spread: cream pages, pencil hand, "We held; but the rope broke." written up to n words, "broke" underlined
 *  twice when u >= 1. A live canvas (not cached): world.ts redraws it per frame in shot 17. */
export class NotePage {
  cv = document.createElement("canvas"); tex: THREE.CanvasTexture; private last = "";
  constructor() { this.cv.width = 1024; this.cv.height = 680; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.draw(0, 0); }
  draw(n: number, ul: number) {
    const key = `${n}|${Math.round(ul * 10)}`; if (key === this.last) return; this.last = key;
    const g = this.cv.getContext("2d")!;
    g.fillStyle = "#f3ead2"; g.fillRect(0, 0, 1024, 680);
    g.fillStyle = "#e6dcc0"; g.fillRect(500, 0, 24, 680); // gutter
    g.strokeStyle = "rgba(90,120,160,0.35)"; g.lineWidth = 2; for (let y = 90; y < 680; y += 62) { g.beginPath(); g.moveTo(30, y); g.lineTo(490, y); g.moveTo(534, y); g.lineTo(994, y); g.stroke(); }
    // older lines on the left page, too faint to read
    g.strokeStyle = "rgba(60,55,60,0.35)"; g.lineWidth = 5; for (let y = 140; y < 600; y += 62) { g.beginPath(); g.moveTo(50, y - 12); for (let x = 50; x < 470; x += 24) g.lineTo(x, y - 12 + Math.sin(x * 0.4 + y) * 5); g.stroke(); }
    const words = ["We", "held;", "but", "the", "rope", "broke."];
    g.font = "italic 700 84px 'DejaVu Serif', Georgia, serif"; g.fillStyle = "#3a3640"; g.textBaseline = "alphabetic";
    let x = 560, y = 250; const lines: [number, number, number][] = [];
    words.slice(0, n).forEach((w, i) => { const wd = g.measureText(w).width; if (x + wd > 990) { x = 560; y += 124; } g.fillText(w, x, y); if (i === 5) lines.push([x, y, wd]); x += wd + 26; });
    if (lines.length && ul > 0) { const [lx, ly, lw] = lines[0]; g.strokeStyle = "#3a3640"; g.lineWidth = 6; g.lineCap = "round";
      for (let k = 0; k < 2; k++) { const e = Math.min(1, ul * 2 - k); if (e <= 0) continue; g.beginPath(); g.moveTo(lx, ly + 18 + k * 16); g.lineTo(lx + lw * e, ly + 16 + k * 16 + 3); g.stroke(); } }
    this.tex.needsUpdate = true;
  }
}
