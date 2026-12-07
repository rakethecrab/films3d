// Painted canvas textures for "No Tent" (K2, 1954): the painted altitude boulder, stencilled expedition crates, the
// chalk roster, the tricolour, the 1964 newspaper, the court plate, the 2007 report, the giant thermometer scale, the
// "ARIA" jar labels, the summit marker, the mustard tent canvas, the cloud sea, ice + rock faces, bunting, a K2 photo.
import { ctex, jit } from "./paint";

const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
const PF = '"WojCap", "Inter", sans-serif';
const font = (px: number, wt = 900) => `${wt} ${px}px ${PF}`;
const INK = "#1c1612";
const center = (g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, col: string, stroke?: [string, number]) => {
  g.font = font(px); g.textAlign = "center"; g.textBaseline = "middle";
  if (stroke) { g.lineJoin = "round"; g.lineWidth = stroke[1]; g.strokeStyle = stroke[0]; g.strokeText(s, x, y); }
  g.fillStyle = col; g.fillText(s, x, y);
};

/** dark boulder face with white painted, slightly dripping letters "K2 · 8,100 m" (1024 x 512) */
export const k2RockTex = () => ctex("k2rock", 1024, 512, (g, r) => {
  g.fillStyle = "#2B2626"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) { g.fillStyle = jit(r, "#3a3333", 0.25, 4, 0.1); g.globalAlpha = 0.6; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 512), U(r, 8, 60), U(r, 4, 20), U(r, -1, 1), 0, 7); g.fill(); }
  g.globalAlpha = 1; g.strokeStyle = "#141010"; g.lineWidth = 5;
  for (let i = 0; i < 9; i++) { g.beginPath(); let x = U(r, 0, 1024), y = U(r, 0, 512); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += U(r, -90, 90); y += U(r, 20, 70); g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = "#f4f1ea"; g.font = font(190); g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("K2", 512, 150);
  g.font = font(150); g.fillText("8,100 m", 512, 340);
  for (const [x, y, l] of [[400, 205, 50], [560, 210, 34], [330, 400, 60], [470, 405, 30], [640, 400, 46], [720, 398, 24]]) { g.fillRect(x - 5, y, 10, l); g.beginPath(); g.arc(x, y + l, 8, 0, 7); g.fill(); }
});

/** wooden crate side stencilled "SPEDIZIONE ITALIANA AL K2 · 1954" (768 x 384) */
export const crateK2Tex = () => ctex("crateK2", 768, 384, (g, r) => {
  for (let i = 0; i < 6; i++) { g.fillStyle = jit(r, "#9C6B3C", 0.08, 4, 0.12); g.fillRect(0, i * 64, 768, 64); g.fillStyle = "rgba(40,24,12,0.55)"; g.fillRect(0, i * 64 + 61, 768, 3);
    for (let k = 0; k < 14; k++) { g.fillStyle = "rgba(60,36,18,0.18)"; g.fillRect(U(r, 0, 768), i * 64 + U(r, 6, 56), U(r, 40, 220), 2); } }
  g.fillStyle = "#6a4424"; g.fillRect(0, 0, 768, 22); g.fillRect(0, 362, 768, 22); g.fillRect(0, 0, 22, 384); g.fillRect(746, 0, 22, 384);
  g.fillStyle = "#1c1612"; g.globalAlpha = 0.9;
  g.font = font(64); g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("SPEDIZIONE", 384, 110); g.fillText("ITALIANA AL K2", 384, 196); g.font = font(78); g.fillText("1954", 384, 290);
  g.globalAlpha = 1;
});

/** chalk roster on a slate (640 x 800); the circle is a separate fx card */
export const rosterTex = () => ctex("roster", 640, 800, (g, r) => {
  g.fillStyle = "#7a5230"; g.fillRect(0, 0, 640, 800);
  g.fillStyle = "#2f3a34"; g.fillRect(30, 30, 580, 740);
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(U(r, 30, 600), U(r, 30, 760), U(r, 30, 160), U(r, 4, 16)); }
  g.fillStyle = "#eef0ea"; g.font = font(54); g.textAlign = "center"; g.fillText("SQUADRA", 320, 100);
  g.fillRect(120, 128, 400, 5);
  const names = ["ABRAM", "ANGELINO", "COMPAGNONI", "FLOREANINI", "GALLOTTI", "LACEDELLI", "PAGANI", "PUCHOZ", "REY", "RINALDO"];
  g.font = font(40, 800); g.textAlign = "left";
  names.forEach((n, i) => g.fillText(n, 90, 180 + i * 46));
  g.font = font(48); g.fillText("BONATTI W. — 24", 90, 700);
});

