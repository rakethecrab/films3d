// THE ICE WHEEL (ice-wheel-hook.md): a strip of arched icy mountain cards spins in from frame one, nearly stops on DENALI,
// clicks one more onto 04 THE MATTERHORN, lands (brackets snap, ice cracks, frost ring, label), then the camera pushes
// INTO the card art: the art is a hole onto the 3D north face of shot 1 rendering underneath.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { FPS, WHEEL_LAND, WHEEL_END } from "./story";

/** the overlay is on screen for frames < WHEEL_ON */
export const WHEEL_ON = WHEEL_END;
const L = WHEEL_LAND, HOLD = 0.22, ZOOM_END = WHEEL_END / FPS;

type Card = { n: string; name: string; h: string; sky: string; stars: number; art: [number, number][]; snow: number };
// silhouettes in a 0..1 art box (x right, y down); snow = the snowline (y) above which the rock is white
const CARDS: Card[] = [
  { n: "01", name: "MONT BLANC", h: "4,806 M", sky: "#F2B5C4", stars: 2, snow: 0.62, art: [[0, 1], [0, 0.7], [0.2, 0.52], [0.42, 0.36], [0.6, 0.34], [0.8, 0.46], [1, 0.62], [1, 1]] },
  { n: "02", name: "KILIMANJARO", h: "5,895 M", sky: "#F29D4B", stars: 1, snow: 0.48, art: [[0, 1], [0, 0.84], [0.24, 0.6], [0.36, 0.42], [0.64, 0.42], [0.76, 0.6], [1, 0.84], [1, 1]] },
  { n: "03", name: "DENALI", h: "6,190 M", sky: "#B79CE8", stars: 3, snow: 0.7, art: [[0, 1], [0, 0.6], [0.14, 0.4], [0.3, 0.3], [0.55, 0.26], [0.78, 0.32], [0.92, 0.46], [1, 0.56], [1, 1]] },
  { n: "04", name: "THE MATTERHORN", h: "4,478 M", sky: "#2FB3A8", stars: 3, snow: 0.5, art: [[0, 1], [0, 0.84], [0.2, 0.68], [0.34, 0.44], [0.38, 0.22], [0.3, 0.12], [0.44, 0.1], [0.56, 0.26], [0.66, 0.5], [0.82, 0.66], [1, 0.76], [1, 1]] },
  { n: "05", name: "THE EIGER", h: "3,967 M", sky: "#6F7E8F", stars: 4, snow: 0.3, art: [[0, 1], [0, 0.7], [0.18, 0.5], [0.4, 0.26], [0.46, 0.22], [0.5, 0.5], [0.52, 0.9], [1, 0.86], [1, 1]] },
  { n: "06", name: "EVEREST", h: "8,849 M", sky: "#E8B931", stars: 4, snow: 0.44, art: [[0, 1], [0, 0.74], [0.24, 0.5], [0.48, 0.24], [0.6, 0.36], [0.8, 0.5], [1, 0.66], [1, 1]] },
  { n: "07", name: "K2", h: "8,611 M", sky: "#C8102E", stars: 5, snow: 0.46, art: [[0, 1], [0, 0.88], [0.2, 0.62], [0.5, 0.14], [0.8, 0.62], [1, 0.86], [1, 1]] },
  { n: "08", name: "ANNAPURNA", h: "8,091 M", sky: "#6A4BC4", stars: 5, snow: 0.56, art: [[0, 1], [0, 0.6], [0.16, 0.42], [0.3, 0.46], [0.46, 0.32], [0.62, 0.38], [0.8, 0.36], [1, 0.5], [1, 1]] },
  { n: "09", name: "NANGA PARBAT", h: "8,126 M", sky: "#2F8F5B", stars: 5, snow: 0.6, art: [[0, 1], [0, 0.5], [0.2, 0.36], [0.4, 0.28], [0.56, 0.24], [0.74, 0.3], [1, 0.42], [1, 1]] },
  { n: "10", name: "AORAKI / MT COOK", h: "3,724 M", sky: "#4BC6E8", stars: 3, snow: 0.56, art: [[0, 1], [0, 0.66], [0.22, 0.48], [0.34, 0.34], [0.44, 0.42], [0.54, 0.3], [0.64, 0.4], [0.74, 0.34], [1, 0.6], [1, 1]] },
  { n: "11", name: "SIULA GRANDE", h: "6,344 M", sky: "#5C9CE6", stars: 4, snow: 0.7, art: [[0, 1], [0, 0.72], [0.2, 0.5], [0.4, 0.3], [0.52, 0.22], [0.66, 0.34], [0.86, 0.5], [1, 0.66], [1, 1]] },
  { n: "12", name: "THE OGRE", h: "7,285 M", sky: "#8A5A3C", stars: 4, snow: 0.26, art: [[0, 1], [0, 0.74], [0.24, 0.56], [0.38, 0.3], [0.48, 0.2], [0.58, 0.3], [0.7, 0.52], [1, 0.74], [1, 1]] },
  { n: "13", name: "ACONCAGUA", h: "6,961 M", sky: "#D9B77E", stars: 2, snow: 0.38, art: [[0, 1], [0, 0.66], [0.26, 0.44], [0.46, 0.32], [0.64, 0.34], [0.84, 0.48], [1, 0.6], [1, 1]] },
  { n: "14", name: "KANGCHENJUNGA", h: "8,586 M", sky: "#3A4FB8", stars: 4, snow: 0.56, art: [[0, 1], [0, 0.62], [0.12, 0.44], [0.22, 0.5], [0.34, 0.34], [0.46, 0.44], [0.56, 0.28], [0.68, 0.42], [0.8, 0.36], [0.9, 0.48], [1, 0.56], [1, 1]] },
  { n: "15", name: "VINSON", h: "4,892 M", sky: "#EAF4FF", stars: 3, snow: 0.9, art: [[0, 1], [0, 0.7], [0.3, 0.46], [0.5, 0.34], [0.7, 0.46], [1, 0.66], [1, 1]] },
];
const N = CARDS.length, WIN = 3; // index of THE MATTERHORN
const CW = 300, CH = 400, GAP = 345, CX = 540, CY = 880;
const ART = { x: 24, y: 52, w: CW - 48, h: 196 }; // in card space (card origin = top-left)

