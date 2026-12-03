// Painted canvas textures for "Pisces III": the sphere's painted steel plates, deck plate, sea bed, ocean, ship hull,
// the instruments (O2 gauge, depth dial, warning screen), the taped card, the calendar, the newspaper, name cards.
// Text uses the caption font (PFont, loaded before the world is built).
import { ctex, jit } from "./paint";

const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
export const PFONT = '"PiscesCap", "Inter", sans-serif';
const font = (px: number) => `800 ${px}px ${PFONT}`;
const INK = "#1c1420";

/** sphere wall: big painted steel plates (sea-foam grey-green), dark seams, rivet rows, scuffs */
export const steelHD = () => ctex("steelHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#93a69c"; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    g.fillStyle = jit(r, "#93a69c", 0.06, 4, 0.1); g.fillRect(x * 512 + 6, y * 512 + 6, 500, 500);
    for (let i = 0; i < 40; i++) { g.fillStyle = jit(r, "#7f9288", 0.1); g.globalAlpha = 0.25; g.beginPath(); g.ellipse(x * 512 + U(r, 20, 490), y * 512 + U(r, 20, 490), U(r, 10, 60), U(r, 4, 20), U(r, 0, 3), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  g.fillStyle = "#3a4440"; for (const k of [0, 512]) { g.fillRect(k, 0, 8, 1024); g.fillRect(0, k, 1024, 8); }
  for (const k of [0, 512]) for (let i = 16; i < 1024; i += 42) {
    for (const [x, y] of [[k + 22, i], [i, k + 22]]) { g.fillStyle = "#5d6b64"; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.fillStyle = "#b7c7be"; g.beginPath(); g.arc(x - 2, y - 2, 3, 0, 7); g.fill(); }
  }
});
/** deck plate: diamond tread, dark grey-blue */
export const deckHD = () => ctex("deckHD", 512, 512, (g, r) => {
  g.fillStyle = "#4e5866"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < 512; x += 32) {
    g.fillStyle = "#6a7686"; g.beginPath(); g.ellipse(x + 8, y + 8, 10, 3, 0.7, 0, 7); g.fill();
  }
  for (let i = 0; i < 30; i++) { g.fillStyle = jit(r, "#3e4652", 0.2); g.globalAlpha = 0.3; g.fillRect(U(r, 0, 512), U(r, 0, 512), U(r, 30, 120), U(r, 10, 40)); }
  g.globalAlpha = 1;
});
/** sea bed: grey-beige silt with ripples, pebbles and shell flecks (turns teal under the deep light) */
export const seabedHD = () => ctex("seabedHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#b8b096"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = jit(r, i % 3 ? "#c2ba9f" : "#a39a80", 0.08, 6, 0.1);
    g.globalAlpha = 0.5; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 14, 70), U(r, 4, 14), U(r, -0.2, 0.2), 0, 7); g.fill();
  }
  g.globalAlpha = 0.35; g.strokeStyle = "#857c64"; g.lineWidth = 5;
  for (let y = 20; y < 1024; y += 46) { g.beginPath(); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + 9 * Math.sin(x / 70 + y)); g.stroke(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 220; i++) { g.fillStyle = jit(r, i % 4 ? "#6f6856" : "#e9e2d0", 0.2); g.beginPath(); g.arc(U(r, 0, 1024), U(r, 0, 1024), U(r, 2, 7), 0, 7); g.fill(); }
});
/** rock for boulders on the sea bed */
export const seaRockHD = () => ctex("seaRockHD", 512, 512, (g, r) => {
  g.fillStyle = "#7f8a86"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 200; i++) { g.fillStyle = jit(r, i % 2 ? "#6c7874" : "#95a09a", 0.12); g.globalAlpha = 0.5; g.beginPath(); g.arc(U(r, 0, 512), U(r, 0, 512), U(r, 6, 40), 0, 7); g.fill(); }
  g.globalAlpha = 1;
});
/** ocean surface: deep blue with lighter swell bands and white crest flecks */
export const oceanHD = () => ctex("oceanHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#1f6fae"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = jit(r, i % 2 ? "#2a82c2" : "#1a5f9a", 0.08); g.globalAlpha = 0.55; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 40, 160), U(r, 6, 18), 0, 0, 7); g.fill(); }
  g.globalAlpha = 0.9; g.fillStyle = "#e9f6ff";
  for (let i = 0; i < 120; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), w = U(r, 8, 30); g.beginPath(); g.ellipse(x, y, w, w * 0.18, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1;
});
/** ship hull side: navy with red boot-top band and a white sheer line; portholes in a row */
export const hullHD = (key: string, base: string) => ctex("hull" + key, 1024, 256, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 60; i++) { g.fillStyle = jit(r, base, 0.1); g.globalAlpha = 0.35; g.fillRect(U(r, 0, 1024), U(r, 0, 200), U(r, 20, 90), U(r, 6, 20)); }
  g.globalAlpha = 1; g.fillStyle = "#b8332a"; g.fillRect(0, 205, 1024, 51);
  g.fillStyle = "#f1efe6"; g.fillRect(0, 0, 1024, 14);
  for (let x = 30; x < 1024; x += 64) { g.fillStyle = "#e9e2d0"; g.beginPath(); g.arc(x, 60, 9, 0, 7); g.fill(); g.fillStyle = "#24304a"; g.beginPath(); g.arc(x, 60, 6, 0, 7); g.fill(); }
});
/** white superstructure with a band of dark bridge windows */
export const cabinHD = () => ctex("cabinHD", 512, 256, (g) => {
  g.fillStyle = "#f1efe6"; g.fillRect(0, 0, 512, 256);
  g.fillStyle = "#2b3550"; for (let x = 16; x < 512; x += 52) g.fillRect(x, 60, 38, 46);
  g.fillStyle = "#d8d4c8"; g.fillRect(0, 160, 512, 8);
});