/** the Italian tricolour (green, white, red) 600 x 400 */
export const tricolourTex = () => ctex("tricolour", 600, 400, (g) => {
  g.fillStyle = "#009246"; g.fillRect(0, 0, 200, 400); g.fillStyle = "#ffffff"; g.fillRect(200, 0, 200, 400); g.fillStyle = "#CE2B37"; g.fillRect(400, 0, 200, 400);
});

/** the 1964 broadsheet: generic masthead, the headline, a cartoon photo of the red-anorak climber (720 x 960) */
export const newsTex = () => ctex("gazzetta", 720, 960, (g, r) => {
  g.fillStyle = "#f2ead8"; g.fillRect(0, 0, 720, 960);
  for (let i = 0; i < 80; i++) { g.fillStyle = "rgba(120,100,70,0.06)"; g.fillRect(U(r, 0, 720), U(r, 0, 960), U(r, 20, 120), U(r, 10, 60)); }
  center(g, "LA GAZZETTA", 360, 78, 92, INK);
  g.fillStyle = INK; g.fillRect(30, 132, 660, 6); g.fillRect(30, 178, 660, 3);
  g.font = font(30, 800); g.textAlign = "center"; g.fillText("ROMA  ·  1964", 360, 158);
  center(g, "K2: L'OSSIGENO", 360, 250, 74, INK);
  center(g, "DI BONATTI?", 360, 336, 86, "#a3161f");
  // the photo
  g.fillStyle = "#c9c2b2"; g.fillRect(70, 400, 580, 380); g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(70, 400, 580, 380);
  g.fillStyle = "#e9eef4"; g.beginPath(); g.moveTo(70, 780); g.lineTo(300, 520); g.lineTo(420, 610); g.lineTo(520, 470); g.lineTo(650, 640); g.lineTo(650, 780); g.closePath(); g.fill();
  g.fillStyle = "#D7263D"; g.beginPath(); g.ellipse(360, 690, 62, 80, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(360, 568, 58, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#1F3A5F"; g.beginPath(); g.arc(360, 556, 60, Math.PI * 1.05, Math.PI * 1.95); g.fill(); g.stroke();
  g.fillStyle = "#F28C28"; for (const x of [282, 438]) { g.fillRect(x - 20, 600, 40, 120); g.strokeRect(x - 20, 600, 40, 120); }
  g.fillStyle = INK; g.beginPath(); g.arc(342, 575, 6, 0, 7); g.arc(378, 575, 6, 0, 7); g.fill();
  for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(30,24,18,0.35)"; g.fillRect(60, 812 + i * 22, 600, 8); }
});

/** brass plate "TRIBUNALE · 1966" on walnut (768 x 192) */
export const plateTex = () => ctex("tribunale", 768, 192, (g) => {
  g.fillStyle = "#5B3A29"; g.fillRect(0, 0, 768, 192);
  const gr = g.createLinearGradient(0, 30, 0, 162); gr.addColorStop(0, "#f2d488"); gr.addColorStop(1, "#b8893b");
  g.fillStyle = gr; g.fillRect(40, 30, 688, 132); g.strokeStyle = "#6a4a1e"; g.lineWidth = 6; g.strokeRect(40, 30, 688, 132);
  center(g, "TRIBUNALE · 1966", 384, 98, 74, "#3a2a10");
});

/** the 2007 report cover; stamped adds the red "APPROVATO" (720 x 960) */
export const reportTex = (stamped: boolean) => ctex("report" + stamped, 720, 960, (g, r) => {
  g.fillStyle = "#EFE6D2"; g.fillRect(0, 0, 720, 960);
  g.fillStyle = "#2e4a6a"; g.fillRect(0, 0, 720, 70); g.fillRect(0, 890, 720, 70);
  center(g, "K2", 360, 250, 200, INK);
  center(g, "UNA STORIA", 360, 420, 82, INK);
  center(g, "FINITA", 360, 510, 82, INK);
  g.fillStyle = INK; g.fillRect(200, 580, 320, 5);
  center(g, "CAI · 2007", 360, 650, 56, "#2e4a6a");
  if (stamped) {
    g.save(); g.translate(380, 790); g.rotate(-0.16);
    g.strokeStyle = "#c4202c"; g.lineWidth = 12; g.strokeRect(-260, -66, 520, 132);
    g.globalAlpha = 0.92; center(g, "APPROVATO", 0, 4, 92, "#c4202c"); g.restore();
    for (let i = 0; i < 30; i++) { g.fillStyle = "#EFE6D2"; g.globalAlpha = 0.5; g.fillRect(U(r, 130, 640), U(r, 720, 860), U(r, 4, 14), U(r, 2, 6)); }
    g.globalAlpha = 1;
  }
});

/** giant thermometer scale face (256 x 1024): white card, ticks, -10 .. -50, red-ringed -50 */
export const thermoTex = () => ctex("thermo", 256, 1024, (g) => {
  g.fillStyle = "#f6f3ea"; g.fillRect(0, 0, 256, 1024);
  g.fillStyle = INK; g.textAlign = "right"; g.textBaseline = "middle";
  for (let k = 0; k <= 6; k++) { const y = 110 + k * 135; g.fillRect(160, y - 4, 70, 8); g.font = font(56); g.fillText(k === 0 ? "0°" : `−${k * 10}`, 150, y);
    if (k < 6) for (let j = 1; j < 5; j++) g.fillRect(190, y + j * 27 - 2, 40, 4); }
  g.strokeStyle = "#d42f2f"; g.lineWidth = 9; g.beginPath(); g.ellipse(100, 920, 90, 52, 0, 0, 7); g.stroke();
  g.fillStyle = "#d42f2f"; g.font = font(36); g.textAlign = "center"; g.fillText("°C", 205, 990);
});

/** jar label / small signs */
export const labelTex = (text: string, bg = "#f6ecd2", fg = INK, w = 512, h = 192, px = 120) => ctex("lbl" + text + bg, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = INK; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  center(g, text, w / 2, h / 2 + 4, px, fg);
});

/** mustard-yellow tent canvas with seams and patches (512 x 512) */
export const tentTex = () => ctex("tentY", 512, 512, (g, r) => {
  g.fillStyle = "#E8B931"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 400; i++) { g.fillStyle = jit(r, "#E8B931", 0.07, 3, 0.1); g.fillRect(U(r, 0, 512), U(r, 0, 512), U(r, 4, 30), 2); }
  g.fillStyle = "rgba(120,80,10,0.35)"; for (const x of [0, 170, 340]) g.fillRect(x, 0, 5, 512);
  g.fillStyle = "#d9a826"; g.fillRect(300, 280, 90, 70); g.strokeStyle = "rgba(90,60,10,0.6)"; g.setLineDash([8, 8]); g.lineWidth = 3; g.strokeRect(300, 280, 90, 70); g.setLineDash([]);
});

