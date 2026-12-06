// Painted canvas textures for "Wojtek": troopship hull, NO ANIMALS sign, notice board, truck door 22, tent canvas,
// corrugated tin, the Mediterranean map with the red arrow, stencilled crates, dirt, plaster/stone.
import { ctex, jit } from "./paint";

const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
export const PFONT = '"WojCap", "Inter", sans-serif';
const font = (px: number, wt = 900) => `${wt} ${px}px ${PFONT}`;
const INK = "#1c1612";

/** grey troopship hull: plates, rivet seams, a row of portholes, red below the waterline (tile 32 m x 8 m) */
export const hullHD = () => ctex("hullHD", 2048, 512, (g, r) => {
  g.fillStyle = "#8f979e"; g.fillRect(0, 0, 2048, 512);
  for (let x = 0; x < 2048; x += 128) for (let y = 0; y < 400; y += 100) { g.fillStyle = jit(r, "#8f979e", 0.05, 3, 0.05); g.fillRect(x + 2, y + 2, 124, 96); }
  g.fillStyle = "rgba(40,44,50,0.45)"; for (let x = 0; x < 2048; x += 128) g.fillRect(x, 0, 3, 400); for (let y = 0; y < 400; y += 100) g.fillRect(0, y, 2048, 3);
  for (let x = 40; x < 2048; x += 90) { g.fillStyle = "#3a3f46"; g.beginPath(); g.arc(x, 70, 17, 0, 7); g.fill(); g.fillStyle = "#c9d6de"; g.beginPath(); g.arc(x, 70, 11, 0, 7); g.fill(); }
  g.fillStyle = "#a8382e"; g.fillRect(0, 400, 2048, 112); g.fillStyle = "#e9e5da"; g.fillRect(0, 396, 2048, 8);
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(110,80,60,0.18)"; g.fillRect(U(r, 0, 2048), U(r, 100, 390), U(r, 4, 10), U(r, 30, 120)); }
});
/** ship superstructure: white-grey with windows */
export const deckHouseHD = () => ctex("deckHouseHD", 1024, 512, (g) => {
  g.fillStyle = "#d9d9d2"; g.fillRect(0, 0, 1024, 512);
  for (let y = 60; y < 512; y += 160) for (let x = 30; x < 1024; x += 80) { g.fillStyle = "#2f3a48"; g.fillRect(x, y, 44, 56); g.fillStyle = "#6a8aa8"; g.fillRect(x + 4, y + 4, 36, 18); }
  g.fillStyle = "rgba(60,60,60,0.35)"; for (let y = 0; y < 512; y += 160) g.fillRect(0, y, 1024, 5);
});
/** white sign board, bold black text (the NO ANIMALS sign) */
export const boardTex = (key: string, lines: [string, number][], w = 1024, h = 640, bg = "#f6f3ea") => ctex("board" + key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.lineWidth = 26; g.strokeStyle = "#2a1e16"; g.strokeRect(13, 13, w - 26, h - 26);
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle";
  const tot = lines.reduce((a, [, px]) => a + px * 1.15, 0);
  let y = h / 2 - tot / 2;
  for (const [s, px] of lines) { g.font = font(px); y += px * 0.575; g.fillText(s, w / 2, y); y += px * 0.575; }
});
export const noAnimalsTex = () => boardTex("noanimals", [["NO", 190], ["ANIMALS", 190]], 1024, 640);
export const noticeTex = () => ctex("notice", 1024, 768, (g, r) => {
  g.fillStyle = "#7a5a3a"; g.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 30; i++) { g.fillStyle = jit(r, "#7a5a3a", 0.1); g.fillRect(0, i * 26, 1024, 24); }
  g.fillStyle = "#f6f1e2"; g.fillRect(70, 60, 884, 648); g.strokeStyle = "#2a1e16"; g.lineWidth = 8; g.strokeRect(70, 60, 884, 648);
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = font(120); g.fillText("BY ORDER:", 512, 190);
  g.font = font(96); g.fillText("NO ANIMALS", 512, 340); g.fillText("NO PETS", 512, 460); g.fillText("NO MASCOTS", 512, 580);
  g.fillStyle = "#c4202c"; for (const y of [400, 520]) { g.beginPath(); g.arc(512, y, 10, 0, 7); g.fill(); }
  for (const [x, y] of [[100, 90], [924, 90], [100, 678], [924, 678]]) { g.fillStyle = "#c9a13a"; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
});
/** olive truck cab side with the stencilled 22 on the door */
export const truckDoorTex = () => ctex("truck22", 512, 512, (g, r) => {
  g.fillStyle = "#6b7a34"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(200,170,120,0.12)"; g.fillRect(U(r, 0, 512), U(r, 300, 512), U(r, 20, 80), U(r, 6, 20)); }
  g.strokeStyle = "#3a3e22"; g.lineWidth = 8; g.strokeRect(90, 60, 330, 400); g.fillStyle = "#9ab0b8"; g.fillRect(120, 90, 270, 120);
  g.fillStyle = "#f2efe4"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(190); g.fillText("22", 255, 340);
});
export const oliveTex = () => ctex("olive", 256, 256, (g, r) => {
  g.fillStyle = "#6b7a34"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 30; i++) { g.fillStyle = jit(r, "#6b7a34", 0.08); g.fillRect(U(r, 0, 256), U(r, 0, 256), U(r, 10, 60), U(r, 4, 12)); }
});
/** army canvas (tents, truck tilt): khaki-sand weave with seams */
export const canvasHD = (key = "canvas", base = "#c9b48a") => ctex(key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 500; i++) { g.fillStyle = jit(r, base, 0.06, 4, 0.08); g.globalAlpha = 0.5; g.fillRect(U(r, 0, 1024), U(r, 0, 1024), U(r, 20, 120), U(r, 3, 8)); }
  g.globalAlpha = 1; g.fillStyle = "rgba(90,70,40,0.35)"; for (let x = 0; x < 1024; x += 256) g.fillRect(x, 0, 6, 1024);
});
/** corrugated tin */
export const tinHD = () => ctex("tin", 512, 512, (g, r) => {
  for (let x = 0; x < 512; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, "#8e959a"); gr.addColorStop(0.5, "#b9bfc2"); gr.addColorStop(1, "#7d8489"); g.fillStyle = gr; g.fillRect(x, 0, 16, 512); }
  for (let i = 0; i < 14; i++) { g.fillStyle = "rgba(150,80,40,0.25)"; g.fillRect(U(r, 0, 512), U(r, 300, 512), U(r, 20, 90), U(r, 10, 160)); }
  g.fillStyle = "rgba(50,50,55,0.4)"; g.fillRect(0, 250, 512, 4);
});
/** the Mediterranean map: sea, coasts, a red arrow across the sea to Italy (2048 x 1280) */
export const medMapTex = () => ctex("medmap", 2048, 1280, (g, r) => {
  g.fillStyle = "#e9dcb8"; g.fillRect(0, 0, 2048, 1280);
  g.fillStyle = "#7fb2cf"; g.fillRect(60, 60, 1928, 1160);
  const land = (pts: number[][], c = "#e2c98f") => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.strokeStyle = "#7a6040"; g.lineWidth = 6; g.stroke(); };
  land([[60, 60], [1988, 60], [1988, 260], [1700, 300], [1500, 250], [1300, 330], [1150, 300], [1060, 360], [960, 330], [880, 300], [760, 360], [600, 380], [420, 330], [300, 420], [200, 480], [60, 520]]); // Europe
  land([[880, 300], [960, 330], [1010, 420], [1080, 520], [1180, 620], [1260, 700], [1220, 760], [1150, 700], [1100, 650], [1030, 560], [960, 470], [900, 390]]); // Italy
  land([[1150, 790], [1240, 780], [1250, 830], [1170, 840]]); // Sicily
  land([[60, 900], [400, 860], [700, 900], [900, 860], [1100, 940], [1400, 960], [1700, 1000], [1988, 940], [1988, 1220], [60, 1220]]); // North Africa
  land([[1700, 300], [1988, 260], [1988, 800], [1820, 820], [1760, 700], [1640, 560], [1560, 420]]); // the Levant / Turkey
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(U(r, 100, 1900), U(r, 400, 850), U(r, 30, 90), 3); }
  g.strokeStyle = "rgba(60,80,100,0.25)"; g.lineWidth = 3; for (let x = 60; x < 1988; x += 240) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x, 1220); g.stroke(); } for (let y = 60; y < 1220; y += 240) { g.beginPath(); g.moveTo(60, y); g.lineTo(1988, y); g.stroke(); }
  // the arrow: from Egypt / the Levant coast across the sea to the heel of Italy
  g.strokeStyle = "#c4202c"; g.lineWidth = 30; g.lineCap = "round"; g.beginPath(); g.moveTo(1700, 900); g.quadraticCurveTo(1450, 700, 1180, 640); g.stroke();
  g.fillStyle = "#c4202c"; g.beginPath(); g.moveTo(1120, 625); g.lineTo(1230, 580); g.lineTo(1215, 700); g.closePath(); g.fill();
  g.fillStyle = "#3a2a1a"; g.font = font(64, 800); g.textAlign = "center"; g.fillText("ITALY", 980, 430); g.fillText("MEDITERRANEAN SEA", 760, 700);
});
/** stencilled ammunition crate face */
export const crateHD = () => ctex("crateHD", 512, 384, (g, r) => {
  g.fillStyle = "#9a7444"; g.fillRect(0, 0, 512, 384);
  for (let y = 0; y < 384; y += 96) { g.fillStyle = jit(r, "#9a7444", 0.08); g.fillRect(0, y + 3, 512, 90); g.fillStyle = "#6e512c"; g.fillRect(0, y, 512, 4); }
  g.fillStyle = "#7d5b33"; g.fillRect(0, 0, 44, 384); g.fillRect(468, 0, 44, 384);
  g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(96); g.fillText("25 PDR", 256, 160); g.font = font(40, 800); g.fillText("HANDLE WITH CARE", 256, 270);
});
/** churned brown mud / dirt path */
export const dirtHD = (key = "dirt", base = "#8a6a4c") => ctex(key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 700; i++) { g.fillStyle = jit(r, base, 0.12, 6, 0.12); g.globalAlpha = 0.5; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 8, 50), U(r, 4, 20), U(r, 0, 3), 0, 7); g.fill(); }
  g.globalAlpha = 1; for (let i = 0; i < 200; i++) { g.fillStyle = jit(r, "#5a4330", 0.2); g.beginPath(); g.arc(U(r, 0, 1024), U(r, 0, 1024), U(r, 2, 5), 0, 7); g.fill(); }
});
/** grey rock */
export const greyRockHD = () => ctex("greyRock", 512, 512, (g, r) => {
  g.fillStyle = "#9a9188"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) { g.fillStyle = jit(r, "#9a9188", 0.14, 6, 0.1); g.globalAlpha = 0.6; g.beginPath(); g.ellipse(U(r, 0, 512), U(r, 0, 512), U(r, 10, 50), U(r, 6, 26), U(r, 0, 3), 0, 7); g.fill(); }
  g.globalAlpha = 1; g.strokeStyle = "rgba(60,50,45,0.4)"; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const x = U(r, 0, 512), y = U(r, 0, 512); g.beginPath(); g.moveTo(x, y); g.lineTo(x + U(r, -40, 40), y + U(r, 20, 80)); g.stroke(); }
});
/** cream ruined-monastery wall with dark window holes */
export const monasteryTex = () => ctex("monastery", 1024, 512, (g, r) => {
  g.fillStyle = "#d8ccb4"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 80; i++) { g.fillStyle = jit(r, "#d8ccb4", 0.1); g.fillRect(U(r, 0, 1024), U(r, 0, 512), U(r, 20, 80), U(r, 10, 30)); }
  for (let x = 40; x < 1024; x += 70) for (const y of [120, 300]) { g.fillStyle = "#3a3430"; g.fillRect(x, y, 30, 60); }
});
/** outdoor ground with visible detail at 8 m tiles: broad tone patches, blotches, pebbles, tufts, tyre ruts */
export const groundHD = (key: string, base: string, dark: string, light: string, tuft = "#8a8a4a", ruts = false) => ctex("ground" + key, 1024, 1024, (g, r) => {
  const wrap = (f: (dx: number, dy: number) => void) => { for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) f(dx, dy); };
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  // broad tonal blotches
  for (let i = 0; i < 30; i++) { g.fillStyle = i % 2 ? dark : light; g.globalAlpha = 0.28; const x = U(r, 0, 1024), y = U(r, 0, 1024), rx = U(r, 90, 280), ry = U(r, 50, 170), a = U(r, 0, 3);
    wrap((dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, a, 0, 7); g.fill(); }); }
  // distinct flat patches with a soft inked edge (like snow / sand patches in a painted background)
  g.globalAlpha = 1;
  for (let i = 0; i < 9; i++) {
    const cx = U(r, 0, 1024), cy = U(r, 0, 1024), R0 = U(r, 50, 120), n = 14, pts: [number, number][] = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, rr = R0 * U(r, 0.6, 1.15); pts.push([Math.cos(a) * rr * 1.6, Math.sin(a) * rr * 0.8]); }
    const col = i % 3 === 0 ? dark : light;
    wrap((dx, dy) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo : g.moveTo).call(g, cx + dx + x, cy + dy + y)); g.closePath();
      g.fillStyle = col; g.globalAlpha = 0.75; g.fill(); g.globalAlpha = 0.35; g.strokeStyle = "#3a2c20"; g.lineWidth = 3; g.stroke(); });
  }
  // cracks
  g.globalAlpha = 0.4; g.strokeStyle = "#4a3828"; g.lineWidth = 2.5;
  for (let i = 0; i < 26; i++) { let x = U(r, 0, 1024), y = U(r, 0, 1024); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += U(r, -40, 40); y += U(r, -20, 20); g.lineTo(x, y); } g.stroke(); }
  // grain
  g.globalAlpha = 0.5;
  for (let i = 0; i < 700; i++) { g.fillStyle = jit(r, i % 3 ? base : dark, 0.14, 5, 0.12); g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 5, 26), U(r, 2, 9), U(r, 0, 3), 0, 7); g.fill(); }
  // inked pebbles
  g.globalAlpha = 1;
  for (let i = 0; i < 140; i++) { const x = U(r, 20, 1004), y = U(r, 20, 1004), s = U(r, 6, 18);
    g.fillStyle = jit(r, dark, 0.15); g.beginPath(); g.ellipse(x, y, s, s * 0.65, 0, 0, 7); g.fill();
    g.strokeStyle = "#2e2218"; g.lineWidth = 2; g.stroke();
    g.fillStyle = jit(r, light, 0.08); g.beginPath(); g.ellipse(x - s * 0.2, y - s * 0.2, s * 0.55, s * 0.3, 0, 0, 7); g.fill(); }
  // grass tufts
  g.strokeStyle = tuft; g.lineWidth = 4; g.lineCap = "round";
  for (let i = 0; i < 70; i++) { const x = U(r, 20, 1004), y = U(r, 20, 1004); for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + U(r, -16, 16), y - U(r, 12, 30)); g.stroke(); } }
  if (ruts) { g.fillStyle = dark; g.globalAlpha = 0.45; for (const y of [300, 360, 660, 720]) g.fillRect(0, y, 1024, 22); g.globalAlpha = 1; }
});
/** painted mountain side for cones (u wraps around, v = 0 foot .. 1 peak): ridge lines, strata, scrub, optional snow cap */
export const mountainHD = (key: string, base: string, dark: string, light: string, snow = 0, scrub = "#6e7040") => ctex("mtn" + key, 1024, 1024, (g, r) => {
  const H = 1024, grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, light); grd.addColorStop(0.55, base); grd.addColorStop(1, dark);
  g.fillStyle = grd; g.fillRect(0, 0, 1024, H);
  // shaded faces between ridges
  for (let k = 0; k < 4; k++) { const x0 = k * 256 + U(r, 40, 100); g.fillStyle = dark; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(x0, 0);
    let x = x0; for (let y = 0; y <= H; y += 64) { x += U(r, -10, 28); g.lineTo(x, y); } g.lineTo(x + U(r, 60, 140), H); g.lineTo(x0 + 70, 0); g.closePath(); g.fill(); }
  // strata dashes
  g.globalAlpha = 0.3; g.strokeStyle = dark; g.lineWidth = 5;
  for (let i = 0; i < 90; i++) { const x = U(r, 0, 1024), y = U(r, 250, 1000), l = U(r, 20, 70); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + U(r, -6, 6)); g.stroke(); }
  // ridge ink lines from the peak downwards
  g.globalAlpha = 0.65; g.strokeStyle = "#3a2e28"; g.lineWidth = 6; g.lineCap = "round";
  for (let k = 0; k < 8; k++) { let x = k * 128 + U(r, 0, 60), y = 0; g.beginPath(); g.moveTo(x, y); const end = U(r, 380, 900);
    while (y < end) { y += U(r, 40, 80); x += U(r, -30, 30); g.lineTo(x, y); } g.stroke(); }
  // scrub dots on the lower slopes
  g.globalAlpha = 0.8;
  for (let i = 0; i < 160; i++) { const x = U(r, 0, 1024), y = U(r, 620, 1010), s = U(r, 5, 13); g.fillStyle = jit(r, scrub, 0.15); g.beginPath(); g.ellipse(x, y, s * 1.4, s, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  if (snow > 0) { // jagged cap with an ink edge and blue shade streaks
    const sy = H * snow; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, sy);
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, sy + U(r, -0.35, 0.45) * sy * (x % 64 ? 0.6 : 1.2));
    g.lineTo(1024, 0); g.closePath(); g.fillStyle = "#f3f3f0"; g.fill(); g.strokeStyle = "#3a2e28"; g.lineWidth = 5; g.globalAlpha = 0.7; g.stroke();
    g.globalAlpha = 0.45; g.strokeStyle = "#a9b6cc"; g.lineWidth = 16;
    for (let k = 0; k < 10; k++) { const x = U(r, 0, 1024); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + U(r, -40, 40), sy * U(r, 0.6, 1.1)); g.stroke(); }
    g.globalAlpha = 1;
  }
});
/** soft macro patches with alpha (overlay to break ground tiling) */
export const macroHD = (dark: string) => ctex("macro" + dark, 1024, 1024, (g, r) => {
  g.clearRect(0, 0, 1024, 1024); g.filter = "blur(30px)";
  for (let i = 0; i < 34; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), rx = U(r, 60, 220), ry = U(r, 40, 140), a = U(r, 0, 3);
    g.fillStyle = i % 3 ? dark : "#fff4dc"; g.globalAlpha = i % 3 ? U(r, 0.18, 0.32) : U(r, 0.12, 0.22);
    for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) { g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, a, 0, 7); g.fill(); } }
  g.filter = "none"; g.globalAlpha = 1;
});
/** a long wispy painted cloud streak with a thin ink edge and a cool underside */
export const streakHD = (seed: number) => ctex("streak" + seed, 1024, 256, (g, r) => {
  for (let k = 0; k < seed; k++) r();
  const lobes: [number, number, number][] = [], n = 7 + Math.floor(U(r, 0, 5));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; lobes.push([80 + t * 864 + U(r, -20, 20), 150 + U(r, -18, 10), (18 + 40 * Math.sin(Math.PI * t)) * U(r, 0.7, 1.2)]); }
  const path = (k: number, dy: number) => { g.beginPath(); for (const [x, y, rr] of lobes) { g.moveTo(x + rr * 2 * k, y + dy); g.ellipse(x, y + dy, rr * 2 * k, rr * k, 0, 0, 7); } };
  g.fillStyle = "rgba(40,50,80,0.55)"; path(1.07, 2); g.fill();
  g.fillStyle = "#c9d6ea"; path(1, 0); g.fill();
  g.fillStyle = "#ffffff"; path(0.86, -7); g.fill();
});
/** the moon: a pale disc with craters and an ink edge */
export const moonHD = () => ctex("moonHD", 256, 256, (g, r) => {
  g.fillStyle = "#f4efd8"; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.fill();
  g.fillStyle = "#d8d0b4"; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(U(r, 60, 190), U(r, 60, 190), U(r, 8, 22), 0, 7); g.fill(); }
  g.strokeStyle = "#3a3428"; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.stroke();
});