const easeOut = (u: number) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 2;
/** strip position in card units (card c sits under the pointer) */
const posAt = (t: number) => {
  const T1 = 1.6, T2 = 2.02;
  if (t < T1) return 2.08 - 7.2 * (1 - easeOut(t / T1));               // ~9 cards/s at frame one, slowing onto Denali
  if (t < T2) return 2.08 + 0.3 * Math.sin(((t - T1) / (T2 - T1)) * Math.PI / 2); // the near-miss crawl: almost stops, Denali in the bracket
  const u = Math.min(1, (t - T2) / (L - T2));
  return 2.38 + 0.62 * (u < 0.8 ? easeOut(u / 0.8) * 1.07 : 1.07 - 0.07 * ((u - 0.8) / 0.2)); // one more click, 2-frame overshoot, back
};
const vel = (t: number) => (posAt(t + 0.5 / FPS) - posAt(t - 0.5 / FPS)) * FPS;

const Flake: React.FC<{ x: number; y: number; r: number; on: boolean }> = ({ x, y, r, on }) => (
  <g stroke={on ? "#ffffff" : "#24406e"} strokeWidth={r * 0.28} strokeLinecap="round">
    {[0, 60, 120].map((a) => <line key={a} x1={x - r * Math.cos((a * Math.PI) / 180)} y1={y - r * Math.sin((a * Math.PI) / 180)} x2={x + r * Math.cos((a * Math.PI) / 180)} y2={y + r * Math.sin((a * Math.PI) / 180)} />)}
  </g>
);
const archPath = (w: number, h: number) => `M 0 ${h} L 0 ${w / 2} A ${w / 2} ${w / 2} 0 0 1 ${w} ${w / 2} L ${w} ${h} Z`;
const artPts = (c: Card) => c.art.map(([x, y]) => `${ART.x + x * ART.w},${ART.y + y * ART.h}`).join(" ");