/** painted sea of clouds seen from above (1024 x 1024, tiles) */
export const cloudSeaHD = (key: string, lit: string, mid: string, shade: string) => ctex("csea" + key, 1024, 1024, (g, r) => {
  g.fillStyle = shade; g.fillRect(0, 0, 1024, 1024);
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 120; i++) {
    const x = U(r, 0, 1024), y = U(r, 0, 1024), rx = U(r, 40, 130) * (1 - pass * 0.25), ry = rx * U(r, 0.45, 0.7);
    for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) {
      g.fillStyle = pass === 0 ? mid : pass === 1 ? jit(r, lit, 0.04, 2, 0.05) : lit; g.globalAlpha = pass === 2 ? 0.8 : 1;
      g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, 0, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
});

/** K2 rock face: near-black granite with the ochre band, cracks, snow ledges (1024 x 1024) */
export const k2FaceHD = (key: string, rock = "#2B2626", band = "#A0763B", snow = "#EAF0F7") => ctex("k2face" + key, 1024, 1024, (g, r) => {
  g.fillStyle = rock; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 300; i++) { g.fillStyle = jit(r, rock, 0.3, 4, 0.1); g.globalAlpha = 0.7; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 10, 80), U(r, 4, 26), U(r, -0.5, 0.5), 0, 7); g.fill(); }
  g.globalAlpha = 1;
  g.fillStyle = band; g.fillRect(0, 380, 1024, 230);
  for (let i = 0; i < 160; i++) { g.fillStyle = jit(r, band, 0.15, 6, 0.15); g.fillRect(U(r, 0, 1024), U(r, 380, 600), U(r, 30, 160), U(r, 6, 22)); }
  g.strokeStyle = "#120e0e"; g.lineWidth = 6;
  for (let i = 0; i < 26; i++) { g.beginPath(); let x = U(r, 0, 1024), y = U(r, 0, 1024); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += U(r, -60, 60); y += U(r, 30, 80); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 22; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), w = U(r, 60, 220); g.fillStyle = snow; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 18, x + w, y); g.lineTo(x + w * 0.8, y + 14); g.lineTo(x + w * 0.2, y + 12); g.closePath(); g.fill(); }
});