/** chunky O2 gauge face: label, arc scale with a red zone at the low end, counter window */
export const gaugeTex = (read: string) => ctex("gauge" + read, 512, 512, (g) => {
  g.fillStyle = "#1e2226"; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
  g.fillStyle = "#f4efe0"; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  g.lineWidth = 34; g.strokeStyle = "#d8392e"; g.beginPath(); g.arc(256, 256, 178, a0, a0 + (a1 - a0) * 0.16); g.stroke();
  g.strokeStyle = "#e8b33a"; g.beginPath(); g.arc(256, 256, 178, a0 + (a1 - a0) * 0.16, a0 + (a1 - a0) * 0.32); g.stroke();
  g.strokeStyle = "#3fa05a"; g.beginPath(); g.arc(256, 256, 178, a0 + (a1 - a0) * 0.32, a1); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 8;
  for (let i = 0; i <= 10; i++) { const a = a0 + ((a1 - a0) * i) / 10; g.beginPath(); g.moveTo(256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150); g.lineTo(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200); g.stroke(); }
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(78); g.fillText("O₂", 256, 170);
  g.fillStyle = "#1e2226"; g.fillRect(150, 300, 212, 92);
  g.fillStyle = "#ffe9a8"; g.font = font(64); g.fillText(read, 256, 349);
});
/** depth dial: DEPTH + metres counter */
export const depthTex = () => ctex("depthTex", 512, 512, (g) => {
  g.fillStyle = "#1e2226"; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
  g.fillStyle = "#eef2f0"; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.fill();
  g.strokeStyle = INK; g.lineWidth = 7;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190); g.lineTo(256 + Math.cos(a) * 214, 256 + Math.sin(a) * 214); g.stroke(); }
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(64); g.fillText("DEPTH", 256, 160);
  g.fillStyle = "#1e2226"; g.fillRect(96, 222, 320, 110); g.fillStyle = "#ffe9a8"; g.font = font(84); g.fillText("480 m", 256, 280);
});
/** warning screen: black-green CRT with a warning triangle and AFT FLOODED */
export const screenTex = (on: boolean) => ctex("screen" + on, 512, 384, (g) => {
  g.fillStyle = on ? "#3a0a0a" : "#120606"; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = on ? "#ff5a3c" : "#7a2a20"; g.lineWidth = 14; g.strokeRect(18, 18, 476, 348);
  const c = on ? "#ffd23c" : "#8a6a20";
  g.fillStyle = c; g.beginPath(); g.moveTo(256, 50); g.lineTo(336, 190); g.lineTo(176, 190); g.closePath(); g.fill();
  g.fillStyle = "#2a0808"; g.font = font(100); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", 256, 140);
  g.fillStyle = on ? "#ffe2d0" : "#8a5a4a"; g.font = font(70); g.fillText("AFT", 256, 246); g.fillText("FLOODED", 256, 318);
});
/** scribbled card taped to the wall */
export const noteTex = () => ctex("noteTex", 512, 384, (g, r) => {
  g.fillStyle = "#f7f0da"; g.fillRect(24, 24, 464, 336);
  g.fillStyle = "rgba(220,210,170,0.8)"; g.fillRect(200, 6, 112, 40); g.fillRect(30, 320, 90, 40);
  g.save(); g.translate(256, 192); g.rotate(-0.04);
  g.fillStyle = "#c0272d"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(64);
  g.fillText("DON'T MOVE.", 0, -56); g.fillStyle = "#1d2a5a"; g.fillText("DON'T TALK.", 0, 46);
  g.restore();
  g.strokeStyle = "#c0272d"; g.lineWidth = 7; g.beginPath(); g.moveTo(80, 330); g.lineTo(440, 318); g.stroke();
  void r;
});
/** tear-off calendar page */
export const calTex = (day: number) => ctex("cal" + day, 384, 448, (g) => {
  g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, 384, 448);
  g.fillStyle = "#c0353a"; g.fillRect(0, 0, 384, 110);
  for (const x of [96, 288]) { g.fillStyle = "#2a2630"; g.beginPath(); g.arc(x, 18, 14, 0, 7); g.fill(); }
  g.fillStyle = "#fbf6ea"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(64); g.fillText("DAY", 192, 66);
  g.fillStyle = INK; g.font = font(240); g.fillText(String(day), 192, 290);
});
/** newspaper front page (spins in) */
export const newsTex = () => ctex("newsTex", 640, 800, (g, r) => {
  g.fillStyle = "#f2ecdc"; g.fillRect(0, 0, 640, 800);
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(70); g.fillText("THE DAILY NEWS", 320, 70);
  g.fillRect(30, 115, 580, 6); g.fillRect(30, 128, 580, 2);
  g.font = font(92); g.fillText("2 MEN", 320, 215); g.fillText("TRAPPED", 320, 315); g.font = font(64); g.fillText("ON SEA FLOOR", 320, 405);
  g.fillStyle = "#9aa6ae"; g.fillRect(40, 460, 270, 190);
  g.fillStyle = "#f3c11f"; g.beginPath(); g.ellipse(175, 560, 90, 42, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke();
  g.fillStyle = "#6b6a66";
  for (let y = 470; y < 760; y += 22) { g.fillRect(335, y, 250 - (y % 3) * 20, 9); }
  for (let y = 670; y < 760; y += 22) g.fillRect(40, y, 260 - (y % 4) * 15, 9);
  void r;
});
/** name card: white card, ink border, black name */
export const nameTex = (name: string) => ctex("name" + name, 512, 192, (g) => {
  g.fillStyle = INK; g.fillRect(0, 0, 512, 192);
  g.fillStyle = "#ffffff"; g.fillRect(12, 12, 488, 168);
  g.fillStyle = "#f07a22"; g.fillRect(12, 12, 20, 168);
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(110); g.fillText(name, 266, 100);
});
/** PISCES III side lettering */
export const subName = () => ctex("subName", 1024, 160, (g) => {
  g.fillStyle = "#f3c11f"; g.fillRect(0, 0, 1024, 160);
  g.fillStyle = "#1c1420"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(120); g.fillText("PISCES III", 512, 86);
});
/** frost over the porthole glass: white crystals from the rim inward, alpha only */
export const frostTex = () => ctex("frostTex", 512, 512, (g, r) => {
  g.save(); g.beginPath(); g.arc(256, 256, 250, 0, 7); g.clip();
  const gr = g.createRadialGradient(256, 256, 60, 256, 256, 250); gr.addColorStop(0, "rgba(235,245,255,0.15)"); gr.addColorStop(1, "rgba(235,245,255,0.95)");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 4;
  for (let i = 0; i < 70; i++) {
    const a = U(r, 0, 7), r0 = 250, r1 = U(r, 120, 230), x0 = 256 + Math.cos(a) * r0, y0 = 256 + Math.sin(a) * r0, x1 = 256 + Math.cos(a) * r1, y1 = 256 + Math.sin(a) * r1;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    for (let k = 1; k < 4; k++) { const t = k / 4, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a + s * 0.8) * 18, y + Math.sin(a + s * 0.8) * 18); g.stroke(); } }
  }
  g.restore();
});
/** soft vertical gradient for light beams: bright at the lamp (v = 1), gone at the far end */
export const beamTex = () => ctex("beamTex", 64, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
});
/** soft round pool (additive light spot on the sand) */
export const poolTex = () => ctex("poolTex", 256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.6, "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});