const CardSvg: React.FC<{ c: Card; i: number; hole: number }> = ({ c, i, hole }) => {
  const id = `c${i}`;
  return (
    <g>
      <defs>
        <clipPath id={`${id}a`}><path d={archPath(CW, CH)} /></clipPath>
        <clipPath id={`${id}s`}><rect x={0} y={0} width={CW} height={ART.y + c.snow * ART.h} /></clipPath>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.sky} /><stop offset="1" stopColor="#ffffff" stopOpacity="0.6" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}a)`}>
        <rect x={0} y={0} width={CW} height={CH} fill="#0d2348" />
        <g opacity={1 - hole}>
          <rect x={ART.x} y={0} width={ART.w} height={ART.y + ART.h} fill={`url(#${id}g)`} />
          <polygon points={artPts(c)} fill="#6b6460" stroke="#1c1612" strokeWidth={5} strokeLinejoin="round" />
          <g clipPath={`url(#${id}s)`}><polygon points={artPts(c)} fill="#f6fbff" stroke="#1c1612" strokeWidth={5} strokeLinejoin="round" /></g>
          <polygon points={c.art.map(([x, y]) => `${ART.x + x * ART.w + (x > 0.5 ? 0 : 0)},${ART.y + y * ART.h}`).join(" ")} fill="rgba(20,30,60,0.18)" transform={`translate(${ART.w * 0.06} 0)`} clipPath={`url(#${id}a)`} />
        </g>
        {[0, 1, 2, 3, 4].map((k) => <Flake key={k} x={CW / 2 + (k - 2) * 30} y={ART.y + ART.h + 26} r={10} on={k < c.stars} />)}
        <rect x={10} y={CH - 92} width={CW - 20} height={74} rx={12} fill="#081a3a" stroke="#7FD6FF" strokeWidth={3} />
        <text x={CW / 2} y={CH - 60} textAnchor="middle" fontFamily="WojCap, Inter, sans-serif" fontWeight={900} fontSize={c.name.length > 13 ? 22 : 27} fill="#ffffff" letterSpacing={1}>{c.name}</text>
        <text x={CW / 2} y={CH - 30} textAnchor="middle" fontFamily="WojCap, Inter, sans-serif" fontWeight={800} fontSize={20} fill="#9fd8ff">{c.h}</text>
      </g>
      <path d={archPath(CW, CH)} fill="none" stroke="#DCEBF5" strokeWidth={14} />
      <path d={archPath(CW, CH)} fill="none" stroke="#7FD6FF" strokeWidth={4} transform={`translate(7 7) scale(${(CW - 14) / CW} ${(CH - 14) / CH})`} />
      {[0.15, 0.3, 0.5, 0.7, 0.85].map((a, k) => { const ang = Math.PI * (1 - a), x = CW / 2 + Math.cos(ang) * (CW / 2), y = CW / 2 - Math.sin(ang) * (CW / 2);
        return <polygon key={k} points={`${x},${y - 12} ${x + 5},${y} ${x},${y + 8} ${x - 5},${y}`} fill="#ffffff" />; })}
      <g transform={`translate(${CW / 2} 2)`}>
        <polygon points="0,-30 30,0 0,30 -30,0" fill="#081a3a" stroke="#DCEBF5" strokeWidth={5} />
        <text x={0} y={9} textAnchor="middle" fontFamily="WojCap, Inter, sans-serif" fontWeight={900} fontSize={24} fill="#ffffff">{c.n}</text>
      </g>
    </g>
  );
};