/** wind-packed snow with blue sastrugi streaks and sparkles (1024 x 1024) */
export const snowK2HD = (key: string, base = "#e8eef6", streak = "#c2d2ea") => ctex("snowk2" + key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 90; i++) { const x = U(r, -100, 1024), y = U(r, 0, 1024), w = U(r, 120, 420);
    for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) { g.strokeStyle = streak; g.globalAlpha = 0.55; g.lineWidth = U(r, 3, 9); g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + w / 2, y + dy + U(r, -20, 20), x + dx + w, y + dy + U(r, -8, 8)); g.stroke(); } }
  g.globalAlpha = 1;
  for (let i = 0; i < 500; i++) { g.fillStyle = "#ffffff"; g.globalAlpha = U(r, 0.4, 1); const s = U(r, 1.5, 4); g.fillRect(U(r, 0, 1024), U(r, 0, 1024), s, s); }
  g.globalAlpha = 1;
});

/** moraine on the glacier: grey rubble with multicoloured stones (1024 x 1024) */
export const moraineHD = () => ctex("moraine", 1024, 1024, (g, r) => {
  g.fillStyle = "#9a9a98"; g.fillRect(0, 0, 1024, 1024);
  const C = ["#7a7a78", "#b4b0a8", "#8a6a54", "#5a6a7a", "#c9b48a", "#6a5a5a", "#d8d4cc", "#9a8a6a"];
  for (let i = 0; i < 2600; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), s = U(r, 5, 22);
    g.fillStyle = C[Math.floor(r() * C.length)]; g.beginPath(); g.ellipse(x, y, s, s * U(r, 0.5, 0.9), U(r, 0, 3), 0, 7); g.fill();
    g.strokeStyle = "rgba(28,22,18,0.35)"; g.lineWidth = 2; g.stroke(); }
  for (let i = 0; i < 18; i++) { g.fillStyle = "rgba(234,240,247,0.85)"; g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 40, 140), U(r, 20, 50), U(r, 0, 3), 0, 7); g.fill(); }
});

/** tricolour bunting triangles along a string (1024 x 128) */
export const buntingTex = () => ctex("bunting", 1024, 128, (g) => {
  g.clearRect(0, 0, 1024, 128); g.strokeStyle = "#3a2a1e"; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 12); g.lineTo(1024, 12); g.stroke();
  const C = ["#009246", "#ffffff", "#CE2B37"];
  for (let i = 0; i < 12; i++) { const x = i * 85 + 6; g.fillStyle = C[i % 3]; g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 70, 12); g.lineTo(x + 35, 110); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
});

/** a framed photo of K2 for the study wall (512 x 640) */
export const k2PhotoTex = () => ctex("k2photo", 512, 640, (g) => {
  g.fillStyle = "#5a3a22"; g.fillRect(0, 0, 512, 640); g.fillStyle = "#f2ead8"; g.fillRect(30, 30, 452, 580);
  const gr = g.createLinearGradient(0, 60, 0, 520); gr.addColorStop(0, "#5f97de"); gr.addColorStop(1, "#cfe4f4"); g.fillStyle = gr; g.fillRect(60, 60, 392, 460);
  g.fillStyle = "#eaf0f7"; g.beginPath(); g.moveTo(60, 520); g.lineTo(256, 120); g.lineTo(452, 520); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke();
  g.fillStyle = "#2B2626"; g.beginPath(); g.moveTo(170, 300); g.lineTo(256, 200); g.lineTo(330, 300); g.lineTo(300, 290); g.lineTo(256, 240); g.lineTo(210, 300); g.closePath(); g.fill();
  g.fillStyle = "#A0763B"; g.fillRect(150, 330, 210, 22);
  center(g, "K2", 256, 570, 52, INK);
});

