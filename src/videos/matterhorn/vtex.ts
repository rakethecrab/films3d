// Painted canvas textures for "Virginia Hall": Lyon facades + wet cobbles, wood panelling, plaster, posters, the
// application form, the France map, the press card, snow, log walls, hay, leaves, sand, the medal ribbon.
import { ctex, jit } from "./paint";

const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
const PF = '"WojCap", "Inter", sans-serif';
const font = (px: number, wt = 900) => `${wt} ${px}px ${PF}`;
const INK = "#1c1612";
const wrap = (f: (dx: number, dy: number) => void, n = 1024) => { for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) f(dx, dy); };

/** wet cobbles at night: inked rounded setts, blue-grey, lamp-coloured puddle glints (tile 4 m) */
export const cobbleHD = (key: string, base: string, dark: string, glint: string) => ctex("cob" + key, 1024, 1024, (g, r) => {
  g.fillStyle = dark; g.fillRect(0, 0, 1024, 1024);
  for (let row = 0; row < 16; row++) for (let c = 0; c < 13; c++) {
    const x = c * 80 + (row % 2) * 40 + U(r, -4, 4), y = row * 64 + U(r, -3, 3);
    g.fillStyle = jit(r, base, 0.14, 6, 0.2); g.beginPath(); g.ellipse(x + 38, y + 30, 35, 27, U(r, -0.2, 0.2), 0, 7); g.fill();
    g.strokeStyle = INK; g.globalAlpha = 0.55; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1;
    g.fillStyle = "rgba(255,255,255,0.10)"; g.beginPath(); g.ellipse(x + 30, y + 22, 18, 9, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 9; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), rx = U(r, 60, 150), ry = U(r, 20, 50);
    wrap((dx, dy) => { g.globalAlpha = 0.35; g.fillStyle = glint; g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, 0, 0, 7); g.fill();
      g.globalAlpha = 0.5; g.strokeStyle = "#f6e7b0"; g.lineWidth = 3; g.beginPath(); g.ellipse(x + dx - rx * 0.2, y + dy, rx * 0.5, ry * 0.3, 0, 0, 7); g.stroke(); }); }
  g.globalAlpha = 1;
});
/** a Lyon facade bay (tile = one 6 m bay x 3 floors): stone courses, shuttered windows, some lit, iron balconies */
export const facadeHD = (key: string, base: string, shutter: string, lit = 0.35) => ctex("fac" + key, 512, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 1024);
  for (let y = 0; y < 1024; y += 32) for (let x = (y / 32) % 2 ? -40 : 0; x < 512; x += 80) { g.fillStyle = jit(r, base, 0.06, 3, 0.1); g.fillRect(x + 1, y + 1, 78, 30); }
  g.fillStyle = "rgba(30,24,20,0.25)"; for (let y = 0; y < 1024; y += 32) g.fillRect(0, y, 512, 2);
  for (let i = 0; i < 16; i++) { g.fillStyle = "rgba(40,36,40,0.12)"; g.fillRect(U(r, 0, 512), U(r, 0, 1024), U(r, 6, 20), U(r, 60, 260)); } // rain streaks / stains
  g.fillStyle = jit(r, base, 0.15); g.fillRect(0, 330, 512, 16); g.fillRect(0, 670, 512, 16); // string courses
  for (const fy of [80, 420, 760]) for (const fx of [70, 290]) {
    const on = r() < lit;
    g.fillStyle = INK; g.fillRect(fx - 6, fy - 6, 164, 212);
    g.fillStyle = on ? "#ffcf6a" : "#26304a"; g.fillRect(fx, fy, 152, 200);
    if (on) { g.fillStyle = "#fff0b8"; g.fillRect(fx + 20, fy + 20, 112, 70); }
    g.fillStyle = INK; g.fillRect(fx + 73, fy, 6, 200); g.fillRect(fx, fy + 95, 152, 6);
    for (const s of [-1, 1]) { const sx = s < 0 ? fx - 70 : fx + 152 + 6; g.fillStyle = shutter; g.fillRect(sx, fy - 4, 64, 208);
      g.fillStyle = "rgba(0,0,0,0.25)"; for (let k = 0; k < 13; k++) g.fillRect(sx + 4, fy + k * 16, 56, 4); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(sx, fy - 4, 64, 208); }
    g.fillStyle = "#e9dcc4"; g.fillRect(fx - 14, fy + 204, 180, 12); // sill
    if (fy > 100) { g.strokeStyle = "#1f1b1e"; g.lineWidth = 5; g.strokeRect(fx - 10, fy + 150, 172, 60); for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(fx - 10 + k * 21, fy + 150); g.lineTo(fx - 10 + k * 21, fy + 210); g.stroke(); } }
  }
});
/** dark wood panelling with moulded frames (State Dept office) */
export const panelHD = (key: string, base: string) => ctex("panel" + key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let x = 0; x < 1024; x += 8) { g.fillStyle = jit(r, base, 0.07, 3, 0.1); g.fillRect(x, 0, 8, 1024); }
  for (const y of [40, 560]) for (let x = 24; x < 1024; x += 256) {
    g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(x, y, 208, 440); g.fillStyle = jit(r, base, 0.05); g.fillRect(x + 14, y + 14, 180, 412);
    g.strokeStyle = "rgba(255,220,170,0.22)"; g.lineWidth = 4; g.strokeRect(x + 14, y + 14, 180, 412); g.strokeStyle = INK; g.globalAlpha = 0.6; g.strokeRect(x, y, 208, 440); g.globalAlpha = 1;
  }
  g.strokeStyle = "rgba(30,15,8,0.3)"; g.lineWidth = 2; for (let i = 0; i < 60; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 10, y + 40, x - 8, y + 90, x + 4, y + 140); g.stroke(); }
});
/** plaster wall with a dado rail, stains and cracks (cafe, Gestapo office, farmhouse, her room) */
export const plasterHD = (key: string, base: string, dado: string) => ctex("pl" + key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 40; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024); g.globalAlpha = 0.16; g.fillStyle = i % 2 ? "#ffffff" : "#5a4a3a";
    wrap((dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, U(r, 40, 160), U(r, 30, 120), 0, 0, 7); g.fill(); }); }
  g.globalAlpha = 1; g.fillStyle = dado; g.fillRect(0, 640, 1024, 384); g.fillStyle = INK; g.fillRect(0, 630, 1024, 14);
  for (let x = 0; x < 1024; x += 128) { g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(x, 644, 4, 380); }
  g.strokeStyle = "rgba(50,40,30,0.5)"; g.lineWidth = 3;
  for (let i = 0; i < 8; i++) { let x = U(r, 0, 1024), y = U(r, 40, 560); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += U(r, -30, 30); y += U(r, 10, 40); g.lineTo(x, y); } g.stroke(); }
});
/** red brick for the London basement */
export const brickWallHD = () => ctex("vbrick", 1024, 1024, (g, r) => {
  g.fillStyle = "#4a3028"; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 42) for (let x = (y / 42) % 2 ? -64 : 0; x < 1024; x += 128) { g.fillStyle = jit(r, "#7A4A3A", 0.14, 6, 0.15); g.fillRect(x + 4, y + 4, 120, 34); g.fillStyle = "rgba(255,255,255,0.06)"; g.fillRect(x + 8, y + 6, 100, 8); }
});
/** log cabin wall: horizontal round logs with ends */
export const logHD = () => ctex("logs", 1024, 1024, (g, r) => {
  for (let y = 0; y < 1024; y += 96) {
    const c = jit(r, "#7a5236", 0.12, 4, 0.12), grd = g.createLinearGradient(0, y, 0, y + 96); grd.addColorStop(0, "#3a2416"); grd.addColorStop(0.2, c); grd.addColorStop(0.6, c); grd.addColorStop(1, "#2a1a10");
    g.fillStyle = grd; g.fillRect(0, y, 1024, 96);
    g.strokeStyle = "rgba(30,15,8,0.45)"; g.lineWidth = 3; for (let k = 0; k < 6; k++) { const x = U(r, 0, 1024); g.beginPath(); g.moveTo(x, y + U(r, 30, 70)); g.lineTo(x + U(r, 60, 180), y + U(r, 30, 70)); g.stroke(); }
    g.fillStyle = "#e9ddc8"; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(U(r, 0, 1024), y + 50, 5, 3, 0, 0, 7); g.fill(); } // snow caught in the chinks
  }
});
/** plank floor (dark, worn) */
export const floorV = (key: string, base: string) => ctex("fl" + key, 1024, 1024, (g, r) => {
  for (let x = 0; x < 1024; x += 128) { g.fillStyle = jit(r, base, 0.12, 4, 0.12); g.fillRect(x, 0, 128, 1024);
    g.fillStyle = INK; g.globalAlpha = 0.7; g.fillRect(x, 0, 5, 1024); g.globalAlpha = 1;
    for (let y = U(r, 0, 400); y < 1024; y += U(r, 300, 600)) { g.fillStyle = INK; g.fillRect(x, y, 128, 4); }
    g.strokeStyle = "rgba(20,10,5,0.25)"; g.lineWidth = 2; for (let k = 0; k < 5; k++) { const xx = x + U(r, 10, 118); g.beginPath(); g.moveTo(xx, 0); g.bezierCurveTo(xx + 8, 300, xx - 8, 700, xx + 4, 1024); g.stroke(); } }
});
/** snowfield: soft blue shading drifts, sparkle, wind ripples (tile 7 m) */
export const snowHD = () => ctex("snowHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#eef3f8"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024); g.globalAlpha = 0.3; g.fillStyle = i % 3 ? "#c6d6ea" : "#ffffff";
    wrap((dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, U(r, 80, 260), U(r, 30, 90), U(r, -0.3, 0.3), 0, 7); g.fill(); }); }
  g.globalAlpha = 0.5; g.strokeStyle = "#a9bcd6"; g.lineWidth = 4; g.lineCap = "round";
  for (let i = 0; i < 60; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), l = U(r, 40, 120); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 10, x + l, y); g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = "#ffffff"; for (let i = 0; i < 300; i++) { g.beginPath(); g.arc(U(r, 0, 1024), U(r, 0, 1024), U(r, 1.5, 3.5), 0, 7); g.fill(); }
  g.fillStyle = "#8fa4c2"; g.globalAlpha = 0.6; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 6, 14), U(r, 3, 6), 0, 0, 7); g.fill(); } // pebbles poking out
  g.globalAlpha = 1;
});
/** forest floor: fallen leaves over earth */
export const leavesHD = () => ctex("leaves", 1024, 1024, (g, r) => {
  g.fillStyle = "#6a5236"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1400; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), s = U(r, 8, 18);
    g.fillStyle = jit(r, ["#b8783a", "#9a6a30", "#c89a4a", "#7a5a2a"][i % 4], 0.12, 6, 0.15); g.beginPath(); g.ellipse(x, y, s, s * 0.5, U(r, 0, 3), 0, 7); g.fill();
    if (i % 5 === 0) { g.strokeStyle = INK; g.globalAlpha = 0.5; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1; } }
});
/** loose hay */
export const hayHD = () => ctex("hay", 512, 512, (g, r) => {
  g.fillStyle = "#c9a85a"; g.fillRect(0, 0, 512, 512);
  g.lineCap = "round"; for (let i = 0; i < 700; i++) { const x = U(r, 0, 512), y = U(r, 0, 512), a = U(r, -0.6, 0.6), l = U(r, 20, 60);
    g.strokeStyle = jit(r, i % 3 ? "#E3C46F" : "#a8843a", 0.12); g.lineWidth = U(r, 2, 4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
});
/** the WANTED poster: a sketched trench-coat silhouette with a question mark for a face */
export const wantedTex = (key = "w0", k = 0) => ctex("wanted" + key, 512, 720, (g, r) => {
  g.fillStyle = jit(r, "#efe4c6", 0.05); g.fillRect(0, 0, 512, 720); g.strokeStyle = INK; g.lineWidth = 10; g.strokeRect(14, 14, 484, 692);
  g.fillStyle = INK; g.textAlign = "center"; g.font = font(96); g.fillText("WANTED", 256, 118);
  g.fillStyle = "#6a6258"; g.beginPath(); g.ellipse(256, 230, 58, 58, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(176, 520); g.lineTo(196, 300); g.quadraticCurveTo(256, 280, 316, 300); g.lineTo(336, 520); g.closePath(); g.fill();
  g.fillStyle = "#efe4c6"; g.font = font(92); g.fillText("?", 256, 262);
  g.fillStyle = "#b22222"; g.font = font(k ? 40 : 44); g.fillText(k ? "AGENT ?" : "«LA DAME QUI BOITE»", 256, 590);
  g.fillStyle = INK; g.font = font(40); g.fillText(k ? "REWARD" : "THE LIMPING LADY", 256, 650);
});
/** generic notice paper for the wall clutter */
export const noteTex = (key: string) => ctex("note" + key, 256, 340, (g, r) => {
  g.fillStyle = jit(r, "#e8dcc0", 0.06); g.fillRect(0, 0, 256, 340); g.fillStyle = "#6a6258"; g.fillRect(70, 40, 116, 130);
  g.fillStyle = INK; for (let y = 200; y < 320; y += 22) g.fillRect(30, y, U(r, 120, 196), 8);
});
/** FOREIGN SERVICE APPLICATION form (+ red REJECTED stamp when stamped) */
export const formTex = (stamped: boolean) => ctex("form" + stamped, 720, 960, (g, r) => {
  g.fillStyle = "#f4efe2"; g.fillRect(0, 0, 720, 960);
  g.fillStyle = INK; g.textAlign = "center"; g.font = font(44); g.fillText("FOREIGN SERVICE", 360, 90); g.fillText("APPLICATION", 360, 146);
  g.fillRect(60, 176, 600, 6);
  g.textAlign = "left"; g.font = font(26, 800);
  ["NAME: VIRGINIA HALL", "BORN: BALTIMORE", "LANGUAGES: FR, DE, IT"].forEach((s, i) => g.fillText(s, 70, 240 + i * 50));
  for (let y = 420; y < 880; y += 40) g.fillRect(70, y, U(r, 360, 580), 5);
  if (stamped) { g.save(); g.translate(360, 560); g.rotate(-0.22); g.strokeStyle = "#c0262c"; g.lineWidth = 16; g.strokeRect(-280, -80, 560, 160);
    g.fillStyle = "#c0262c"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(120); g.fillText("REJECTED", 0, 6); g.restore(); }
});
/** NEW YORK POST press card */
export const pressTex = () => ctex("press", 512, 320, (g) => {
  g.fillStyle = "#f2e8d5"; g.fillRect(0, 0, 512, 320); g.strokeStyle = INK; g.lineWidth = 10; g.strokeRect(8, 8, 496, 304);
  g.fillStyle = "#b22222"; g.fillRect(8, 8, 496, 70); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = font(44); g.fillText("NEW YORK POST", 256, 60);
  g.fillStyle = INK; g.font = font(110); g.fillText("PRESS", 300, 220); g.fillStyle = "#6a6258"; g.fillRect(36, 110, 90, 120);
});
/** France with its regions; the grey occupation overlay is a separate texture */
export const franceTex = () => ctex("france", 1024, 1024, (g, r) => {
  g.fillStyle = "#e9dfc4"; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#9cc0d6"; g.fillRect(0, 0, 1024, 1024);
  const P: [number, number][] = [[470, 70], [560, 110], [690, 150], [800, 210], [840, 300], [800, 420], [830, 520], [800, 640], [860, 760], [760, 860], [620, 830], [540, 880], [420, 920], [300, 900], [250, 800], [270, 660], [220, 540], [120, 470], [70, 400], [180, 370], [300, 330], [340, 230], [420, 200]];
  g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, x, y)); g.closePath(); g.fillStyle = "#e9dcb4"; g.fill(); g.strokeStyle = INK; g.lineWidth = 8; g.stroke();
  g.strokeStyle = "rgba(60,50,40,0.45)"; g.lineWidth = 3; g.setLineDash([12, 10]);
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(U(r, 200, 800), U(r, 150, 850)); g.lineTo(U(r, 200, 800), U(r, 150, 850)); g.stroke(); }
  g.setLineDash([]);
  const towns: [string, number, number][] = [["PARIS", 520, 300], ["LYON", 640, 600], ["VICHY", 540, 540], ["MARSEILLE", 660, 810], ["BORDEAUX", 300, 660], ["TOULOUSE", 440, 800]];
  g.font = font(34, 800); for (const [n, x, y] of towns) { g.fillStyle = "#b22222"; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = INK; g.fillText(n, x + 18, y + 12); }
});
/** the cafe map: southern France roads, towns as red pins (the red string is geometry) */
export const routeMapTex = () => ctex("routemap", 1024, 768, (g, r) => {
  g.fillStyle = "#eadfbf"; g.fillRect(0, 0, 1024, 768);
  g.strokeStyle = "#c9a060"; g.lineWidth = 6; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(U(r, 0, 1024), U(r, 0, 768)); g.bezierCurveTo(U(r, 0, 1024), U(r, 0, 768), U(r, 0, 1024), U(r, 0, 768), U(r, 0, 1024), U(r, 0, 768)); g.stroke(); }
  g.strokeStyle = "#6fa0c0"; g.lineWidth = 10; g.beginPath(); g.moveTo(560, 0); g.bezierCurveTo(600, 300, 520, 500, 640, 768); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 12; g.strokeRect(6, 6, 1012, 756);
  g.fillStyle = "rgba(90,70,40,0.25)"; for (let i = 0; i < 30; i++) { g.beginPath(); g.arc(U(r, 0, 1024), U(r, 0, 768), U(r, 10, 40), 0, 7); g.fill(); }
});
/** a wall calendar page */
export const calendarTex = () => ctex("cal42", 512, 640, (g) => {
  g.fillStyle = "#f4efe2"; g.fillRect(0, 0, 512, 640); g.fillStyle = "#b22222"; g.fillRect(0, 0, 512, 150);
  g.fillStyle = "#fff"; g.textAlign = "center"; g.font = font(66); g.fillText("NOVEMBER", 256, 80); g.font = font(54); g.fillText("1942", 256, 136);
  g.fillStyle = "#3a3430"; for (let k = 0; k < 30; k++) { const x = 46 + (k % 7) * 70, y = 200 + Math.floor(k / 7) * 86; g.fillRect(x, y, 44, 44); }
  g.strokeStyle = "#b22222"; g.lineWidth = 10; g.beginPath(); g.arc(46 + 3 * 70 + 22, 200 + 22 + 86, 40, 0, 7); g.stroke();
});
/** wooden border sign ESPANA */
export const espanaTex = () => ctex("espana", 1024, 320, (g, r) => {
  for (let y = 0; y < 320; y += 80) { g.fillStyle = jit(r, "#9a6a3a", 0.1); g.fillRect(0, y, 1024, 80); g.fillStyle = INK; g.fillRect(0, y, 1024, 5); }
  g.strokeStyle = INK; g.lineWidth = 16; g.strokeRect(8, 8, 1008, 304);
  g.fillStyle = "#f4ecd8"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(190); g.fillText("ESPAÑA", 512, 170);
});
/** the medal ribbon: blue with thin red and white edge stripes */
export const ribbonTex = () => ctex("ribbon", 256, 512, (g) => {
  g.fillStyle = "#1F3F8A"; g.fillRect(0, 0, 256, 512);
  for (const x of [0, 236]) { g.fillStyle = "#ffffff"; g.fillRect(x, 0, 20, 512); }
  for (const x of [8, 240]) { g.fillStyle = "#c0262c"; g.fillRect(x, 0, 8, 512); }
  g.fillStyle = "rgba(255,255,255,0.12)"; for (let y = 0; y < 512; y += 6) g.fillRect(0, y, 256, 2);
});
/** a bronze surface with a soft pattern for the cross; the eagle on the centre disc */
export const bronzeTex = (eagle = false) => ctex("bronze" + eagle, 512, 512, (g, r) => {
  const grd = g.createRadialGradient(200, 180, 20, 256, 256, 360); grd.addColorStop(0, "#e0b070"); grd.addColorStop(0.6, "#A87A3D"); grd.addColorStop(1, "#6a4a22");
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(60,40,20,${U(r, 0.04, 0.12)})`; g.beginPath(); g.arc(U(r, 0, 512), U(r, 0, 512), U(r, 2, 8), 0, 7); g.fill(); }
  if (eagle) { g.fillStyle = "#5a3e1a"; g.save(); g.translate(256, 256);
    g.beginPath(); g.moveTo(0, -120); g.lineTo(30, -60); g.lineTo(170, -110); g.lineTo(90, 0); g.lineTo(40, 20); g.lineTo(60, 130); g.lineTo(0, 90); g.lineTo(-60, 130); g.lineTo(-40, 20); g.lineTo(-90, 0); g.lineTo(-170, -110); g.lineTo(-30, -60); g.closePath(); g.fill();
    g.strokeStyle = "#f0c888"; g.lineWidth = 4; g.stroke(); g.restore();
    g.strokeStyle = "#5a3e1a"; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 236, 0, 7); g.stroke(); }
});
/** painted night countryside seen from the train (scrolls in u) */
export const countryNightHD = () => ctex("cnight", 2048, 512, (g, r) => {
  const grd = g.createLinearGradient(0, 0, 0, 512); grd.addColorStop(0, "#1a2240"); grd.addColorStop(0.55, "#2c3a5e"); grd.addColorStop(1, "#1a2238");
  g.fillStyle = grd; g.fillRect(0, 0, 2048, 512);
  g.fillStyle = "#24304e"; g.beginPath(); g.moveTo(0, 330); for (let x = 0; x <= 2048; x += 64) g.lineTo(x, 300 + 40 * Math.sin(x / 210) + U(r, -10, 10)); g.lineTo(2048, 512); g.lineTo(0, 512); g.fill();
  g.fillStyle = "#18203a"; g.beginPath(); g.moveTo(0, 400); for (let x = 0; x <= 2048; x += 32) g.lineTo(x, 390 + 24 * Math.sin(x / 90) + U(r, -6, 6)); g.lineTo(2048, 512); g.lineTo(0, 512); g.fill();
  for (let i = 0; i < 26; i++) { const x = U(r, 0, 2048), y = U(r, 330, 420); g.fillStyle = "#121a30"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y - 70); g.lineTo(x + 36, y); g.fill(); }
  for (let i = 0; i < 12; i++) { g.fillStyle = "#ffcf6a"; g.fillRect(U(r, 0, 2048), U(r, 340, 400), 8, 6); }
  g.fillStyle = "#f4efd8"; g.beginPath(); g.arc(1500, 90, 34, 0, 7); g.fill();
});
/** rain streaks on glass (transparent) */
export const rainGlassHD = () => ctex("rainglass", 512, 512, (g, r) => {
  g.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { const x = U(r, 0, 512), y = U(r, 0, 512), l = U(r, 20, 80); g.strokeStyle = `rgba(200,220,255,${U(r, 0.25, 0.6)})`; g.lineWidth = U(r, 1.5, 3.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * 0.25, y + l); g.stroke();
    g.fillStyle = "rgba(230,240,255,0.7)"; g.beginPath(); g.arc(x - l * 0.25, y + l, 3, 0, 7); g.fill(); }
});
/** radio panel: dials, switches, glowing green meters */
export const radioPanelTex = () => ctex("radiopanel", 1024, 512, (g, r) => {
  g.fillStyle = "#2a2c2e"; g.fillRect(0, 0, 1024, 512); g.strokeStyle = INK; g.lineWidth = 12; g.strokeRect(6, 6, 1012, 500);
  for (let i = 0; i < 4; i++) { const x = 130 + i * 250; g.fillStyle = "#103020"; g.beginPath(); g.arc(x, 170, 80, 0, 7); g.fill();
    g.fillStyle = "#6CFF9C"; g.beginPath(); g.arc(x, 170, 66, Math.PI, 2 * Math.PI); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 170); g.lineTo(x + U(r, -50, 50), 120); g.stroke(); }
  for (let i = 0; i < 8; i++) { g.fillStyle = "#c9c4b8"; g.beginPath(); g.arc(80 + i * 122, 380, 26, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); }
});