export const IceWheel: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  if (f >= WHEEL_ON) return null;
  const c = Math.min(posAt(t), WIN), v = t < L ? vel(t) : 0, landed = t >= L - 0.5 / FPS, k = Math.max(0, t - L);
  const tick = Math.abs(((c + 0.5) % 1) - 0.5) < 0.08 && v > 0.3 ? 8 : 0; // pointer twitch on each click
  const pop = landed ? 1 + 0.12 * Math.min(1, k / 0.15) : 1;
  const zu = Math.max(0, (t - L - HOLD) / (ZOOM_END - L - HOLD)), zoom = Math.pow(16, zu * zu * (3 - 2 * zu));
  const hole = landed ? Math.min(1, Math.max(0, (t - L - HOLD + 0.08) / 0.18)) : 0;
  const fade = Math.min(1, Math.max(0, (WHEEL_ON - f) / 4));
  // the push: zoom about the winning card's art centre, which ends up filling the frame
  const ax = CX + (-CW / 2 + ART.x + ART.w / 2) * pop, ay = CY + (-CH / 2 + ART.y + ART.h / 2) * pop;
  const blur = Math.min(14, v * 1.6), frost = Math.min(1, t / 1.8);
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="bgW" cx="50%" cy="45%" r="70%"><stop offset="0" stopColor="#0D2A5C" /><stop offset="1" stopColor="#06142E" /></radialGradient>
          <filter id="mb" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation={`${blur} 0`} /></filter>
          <filter id="dim"><feGaussianBlur stdDeviation={landed ? 5 * Math.min(1, k / 0.2) : 0} /></filter>
          <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <radialGradient id="frost" cx="50%" cy="50%" r="75%"><stop offset="0.6" stopColor="#bfe6ff" stopOpacity="0" /><stop offset="1" stopColor="#dff3ff" stopOpacity="0.55" /></radialGradient>
          <mask id="artHole">
            <rect x="-20000" y="-20000" width="40000" height="40000" fill="white" />
            <rect x={ax - (ART.w / 2) * pop * zoom} y={ay - (ART.h / 2) * pop * zoom} width={ART.w * pop * zoom} height={ART.h * pop * zoom} fill="black" opacity={hole} />
          </mask>
        </defs>
        <g mask="url(#artHole)">
          <g transform={`translate(${ax} ${ay}) scale(${zoom}) translate(${-ax} ${-ay})`}>
            <rect x={-20000} y={-20000} width={40000} height={40000} fill="url(#bgW)" />
            {Array.from({ length: 70 }, (_, i) => <circle key={i} cx={(i * 397) % 1080} cy={(i * 211) % 330} r={1.5 + (i % 3)} fill="#ffffff" opacity={0.35 + 0.4 * ((i * 7) % 5) / 5} />)}
            {[380, 520, 660, 800].map((r) => <circle key={r} cx={540} cy={CY + 520} r={r} fill="none" stroke="#3d6fb3" strokeOpacity={0.25} strokeWidth={3} />)}
            {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={((i * 263) % 1080) + 20 * Math.sin(t * 1.3 + i)} cy={((i * 431) % 1920 + t * 90 * (1 + (i % 3))) % 1920} r={2 + (i % 4)} fill="#ffffff" opacity={0.6} />)}
            {/* header */}
            <text x={540} y={300} textAnchor="middle" fontFamily="WojCap, Inter, sans-serif" fontWeight={900} fontSize={46} letterSpacing={14} fill="#ffffff">THE ICE WHEEL</text>
            <g filter="url(#glow)">
              <text x={540} y={470} textAnchor="middle" fontFamily="WojCap, Inter, sans-serif" fontWeight={900} fontSize={156} fill="#CDEBFF" stroke="#5CC8FF" strokeWidth={6} paintOrder="stroke">MOUNTAIN</text>
            </g>
            {[-1, 1].map((s) => <g key={s} transform={`translate(${540 + s * 450} 410)`}>
              <path d="M -34 -40 L 34 -40 L 34 6 Q 34 34 0 50 Q -34 34 -34 6 Z" fill="#0d2348" stroke="#5CC8FF" strokeWidth={5} />
              <Flake x={0} y={4} r={20} on={true} /></g>)}
            {/* pointer */}
            <polygon points={`510,${520 + tick} 570,${520 + tick} 540,${566 + tick}`} fill="#5CC8FF" stroke="#ffffff" strokeWidth={4} filter="url(#glow)" />
            {/* the strip */}
            {CARDS.map((card, i) => {
              let d = i - c; d = ((d % N) + N + N / 2) % N - N / 2;
              if (Math.abs(d) > 2.6) return null;
              const win = i === WIN && landed, apart = landed && !win ? Math.sign(d) * 40 * Math.min(1, k / 0.25) : 0;
              const s = win ? pop : 1, x = CX + d * GAP + apart;
              return (
                <g key={i} transform={`translate(${x} ${CY}) scale(${s}) translate(${-CW / 2} ${-CH / 2})`} opacity={landed && !win ? 0.3 + 0.7 * (1 - Math.min(1, k / 0.2)) : 1}
                  filter={landed && !win ? "url(#dim)" : v > 1 ? "url(#mb)" : undefined}>
                  <CardSvg c={card} i={i} hole={win ? hole : 0} />
                </g>);
            })}
            {/* corner brackets: snap inward and flash on the landing */}
            {(() => { const sn = landed ? 1 - 0.5 * Math.max(0, 1 - k / 0.12) : 1, bw = (CW / 2 + 26) * (landed ? 0.96 * pop : 1) * sn + (landed ? 0 : 0), bh = (CH / 2 + 26) * (landed ? pop : 1);
              const col = landed && k < 0.12 ? "#ffffff" : "#5CC8FF", Lg = 56;
              return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => <path key={`${sx}${sy}`} d={`M ${CX + sx * bw} ${CY + sy * bh - sy * Lg} L ${CX + sx * bw} ${CY + sy * bh} L ${CX + sx * bw - sx * Lg} ${CY + sy * bh}`}
                fill="none" stroke={col} strokeWidth={14} strokeLinecap="round" filter="url(#glow)" />); })()}
            {/* landing: ice cracks bursting from the card edges and a frost ring */}
            {landed && k < 0.5 && Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + 0.2, r0 = 200, r1 = 200 + 260 * Math.min(1, k / 0.2), j = (i % 2 ? 30 : -30);
              return <polyline key={i} points={`${CX + Math.cos(a) * r0},${CY + Math.sin(a) * r0 * 1.2} ${CX + Math.cos(a + 0.06) * (r0 + r1) / 2 + j},${CY + Math.sin(a + 0.06) * (r0 + r1) / 2 * 1.2} ${CX + Math.cos(a) * r1},${CY + Math.sin(a) * r1 * 1.2}`}
                fill="none" stroke="#e6f6ff" strokeWidth={7} strokeLinejoin="round" opacity={1 - k / 0.5} />; })}
            {landed && k < 0.45 && <ellipse cx={CX} cy={CY} rx={180 + 700 * k} ry={240 + 900 * k} fill="none" stroke="#bfe6ff" strokeWidth={18 * (1 - k / 0.45)} opacity={1 - k / 0.45} />}
            {/* result label */}
            {landed && <g transform={`translate(540 ${1268}) scale(${Math.min(1.12, 0.6 + 4 * k) - (k > 0.13 ? 0.12 * Math.min(1, (k - 0.13) / 0.08) : 0)})`} filter="url(#glow)">
              <text x={0} y={0} textAnchor="middle" fontFamily="WojCap, Inter, sans-serif" fontWeight={900} fontSize={70} fill="#ffffff" stroke="#5CC8FF" strokeWidth={4} paintOrder="stroke">04 – THE MATTERHORN</text></g>}
          </g>
        </g>
        <rect x={0} y={0} width={1080} height={1920} fill="url(#frost)" opacity={frost * (1 - zu)} />
      </svg>
    </AbsoluteFill>
  );
};