/** kiosk front: rows of hanging papers (1024 x 512) */
export const kioskTex = () => ctex("kiosk", 1024, 512, (g, r) => {
  g.fillStyle = "#2F5D50"; g.fillRect(0, 0, 1024, 512);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 7; i++) { const x = 30 + i * 142, y = 40 + row * 230;
    g.fillStyle = jit(r, "#f2ead8", 0.05, 4, 0.1); g.fillRect(x, y, 120, 200); g.fillStyle = INK; g.fillRect(x + 10, y + 14, 100, 16);
    for (let k = 0; k < 6; k++) g.fillRect(x + 10, y + 50 + k * 22, U(r, 50, 100), 6);
    g.fillStyle = "#a3161f"; if ((i + row) % 3 === 0) g.fillRect(x + 10, y + 36, 100, 8); }
});

/** wallpaper / walnut panel for the court + study */
export const walnutHD = (key: string, base = "#5B3A29") => ctex("walnut" + key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let x = 0; x < 1024; x += 256) { g.fillStyle = jit(r, base, 0.08, 3, 0.1); g.fillRect(x + 12, 12, 232, 1000);
    for (let k = 0; k < 40; k++) { g.strokeStyle = "rgba(30,16,8,0.25)"; g.lineWidth = 2; g.beginPath(); const y = U(r, 20, 1000); g.moveTo(x + 14, y); g.quadraticCurveTo(x + 128, y + U(r, -20, 20), x + 242, y + U(r, -10, 10)); g.stroke(); }
    g.strokeStyle = "rgba(20,10,4,0.7)"; g.lineWidth = 8; g.strokeRect(x + 12, 12, 232, 1000); }
});

/** glacier ice-and-snow face: white snowfields, blue ice falls, curving crevasse lines, a few dark rock ribs (1024 x 1024) */
export const glacierHD = (key: string, base = "#eef3f9", ice = "#b8cfea", crev = "#5f7fae") => ctex("glacier" + key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  const wrapE = (x: number, y: number, rx: number, ry: number, a: number) => { for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) { g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, a, 0, 7); g.fill(); } };
  for (let i = 0; i < 70; i++) { g.fillStyle = jit(r, ice, 0.06, 4, 0.1); g.globalAlpha = 0.75; wrapE(U(r, 0, 1024), U(r, 0, 1024), U(r, 40, 170), U(r, 50, 220), U(r, -0.3, 0.3)); }
  g.globalAlpha = 1;
  for (let i = 0; i < 26; i++) { g.fillStyle = "#4a4650"; wrapE(U(r, 0, 1024), U(r, 0, 1024), U(r, 4, 12), U(r, 30, 90), U(r, -0.2, 0.2)); } // rock ribs poking through
  g.lineCap = "round";
  for (let i = 0; i < 110; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), w = U(r, 40, 160), sag = U(r, 6, 22);
    for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) {
      g.strokeStyle = crev; g.lineWidth = U(r, 3, 7); g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + w / 2, y + dy + sag, x + dx + w, y + dy); g.stroke();
      g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.beginPath(); g.moveTo(x + dx + 4, y + dy - 5); g.quadraticCurveTo(x + dx + w / 2, y + dy + sag - 5, x + dx + w - 4, y + dy - 5); g.stroke(); } }
  for (let i = 0; i < 400; i++) { g.fillStyle = "#ffffff"; g.globalAlpha = U(r, 0.5, 1); const s = U(r, 2, 5); g.fillRect(U(r, 0, 1024), U(r, 0, 1024), s, s); }
  g.globalAlpha = 1;
});

/** clear blue serac ice: layered bands, cracks and frosty highlights (512 x 512) */
export const iceHD = (key = "a", base = "#cfe4f6", band = "#9fc2e6") => ctex("iceS" + key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14; i++) { g.fillStyle = jit(r, band, 0.06, 4, 0.1); g.globalAlpha = 0.7; g.fillRect(0, U(r, 0, 512), 512, U(r, 6, 26)); }
  g.globalAlpha = 1; g.strokeStyle = "#6f93c2"; g.lineWidth = 3;
  for (let i = 0; i < 16; i++) { let x = U(r, 0, 512), y = U(r, 0, 512); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += U(r, -20, 20); y += U(r, 15, 40); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 160; i++) { g.fillStyle = "#ffffff"; g.globalAlpha = U(r, 0.4, 0.9); g.fillRect(U(r, 0, 512), U(r, 0, 512), U(r, 2, 6), 2); }
  g.globalAlpha = 1;
});
