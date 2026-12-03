// Painted canvas textures for "Betty Lou Oliver": brass Art Deco car panels, checker floor, shaft brick, marble,
// brass doors, the Empire State Building limestone facade, city facades, the floor dial, signs and the plaque.
import { ctex, jit } from "./paint";

const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
export const PFONT = '"BettyCap", "Inter", sans-serif';
const font = (px: number) => `800 ${px}px ${PFONT}`;
const INK = "#1c1420";

/** brass car wall: tall panels with a stepped Deco chevron, dark seams */
export const brassHD = () => ctex("brassHD", 1024, 1024, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 1024, 0);
  gr.addColorStop(0, "#b8862f"); gr.addColorStop(0.5, "#d9aa4a"); gr.addColorStop(1, "#b8862f");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let x = 0; x < 1024; x += 256) {
    g.fillStyle = "#5a3d14"; g.fillRect(x, 0, 8, 1024);
    g.strokeStyle = "#8a6420"; g.lineWidth = 10;
    for (let k = 0; k < 3; k++) { const y = 380 + k * 46; g.beginPath(); g.moveTo(x + 40, y + 60); g.lineTo(x + 128, y); g.lineTo(x + 216, y + 60); g.stroke(); }
    g.strokeStyle = "#f1cf7a"; g.lineWidth = 4;
    for (let k = 0; k < 3; k++) { const y = 374 + k * 46; g.beginPath(); g.moveTo(x + 40, y + 60); g.lineTo(x + 128, y); g.lineTo(x + 216, y + 60); g.stroke(); }
    g.fillStyle = "rgba(255,240,190,0.18)"; g.fillRect(x + 60, 40, 30, 300); g.fillRect(x + 60, 640, 30, 340);
  }
  g.fillStyle = "#5a3d14"; g.fillRect(0, 0, 1024, 8); g.fillRect(0, 1016, 1024, 8);
  for (let i = 0; i < 60; i++) { g.fillStyle = jit(r, "#a87a28", 0.1); g.globalAlpha = 0.15; g.fillRect(U(r, 0, 1024), U(r, 0, 1024), U(r, 2, 6), U(r, 60, 200)); }
  g.globalAlpha = 1;
});
/** car floor: cream / oxblood checker */
export const checkerHD = () => ctex("checkerHD", 512, 512, (g) => {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#7a2a26" : "#e9dcc0"; g.fillRect(x * 64, y * 64, 64, 64); }
  g.strokeStyle = "rgba(40,20,20,0.5)"; g.lineWidth = 2;
  for (let k = 0; k <= 512; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
});
/** shaft wall: soot-dark brick */
export const shaftHD = () => ctex("shaftHD", 512, 512, (g, r) => {
  g.fillStyle = "#3a3236"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < 512; x += 64) {
    g.fillStyle = jit(r, "#5a4a48", 0.12, 6, 0.1); g.fillRect(x + 3, y + 3, 58, 26);
  }
});
/** white-grey marble with veins */
export const marbleHD = (key = "marble", base = "#e6e0d6", vein = "#9d968e") => ctex(key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 120; i++) { g.fillStyle = jit(r, base, 0.05); g.globalAlpha = 0.4; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 40, 160), U(r, 20, 60), U(r, 0, 3), 0, 7); g.fill(); }
  g.globalAlpha = 0.55; g.strokeStyle = vein;
  for (let i = 0; i < 14; i++) {
    g.lineWidth = U(r, 1.5, 4); g.beginPath(); let x = U(r, 0, 1024), y = U(r, 0, 1024); g.moveTo(x, y);
    for (let k = 0; k < 12; k++) { x += U(r, -40, 90); y += U(r, -60, 60); g.lineTo(x, y); } g.stroke();
  }
  g.globalAlpha = 1; g.fillStyle = "rgba(60,50,40,0.35)"; g.fillRect(0, 0, 1024, 4); g.fillRect(0, 0, 4, 1024); g.fillRect(0, 512, 1024, 3); g.fillRect(512, 0, 3, 1024);
});
/** brass elevator door leaf with Deco sunburst */
export const doorHD = () => ctex("doorHD", 512, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, "#a8782a"); gr.addColorStop(0.5, "#e0b456"); gr.addColorStop(1, "#a8782a");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
  g.strokeStyle = "#6a4a18"; g.lineWidth = 10; g.strokeRect(30, 30, 452, 964);
  g.strokeStyle = "#f6d98a"; g.lineWidth = 6;
  for (let k = 0; k < 9; k++) { const a = Math.PI * (1.1 + 0.8 * (k / 8)); g.beginPath(); g.moveTo(256, 640); g.lineTo(256 + Math.cos(a) * 200, 640 + Math.sin(a) * 260); g.stroke(); }
  g.fillStyle = "#6a4a18"; g.beginPath(); g.arc(256, 640, 40, 0, 7); g.fill();
});
/** the Empire State Building limestone: vertical window strips between piers, aluminium spandrels */
export const esbHD = () => ctex("esbHD", 512, 512, (g, r) => {
  g.fillStyle = "#cfc8bb"; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) {
    g.fillStyle = "#4a5260"; g.fillRect(x + 20, 0, 24, 512);
    for (let y = 0; y < 512; y += 64) { g.fillStyle = "#9aa3ae"; g.fillRect(x + 20, y + 44, 24, 18); g.fillStyle = jit(r, "#6d7888", 0.15); g.fillRect(x + 23, y + 4, 18, 36); }
  }
});
/** generic midtown block facade: brick or stone, punched windows */
export const blockHD = (key: string, wall: string) => ctex("block" + key, 512, 512, (g, r) => {
  g.fillStyle = wall; g.fillRect(0, 0, 512, 512);
  for (let y = 10; y < 512; y += 64) for (let x = 12; x < 512; x += 52) { g.fillStyle = jit(r, "#3d4656", 0.2); g.fillRect(x, y, 28, 40); g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(x, y, 28, 5); }
});
/** semicircular Deco floor dial (needle is a separate mesh) */
export const dialTex = () => ctex("dialTex", 1024, 560, (g) => {
  g.fillStyle = "#2a1c10"; g.beginPath(); g.arc(512, 520, 500, Math.PI, 0); g.fill();
  g.fillStyle = "#f3e6c6"; g.beginPath(); g.arc(512, 520, 460, Math.PI, 0); g.fill();
  g.strokeStyle = "#c79a3a"; g.lineWidth = 12; g.beginPath(); g.arc(512, 520, 470, Math.PI, 0); g.stroke();
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle";
  const labels = [1, 10, 20, 30, 40, 50, 60, 70, 79, 86, 102];
  for (const n of labels) {
    const a = Math.PI + (Math.PI * (n - 1)) / 101, x = 512 + Math.cos(a) * 380, y = 520 + Math.sin(a) * 380;
    g.font = font(n === 79 || n === 86 ? 66 : 54); g.fillStyle = n === 79 ? "#b0201e" : INK; g.fillText(String(n), x, y);
    g.lineWidth = 8; g.strokeStyle = INK; g.beginPath(); g.moveTo(512 + Math.cos(a) * 440, 520 + Math.sin(a) * 440); g.lineTo(512 + Math.cos(a) * 462, 520 + Math.sin(a) * 462); g.stroke();
  }
  for (let n = 1; n <= 102; n += 2) { const a = Math.PI + (Math.PI * (n - 1)) / 101; g.lineWidth = 3; g.beginPath(); g.moveTo(512 + Math.cos(a) * 450, 520 + Math.sin(a) * 450); g.lineTo(512 + Math.cos(a) * 462, 520 + Math.sin(a) * 462); g.stroke(); }
  g.fillStyle = "#c79a3a"; g.beginPath(); g.arc(512, 520, 60, Math.PI, 0); g.fill();
});
/** big stencilled floor number in the shaft */
export const numTex = (n: number) => ctex("num" + n, 512, 320, (g) => {
  g.fillStyle = "#e8e1cf"; g.fillRect(0, 0, 512, 320);
  g.strokeStyle = INK; g.lineWidth = 14; g.strokeRect(7, 7, 498, 306);
  g.fillStyle = "#16121a"; g.font = font(250); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), 256, 172);
});
/** "CAR 6" enamel sign */
export const signTex = (text: string) => ctex("sign" + text, 512, 192, (g) => {
  g.fillStyle = "#14243e"; g.fillRect(0, 0, 512, 192);
  g.strokeStyle = "#e2b546"; g.lineWidth = 12; g.strokeRect(10, 10, 492, 172);
  g.fillStyle = "#f6ecd2"; g.font = font(110); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 256, 102);
});
/** the brass plaque */
export const plaqueTex = () => ctex("plaqueTex", 1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 1024, 512); gr.addColorStop(0, "#9a6e22"); gr.addColorStop(0.5, "#e8c060"); gr.addColorStop(1, "#9a6e22");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "#5a3d14"; g.lineWidth = 14; g.strokeRect(24, 24, 976, 464);
  g.strokeStyle = "#f6dc8c"; g.lineWidth = 4; g.strokeRect(44, 44, 936, 424);
  g.fillStyle = "#3a2608"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = font(104); g.fillText("BETTY LOU", 512, 170); g.fillText("OLIVER", 512, 290);
  g.font = font(64); g.fillText("· 1945 ·", 512, 400);
  for (const [x, y] of [[70, 70], [954, 70], [70, 442], [954, 442]]) { g.fillStyle = "#5a3d14"; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); }
});
/** a big painted floor number on the facade */
export const bigNumTex = (n: number) => ctex("big" + n, 512, 384, (g) => {
  g.fillStyle = "#f2c230"; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = INK; g.lineWidth = 18; g.strokeRect(9, 9, 494, 366);
  g.fillStyle = INK; g.font = font(290); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), 256, 205);
});
/** call-button plate */
export const buttonTex = () => ctex("buttonTex", 256, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, "#9a6e22"); gr.addColorStop(0.5, "#e8c060"); gr.addColorStop(1, "#9a6e22");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  g.strokeStyle = "#5a3d14"; g.lineWidth = 10; g.strokeRect(5, 5, 246, 502);
  g.fillStyle = INK; g.font = font(40); g.textAlign = "center"; g.fillText("CAR 6", 128, 60);
});
/** painted window glow strips for the car roof gaps */
export const glowStrip = () => ctex("glowStrip", 64, 16, (g) => { g.fillStyle = "#ffe7b0"; g.fillRect(0, 0, 64, 16); });
